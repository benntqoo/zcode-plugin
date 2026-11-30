---
name: plugin-update-acceptance
description: 当本地市场的插件（skill-forge / memory-loop / project-guardrails / impeccable）在 GUI 里更新或重装后、要验证新版本是不是真的生效，或体检 A 面绿、B 面红时使用。内容=四层验收各看什么（体检 → ZCode 日志 → 安装态直调 → 真实会话探针）、日志能证明什么不能证明什么、三条探针怎么放怎么收（deny、PostToolUse、项目声明过的扩展名）、同版本号下的陈旧快照怎么判、哪些入口在真实会话里验不到。
when_to_use: 账本里有「某插件在 GUI 里更新并验证」这类行；用户说「插件已更新，可以测试验证了」；或体检 A 面全绿而 B 面红。
license: MIT
metadata:
  author: agent
  version: 1.5.4
---

# 插件 GUI 更新后的验收

更新插件后「版本号对上了」只说明版本字符串换过了，文件可能是旧的（见下面「A 绿、B 红」）。验收要回答四个问题，各用一层证据。
前三个问题的工具是现成的 —— 体检加 `scripts/accept-plugin-update.mjs`，只有真实会话探针要人手放夹具：

| 层 | 回答什么 | 怎么做 | 看什么 |
|---|---|---|---|
| ① 体检 | 文件对不对 | `node scripts/healthcheck.mjs` | 八面全绿。A 版本三方对账（manifest = marketplace = 激活）、B 安装缓存逐字节。B 绿之后，回归套件跑的仓库源就等于安装态；A 绿 B 红见下节 |
| ② ZCode 日志 | 新会话加载的是不是新的、钩子有没有失败 | `node scripts/accept-plugin-update.mjs` 的 B 面 | 插件解析 `diagnosticCount` 为 0、开场上下文 `written`、没有 `hook.run.failed`、每次已完成的工具调用都留下了各钩子的放行行。更新之后还没有会话记录时它标「跳过」—— 新开或恢复一次会话再跑 |
| ③ 安装态行为 | 各入口在安装态上的行为 | 同一个脚本的 C 面（仓库里按路径 spawn 入口的测试跑在安装缓存上）、D 面（impeccable 两条启动分支与预过滤）；`--workspace <目录>` 顺带看某个仓的开场上下文 | 全绿。B 面红时，C 面红的就是安装态缺的行为 |
| ④ 真实会话探针 | 宿主 → 钩子 → 宿主这条回路 | 三条探针（见下） | 工具结果里的拒绝理由 / 附加上下文 |

## A 绿、B 红：同版本号下的陈旧快照（2026-11-30 实证，pg 1.1.12）

版本号对上只说明**版本字符串**换过了。本地目录市场的流转是「工作树 → 市场镜像目录 → 安装缓存」两次**保留 mtime**
的文件拷贝：镜像目录（`~/.zcode/cli/plugins/marketplaces/<市场>/`）不定时从工作树拍一份（含未提交的改动 —— 它的
`.git` 是拷来的，reflog 的时间戳与主仓逐条相同，不是走 git 协议的克隆），GUI 的更新再从镜像拷进缓存；
版本号相同就不再重拷。所以 bump 之后插件目录下又动过文件，镜像可能已经拍下了「版本号是新的、文件是半成品」的那一份。

**判法**（依次回答三个问题）：

1. **差在哪、朝哪个方向**：`git diff --no-index --stat -- plugins/<插件>/ <installPath>/`。
   「仓库 → 缓存」只有删除行 = 缓存比仓库旧 = 陈旧快照；两边各有增删 = 不是快照问题，另查。
2. **是不是某个提交**：对每个差异文件，拿缓存文件与 `git log -- <文件>` 里各提交的版本比（两侧都 `tr -d '\r'`）。
   一个都不匹配 = 工作树的中间态，git 历史里查不到。
3. **快照时刻**：缓存里的 mtime 就是源文件在快照之前的最后修改时间，一路保留到缓存。与仓库工作树的 mtime 并排看：
   缓存 mtime 早于仓库 mtime 的文件 = 快照之后又改过的。镜像目录的 mtime 晚于 `installed_plugins.json` 的
   `updatedAt` = 先装后刷。

**行为证据**（字节差异之外再要一条）：跑 `node scripts/accept-plugin-update.mjs` —— C 面把仓库里的行为测试原样跑在
安装缓存上，红的就是安装态缺的行为。11-30 实证：pg 1.1.12 的旧快照上，账本索引那条区分性用例红（显式 `ledger.from`
一行都不命中时仍列「活账本」）；把 pg 指到一个「退回拼接」的完整拷贝上做反向检验（`--manifest <假清单>`），
只有 guard 的三条红、其余全绿。`--workspace <目录>` 直接打出安装态钩子对某个真实工作区的开场输出
（当时 OpenScriptWriter 的那一行还带着「活账本 117 KB(5 死行)」）。

