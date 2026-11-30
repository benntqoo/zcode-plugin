---
name: plugin-update-acceptance
description: 当本地市场的插件（skill-forge / memory-loop / project-guardrails / impeccable）在 GUI 里更新或重装后、要验证新版本是不是真的生效时使用。内容=四层验收各看什么（体检八面 → ZCode 日志 → 安装态直调 → 真实会话探针）、日志能证明什么不能证明什么、三条探针怎么放怎么收（deny、PostToolUse、项目声明过的扩展名）、哪些入口在真实会话里验不到。
when_to_use: 账本里有「某插件在 GUI 里更新并验证」这类行；或用户说「插件已更新，可以测试验证了」。
license: MIT
metadata:
  author: agent
  version: 1.3.0
---

# 插件 GUI 更新后的验收

更新插件后「版本号对上了」只说明文件换过了。验收要回答四个问题，各用一层证据：

| 层 | 回答什么 | 怎么做 | 看什么 |
|---|---|---|---|
| ① 体检 | 文件对不对 | `node scripts/healthcheck.mjs` | 八面全绿。A 版本三方对账（manifest = marketplace = 激活）、B 安装缓存逐字节。B 绿之后，回归套件跑的仓库源就等于安装态 |
| ② ZCode 日志 | 新会话加载的是不是新的、钩子有没有失败 | `~/.zcode/cli/log/zcode-<日期>.jsonl`，按 `installed_plugins.json` 的 `updatedAt` 切开 | `bootstrap.app.startup.plugins.completed`（`diagnosticCount` 为 0）发生在更新之后；`hook.session_start_context.resolved`；`hook.run.allowed` 的条数与本会话发出的工具调用数对得上；没有 `hook.run.failed` |
| ③ 安装态直调 | 各入口在新版本上的行为 | 入口路径取激活 `installPath`，写死成常量，脚本开头与清单核对；`PLUGIN_TELEMETRY=off`，数据目录指到临时目录 | 六入口的对照组 + 故障组、账本索引夹具、impeccable 两条启动分支 |
| ④ 真实会话探针 | 宿主 → 钩子 → 宿主这条回路 | 三条探针（见下） | 工具结果里的拒绝理由 / 附加上下文 |

## 日志能证明什么

`zcode-*.jsonl` 只记 `hook.run.allowed`（每个放行的 PreToolUse 钩子一行）和失败。**deny 与 PostToolUse 钩子的运行
不留任何行**（2026-11-30 实证：被拒的那次调用只有其它钩子的放行行、没有 `tool.call.started`；impeccable 回了话，
也没有 PostToolUse 行）。所以「日志零失败」只覆盖放行与失败两类事件，deny / PostToolUse 的证据只能取自工具结果。
日志正文不含脚本路径，「加载的是新版本」靠激活清单的 `installPath` 加插件解析事件的时间来闭合。
落盘有约一分钟的延迟，刚发生的事查不到先别下结论。
**MCP server 连没连上**（11-30 实证，jev-decisions）：找 `mcp.server.connected`，`context.mcpServerName` 形如
`plugin:<插件>:<server>`，按 `sessionId` 认会话；失败在 `mcp.server.failed`，`context.stderr` 是子进程自己的报错；
`mcp.startup.completed` 的 `toolCount` 是该会话的工具总数，前后两个会话一比就知道多出几个。npx 型 server 连接失败后
不会在本会话重试——修好之后必须开新会话才算数。
每条放行记录的 `durationMs` 是宿主侧端到端的钩子耗时（含进程启动）—— 文档里的钩子性能数字从这里取，别用单次手测
（复核命令见仓库 `CONTRIBUTING.md`「async: true 的真实语义」一节）。

**恢复的会话也会换上新钩子**（11-30 实证一次）：README 说「hook 配置在会话启动时快照，运行中的会话不热加载」。
实测用户在 GUI 更新插件后**回到原会话发一条消息**，会话走的是 resume —— 日志里有一整套 `bootstrap.app.startup.*`
（含 `plugins.completed`）和 `session.resumed`，进程轮询抓到 PostToolUse 钩子的命令行已经指向新版本的安装目录。
所以验 PostToolUse 一类的钩子不必非开新会话；靠 `startup` 才看得到的东西（开场注入）仍然要新会话。
别凭「这是恢复的会话」就断定钩子还是旧的 —— 拿证据（进程轮询，见 ④）。

## ③ 直调

- **fail-open（六个入口）**：对照组证明夹具走到了目标代码；故障组用 `--import` 预载补丁在目标路径上抛错，
  并断言标记文件存在。`tests/hook-fail-open.test.mjs` 跑的是仓库源，安装态用同一套写法换成激活路径。
  故障组同时断言遥测行是 `fail_open`、带错误摘要 —— 兜底之后进程 exit 0，ZCode 日志里没有它的条目，这一行是唯一痕迹。
  遥测目录是从 home 推出来的常量：把钩子进程的 `HOME` / `USERPROFILE` 指到临时目录来接住它，
  并把 `PLUGIN_TELEMETRY` 显式打开（体检和 CI 会带着 `=off` 起测试）。
- **impeccable 两条分支**：钩子进程继承的是桌面应用的持久 PATH（注册表 User + Machine），不是 Git Bash 的。
  持久 PATH 上没有 `sh` 时第一项启动尝试 ENOENT，走 `cmd.exe` 回退。直调时把子进程的 `Path` 换成持久 PATH
  的字面值，先断言 `spawn('sh')` 是 ENOENT，再跑钩子。