**修法**：再 bump 一次（四处一起动），GUI 里刷新市场后更新；不要手改缓存。复测 = 体检八面全绿 +
`node scripts/accept-plugin-update.mjs` PASS。刷新动作在 `zcode-*.jsonl` 里没有事件，别去 `find ~/.zcode` 找
（目录太大，会超时）；窗口内 `bootstrap.app.startup.*` 的时间只作旁证。

**bump 之后又动了插件目录时自查**：看镜像目录里该插件的 `plugin.json` —— 版本还是旧的 = 尚无带新版本号的快照，
接着改；已是新的而工作树还在变 = 半成品快照已存在，收尾时再 bump 一次。
`git diff --no-index --stat -- plugins/<插件>/ <镜像>/plugins/<插件>/` 直接看出镜像落后多少。

## 日志能证明什么

B 面就是按这些事实写的；判据本身由 `tests/acceptance.test.mjs` 用合成的日志记录守着。

`zcode-*.jsonl` 只记 `hook.run.allowed`（每个放行的 PreToolUse 钩子一行）和失败。**deny 与 PostToolUse 钩子的运行
不留任何行**（2026-11-30 实证：被拒的那次调用只有其它钩子的放行行、没有 `tool.call.started`；impeccable 回了话，
也没有 PostToolUse 行）。所以「日志零失败」只覆盖放行与失败两类事件，deny / PostToolUse 的证据只能取自工具结果。
对账因此按**已完成的调用**比（有 `tool.call.completed` 的才算），并且按调用 id 比、不按数量 —— 刚开始还没完成的调用
已经留下了放行行，数数量会被它抵消。不挑工具的钩子（本市场里不带 matcher 的 PreToolUse）一行都没有时单列一条，
不让「没出现过」等于「没问题」。
日志正文不含脚本路径，「加载的是新版本」靠激活清单的 `installPath` 加插件解析事件的时间来闭合。
落盘有约一分钟的延迟，刚发生的事查不到先别下结论。
**MCP server 连没连上**（11-30 实证，jev-decisions）：找 `mcp.server.connected`，`context.mcpServerName` 形如
`plugin:<插件>:<server>`，按 `sessionId` 认会话；失败在 `mcp.server.failed`，`context.stderr` 是子进程自己的报错；
`mcp.startup.completed` 的 `toolCount` 是该会话的工具总数，前后两个会话一比就知道多出几个。npx 型 server 连接失败后
不会在本会话重试——修好之后必须开新会话才算数。
每条放行记录的 `durationMs` 是宿主侧端到端的钩子耗时（含进程启动）—— 文档里的钩子性能数字从这里取，别用单次手测
（复核命令见仓库 `CONTRIBUTING.md`「async: true 的真实语义」一节）。

**恢复的会话也会换上新钩子**（11-30 实证）：插件 README 说「hook 配置在会话启动时快照，运行中的会话不热加载」
（根 README 与 CONTRIBUTING 的同一说法已在当天改正）。实测用户在 GUI 更新插件后**回到原会话发一条消息**，会话走的是
resume —— 日志里有一整套 `bootstrap.app.startup.*`（含 `plugins.completed`）和 `session.resumed`，进程轮询抓到
PostToolUse 钩子的命令行已经指向新版本的安装目录。当天的日志里 12 次会话恢复，60 秒内都跟着一次插件重新解析，没有例外。
开场注入也一样：这几个插件的 SessionStart 钩子 matcher 都含 `resume`，恢复时会重新注入（12:06Z 实证：
`session_start_context.resolved` 为 `written`，注入块重新出现）。只有 matcher 不含 `resume` 的钩子才必须开新会话。
别凭「这是恢复的会话」就断定钩子还是旧的 —— 拿证据（进程轮询，见 ④）。重启 ZCode 之后回到原会话是同一条路
（11-30 实证：重启后日志里又是一整套 `bootstrap.app.startup.*`，开场注入重新出现）。重启瞬间常有一串 `mcp.*` 的 warn
（`mcp.startup.failed: Session runtime closed`、官方 MCP 的请求被 abort），是换运行时的瞬态 —— 先看同一窗口里
有没有 `mcp.server.connected` 再下结论（B 面会替你看）。

## C / D 面背后的事

- **C 面怎么跑在安装态上**：仓库里「按路径取入口、再 spawn」的测试，入口路径都经 `tests/support/plugin-file.mjs` 的
  `pluginFile(import.meta.url, …)` 取；带着 `ACCEPT_INSTALLED=1` 它就把路径改指激活清单里该插件的 `installPath`。
  所以夹具只有一个真源，新写这类测试时照这个写法取入口，C 面靠这个调用形式发现它们（注释和用例标题里别照抄这串字面量）。
  直接 import 的纯函数仍取仓库源，由 B 面的逐字节比对担保。
- **fail-open（六个入口）**：`tests/hook-fail-open.test.mjs` —— 对照组证明夹具走到了目标代码；故障组用 `--import`
  预载补丁在目标路径上抛错，并断言标记文件存在。故障组同时断言遥测行是 `fail_open`、带错误摘要 —— 兜底之后进程
  exit 0，ZCode 日志里没有它的条目，这一行是唯一痕迹。遥测目录是从 home 推出来的常量：测试把钩子进程的
  `HOME` / `USERPROFILE` 指到临时目录来接住它，并把 `PLUGIN_TELEMETRY` 显式打开（体检和 CI 会带着 `=off` 起测试）。
- **留基线、看转绿**：再 bump 之前先跑一次 C 面，记下哪几条红；更新后再跑，那几条应当转绿、其余不动。
- **现成的区分性用例**：README 示例规则（Write + `\.env$` + ask）带 `content` 的写入 —— pg 1.1.13 及以前的安装态不命中
  （各字段拼成一整段，`$` 只锚在最后），1.1.14 起命中。它在 `tests/guard-per-field.test.mjs` 里，C 面自动覆盖。
- **impeccable 两条分支**（D 面）：钩子进程继承的是桌面应用的持久 PATH（注册表 User + Machine），不是 Git Bash 的。
  持久 PATH 上没有 `sh` 时第一项启动尝试 ENOENT，走 `cmd.exe` 回退。D 面对两份 PATH 各跑一次，先看
  `spawn('sh', ['-c','exit 0'])` 起不起得来（包装器自己就是这一步），再让真引擎扫一份带渐变文字的 CSS。
  持久 PATH 的字面值用 PowerShell 取：`[Environment]::GetEnvironmentVariable('Path','Machine') + ';' +
  [Environment]::GetEnvironmentVariable('Path','User')`（.NET 自动展开 `%VAR%`）。
- **持久 PATH 上有没有 `sh`**：要逐目录查时参数是 `-ErrorAction`，别拼成 `-ErrorActionAction`
  ——拼错时每个目录都报错，而汇总仍打印「none」，看起来像通过。
- **给验收工具自己做反向检验**：`--manifest <假清单>` 指向一份把某插件改指到坏拷贝上的清单，该红的面要红、
  别的面不受牵连。假的安装态要用**完整的插件目录**（遥测里的插件名取自它），依赖 HOME 的东西（日志、引擎缓存）别动。
- **临时的内联脚本别走 heredoc**：正文里带源码文件名会被 Mimosa 连坐（见 `mimosa-guarded-edits`）。能用常驻脚本就别再写一次性的。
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

**效果只在别的仓才看得到时**（如 pg 对 OpenScriptWriter 的开场体量块）：在那个仓的会话里（新建或恢复都行）让 agent
原样贴出注入里的那一行。本会话想代查：`ReadSession` 的 messages 里**没有**钩子的附加上下文，只有用户与助手的话 ——
要让那边的 agent 把行贴出来，再读它的回答，并与 `node scripts/accept-plugin-update.mjs --workspace <那个仓>` 打出的
那一行**逐字比对**（含字节数）—— 自报的内容有了独立对照才算证据（11-30：两边都是「HANDOFF 249 行/117 KB · AGENTS 15 KB」）。
未经用户同意，不要替他在别的项目里新建会话。

## 真实会话里验不到的

- **Stop 钩子**（skill-forge 的沉淀提醒）：会话结束时才触发，形态取决于收尾消息，回合内观测不到。不过它的输出会作为
  **下一轮开头的附加上下文**出现 —— 收尾消息像是「走通了非显然的流程」时，下一轮能看到它那段沉淀判断
  （11-30 实证一次，安装态 1.1.9）。
- **compact 重注入**（skill-forge 的规则补刀）：要等上下文压缩。
- **`context[]` 注入**：要带着规则文件开新会话。
- **`ask`**：会弹权限确认，打断用户。要验的只是「规则在真实回路里命不命中」，就用同形态的 deny 规则代替 ——
  判定是同一段逻辑，只是输出不同（11-30：`Write` + `\.zq9probe$` 的 deny 规则，带内容的写入被拒，删规则后放行）。

这几样只有直调覆盖，汇报时如实标注，不要记成「已验证」。