- **持久 PATH 上有没有 `sh`**：PowerShell 逐目录 `Test-Path`。参数是 `-ErrorAction`，别拼成 `-ErrorActionAction`
  ——拼错时每个目录都报错，而汇总仍打印「none」，看起来像通过。
- **内联脚本别走 heredoc**：正文里带源码文件名会被 Mimosa 连坐（见 `mimosa-guarded-edits`）。脚本用 Write 落到
  仓库外的临时目录再运行。
- **夹具的期望值别靠数**：断言「声明数 = 列出数 = 夹具行数」，行数由夹具数组给出。
- **喂 stdin 的 payload 必须是合法 JSON**：非法 JSON 会被入口当成空 payload、静默放行——症状是空输出 + exit 0，
  和「没配规则」「仓库不合格」无法区分。经 Bash 工具传命令时反斜杠要多转一层（`D:\x` 要写成 `D:\\\\x`）；
  最稳的是 `spawnSync` 的 `input: JSON.stringify(payload)`。所有入口都空时先怀疑 payload，别去翻仓库。

## ④ 三条探针

**guardrails 的 deny**：用 Write 放一份临时的 `.agents/guardrails.json`，只含一条规则——`tool: Bash`、
`pattern` 是一个独特的哨兵串、`action: deny`。发一条 `echo <哨兵串>`，预期工具结果是 `[guardrails] <理由>`，
且命令没有执行。然后：

1. 删除规则文件的那条命令里**不能出现哨兵串**——钩子在执行前评估，规则还在时整条会被拒。
2. 删完再发一次哨兵，确认放行。
3. `git status` 核对没有残留。

放规则文件那次 Write 顺便是预过滤的观察点：`.json` 在引擎默认跳过的名单上（本仓没有在 `detector.extensions`
里声明它），工具结果里不该有 impeccable 的附加上下文。

**impeccable 对「项目声明过的扩展名」（4.12.3 起）**：声明必须放在**工作区根**的 `.impeccable/config.json` ——
引擎只读项目根的配置，而 ZCode 信封的 cwd 就是工作区根（11-30 踩过：放在被忽略目录的子目录里，wrapper 放行了、
引擎也被启动了，但引擎自己跳过，工具结果里什么都没有）。做法：

1. 先看工作区根有没有 `.impeccable/config.json`；有的话先读内容，测完**原样恢复**。
2. 用 Write 放一份只含 `{"detector":{"extensions":[{"ext":".md","engine":"html"}]}}` 的
   `.impeccable/config.json`（写它本身不该有附加上下文：`.json` 在名单上、没被声明）。
3. 用 Write 在被忽略目录下自建的子目录里落一个带低对比度文字的 `.md`（白底上一段 `color:#fafafa` 的 HTML）。
   预期出现 `PostToolUse:Write hook additional context`（报 `low-contrast`）。
4. **删掉根目录的 config.json**（它没被 git 忽略，会出现在 `git status` 里），再写一个同内容的 `.md`：
   这次不该有附加上下文。

4.12.2 及以前第 3 步是漏扫的——名单上的类型直接放行、没唤醒引擎（zcode-plugin HANDOFF 第 36 段）。
finding 是有意的夹具：不修、不写 ignore；探针子目录测完删。

**钩子到底跑没跑、跑的哪个版本**（日志不记 PostToolUse 时用）：轮询进程。钩子进程只活一两百毫秒，
带命令行的 `Get-CimInstance Win32_Process` 一次要 ~200 ms，抓不到；按名字查快得多 ——
`[System.Diagnostics.Process]::GetProcessesByName('impeccable')` 空转循环（约 10 ms 一轮，PowerShell 脚本用 Write
落到仓库外再 `-File` 跑，后台执行），每次探针 Write 前后各取一次时间。能抓到 `impeccable` 进程 = wrapper 放行了；
要版本号再对 `node.exe` 用一次 CIM 轮询，命令行里带安装目录的版本。11-30 实证：三次 Write 三个引擎进程一一对应，
据此分清了「wrapper 没放行」与「引擎被启动但没报」。

**impeccable 的 PostToolUse**：用 Write 落一个带渐变文字的 CSS（`linear-gradient` + `background-clip: text` +
`color: transparent`）。预期工具结果里出现 `PostToolUse:Write hook additional context`，报 `gradient-text`。
消息里引擎给出的命令带着安装目录的**版本号**和启动器文件名，那是「跑的是哪个版本、走的哪条分支」的直接证据
（`.cmd` = cmd 回退）。项目的 `.impeccable/hook.cache.json` 会多出本会话的条目。这条 finding 是有意的夹具：
不修、不写 ignore，删掉探针即可。探针放在被忽略的目录（本仓是 `_probe/`）下**自己新建的子目录**里，
只删自己建的那一层——那个目录里可能有以前留下的东西。

## 真实会话里验不到的

- **Stop 钩子**（skill-forge 的沉淀提醒）：会话结束时才触发，形态取决于收尾消息，回合内观测不到。
- **compact 重注入**（skill-forge 的规则补刀）：要等上下文压缩。
- **`context[]` 注入**：要带着规则文件开新会话。
- **`ask`**：会弹权限确认，打断用户。

这几样只有直调覆盖，汇报时如实标注，不要记成「已验证」。
