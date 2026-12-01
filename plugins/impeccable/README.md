# impeccable（ZCode 适配版）

把上游 [pbakaus/impeccable](https://github.com/pbakaus/impeccable) —— 「编码智能体的设计词汇表」——
以 ZCode 插件形态落地：**1 个 skill（24 个设计动词）+ 1 个 `/impeccable` 命令路由 + PostToolUse 设计钩子**。
上游面向许多编码智能体（Claude Code、Cursor、Codex…）但没有 ZCode 通道；本插件不改上游代码，
直接 vendor 其**通用产物**（`.agents/skills/` 变体）—— 该变体的 frontmatter 恰好只有
`name` / `description` / `metadata` 三个字段，与 ZCode 允许的字段集完全一致。

## 来源与版本

| 项 | 值 |
|---|---|
| 上游仓库 | https://github.com/pbakaus/impeccable（Apache-2.0） |
| vendored 版本 | `4.12.0`（上游 skill 版本，来源见下一行）。**插件版本号跟随上游**：minor 位对齐；**只动适配层时在上游版本上进 patch 位** —— 插件 `4.12.1` = 上游 `4.12.0` + 适配层修订（根 AGENTS.md 要求插件目录内任何改动都 bump）。上游后来出到同名 patch 版时，插件再进一位。插件版本号见 `.zcode-plugin/plugin.json` |
| vendored 来源 | 上游 tag `skill-v4.12.0`（commit `e8bb443`，2026-11-28）的 `.agents/skills/impeccable/` |
| 排除内容 | `agents/`（Codex 专用 TOML subagent，ZCode 插件无对应分发通道；技能在无 subagent 环境下按自带降级路径运行） |
| 未改动 | `SKILL.md`、`reference/`、`scripts/` 保持上游原样，便于机械比对与更新 |

## 安装

仓库根本身是市场源（见根 [README](../../README.md)）：**Settings → Plugins → Add marketplace**
指向本仓库目录 → 对 `impeccable` 点 **Install** → **开新会话，或回到原会话再发一条消息**（hook 配置在会话启动或恢复时加载，
运行中的回合不热加载；更新后同样，2026-11-30 实测）。

## 用法

- **自动触发**：说「把这个页面 polish 一下」「critique 这个界面」等，ZCode 按技能 description 触发。
- **命令入口**：`/impeccable <verb> [target]`（见 [commands/impeccable.md](commands/impeccable.md)）。
- **纯检测**：`npx impeccable detect src/`（62 条确定性规则，无需 LLM；`--json` / `--github` 可用于 CI）。
- 上下文文件：`/impeccable init` 生成 `PRODUCT.md`，`/impeccable document` 生成 `DESIGN.md`。

## 设计钩子

`hooks/hooks.json` 只接 **PostToolUse（matcher `Edit|Write`）**：每次编辑后由
[design-hook.mjs](hooks/design-hook.mjs) 调引擎 `hook` 动词扫描被改的 UI 文件。

> **判定口径**：编辑钩子走的是**文件扫描**（静态 HTML 或正则引擎，没有布局、不加载字体），与 URL 扫描、
> live overlay（浏览器引擎）对 `overused-font`、渐变上的对比度、`nested-cards` 三条规则的读法不同 ——
> 例如 `overused-font` 看声明而不是实际渲染；`nested-cards` 只在完整页面上跑，卡片要有阴影或四边
> Tailwind 边框类，再加圆角或背景。细则见上游 [PR #1687](https://github.com/pbakaus/impeccable/pull/1687)
> 写进 `docs/CLI-CONTRACT.md` 的说明（2026-11-27 并入 `next`，当时尚未到默认分支）——
> 也就是上游对 [#1470](https://github.com/pbakaus/impeccable/issues/1470) 的回应。

**压掉一条 finding 时，命令要按 shell 换写。** 钩子消息里给出的 ignore 命令是 **PowerShell 语法**
（`& '…\impeccable.cmd' hooks ignore-value …`，开头的 `&` 是 PowerShell 的调用操作符）。在别的 shell 里
照抄是语法错误 —— Git Bash 报 `syntax error near unexpected token '&'`，cmd 报 `此时不应有 &`。
换写只改「怎么调到启动器」，参数原样：

| 在哪里跑 | 写法 |
|---|---|
| PowerShell | 照消息原样：`& '<安装路径>\skills\impeccable\scripts\impeccable.cmd' hooks ignore-value …` |
| cmd.exe | 去掉开头的 `& `，其余不变 |
| Git Bash（ZCode 的 Bash 工具） | 同 cmd：去掉开头的 `& `，其余原样 —— 反斜杠路径、引号、`.cmd` 都不用动 |

- 路径就用消息里给出的那个安装路径，不用自己找。
- 值与 `--reason` 含空格要加引号。`"*"` 在 Git Bash 里**必须**加引号，否则被当通配符展开。
  PowerShell 里用单引号字符串时，撇号要写两遍（或改用双引号）。
- finding 行给出 `ignore-value <rule> <value>` 的照那对填；没给出的（如 `gradient-text`）用
  `ignore-value <rule> "*" --file <路径>` —— 这类规则没有可提取的值，带值传进去引擎会拒绝并提示改用 `--file`。
- `ignore-file` / `ignore-rule` 压得太宽，要用户明确同意再用；拿不准就留着 finding，在回复里说明理由。

2026-11-30 实测：带值与文件级两种命令，在 cmd、PowerShell、Git Bash（只去掉 `&`，路径原样）下写入的
`.impeccable/config.json` 除时间戳外逐字段相同，值与理由里的空格、冒号、撇号、括号都不丢。Git Bash 里改正斜杠、
换无扩展名的 sh 启动器、加 `sh ` 前缀也都能跑，但不是必需。`hooks` 子命令没有 `--help`，完整用法见技能的
[reference/hooks.md](skills/impeccable/reference/hooks.md)；`hooks status` 可查看当前生效的 ignore。

**先看文件类型，再决定要不要唤醒引擎。** 决策在 [hooks/lib/hook-core.mjs](hooks/lib/hook-core.mjs)：
引擎只扫标记、样式与组件文件（外加 `.js` / `.ts`），其余扩展名默认跳过，而走一遍
sh → 启动器 → 引擎的链路本机要约 0.17 s。wrapper 用一张名单（文档、数据、非界面源码、二进制）
把这些类型拦在链路之前。没列到的一律照旧交给引擎——无扩展名、未知扩展名都算。
信封解析不出来、或取不到路径（如 `apply_patch`）时同样照旧启动。取路径的字段与顺序
（`tool_input.file_path` → `tool_input.path` → 顶层 `file_path`）和引擎一致。

**名单上的类型，项目声明过就照常唤醒引擎。** 引擎的 `hook` 动词和 `detect` 一样读项目配置：
`.impeccable/config.json` 或 `config.local.json` 的 `detector.extensions` 里声明过的扩展名
（Blade、Twig、ERB、Handlebars 这类模板，或任何别的类型），编辑时照扫。首版（4.12.0–4.12.2）把这张名单
当成「引擎永远不扫」，项目若把名单上的扩展名（如 `.md`）声明进去，这类文件的编辑一次也不会唤醒引擎。

**声明要放在工作区根。** 引擎只读**项目根**的那两份配置：信封的 `cwd` 所在目录下有 `.git`、`package.json`
或 `.impeccable` 之一，它就是项目根；否则取被编辑文件之上第一个带这三者之一的目录；都没有才用 `cwd`。
子目录里的声明不参与，项目根之外的文件也不扫。ZCode 的信封 `cwd` 就是工作区根，所以在真实会话里
只有根目录 `.impeccable/` 里的声明算数（2026-11-30 实测：声明放在子目录时，wrapper 放行了、引擎也被启动，
但引擎自己跳过）。wrapper 放行前从被编辑文件所在目录向上读沿途的两份配置——比引擎的范围宽，
顶多启动一次、由引擎自己跳过，不会漏。引擎 0.1.32 的规则记在 `tests/impeccable-declared-ext.test.mjs`
的文件头（读上游源码定的，并用引擎自带的审计日志 `IMPECCABLE_HOOK_LOG` 对过），re-vendor 时照它复验。

名单是上游扫描范围的第二份描述，靠对照测试防漂移：`tests/impeccable-hook.test.mjs` 留了一份上游
`ALLOWED_EXTS`，两者相交即红。**re-vendor 时必须对照上游更新那份副本**（见下方 runbook 第 6 步）。

**退出码**：引擎退出多少，wrapper 就如实传导多少——引擎的报错自带可操作指引（例如首跑要下载引擎）。
`sh` 起不来才退到 `cmd.exe`；两支都 spawn 失败、或启动器文件不存在时退出 0。
钩子不拦截编辑：上游的 `hook` 动词只在编辑后给提醒。

**为什么无需设 `IMPECCABLE_HOOK_HARNESS`**：引擎的 harness 侦测（`crates/hook` 的
`resolve_harness`）对 Claude 风格 snake_case 信封（`hook_event_name` / `tool_name` /
`tool_input`，无 `turn_id` / `conversation_id`）的 fallback 就是 `claude`，
而 ZCode 的 hook 信封正是这一形态。

**Windows 启动顺序**：wrapper 先试 `sh`（bash 启动器是上游主力路径），spawn 失败再退 `cmd /c impeccable.cmd`
（上游自注该启动器尚未在真实 Windows 上验证过）。

⚠️ **钩子进程的 PATH 不是 Git Bash 的 PATH**：钩子由 ZCode 直接 spawn（`command: node`），PATH 继承自桌面应用。
本机持久 PATH 里 Git 只有 `<Git>\cmd`（没有 `sh.exe`），所以真实会话里首选分支 ENOENT，**实际跑的是 `cmd.exe` 回退**
（2026-11-30：按持久 PATH 仿真钩子环境，确认走的是回退；会话内用 Write 写探针 CSS，端到端通过）。
在 Bash 工具（Git Bash）里手跑 wrapper 走的是 `sh` 分支 —— 验证不到回退路径。

v1 未接 SessionStart / Stop（避免非 UI 会话的固定开销）。要补全成与上游 Claude 插件等价，
在 `hooks/hooks.json` 的 `hooks` 对象里追加（timeoutMs 照抄上游 5s / 30s）：

```json
"SessionStart": [{ "hooks": [{ "type": "process", "command": "node",
  "args": ["${ZCODE_PLUGIN_ROOT}/hooks/design-hook.mjs"], "timeoutMs": 10000 }] }],
"Stop": [{ "hooks": [{ "type": "process", "command": "node",
  "args": ["${ZCODE_PLUGIN_ROOT}/hooks/design-hook.mjs"], "timeoutMs": 30000 }] }]
```

## 首跑与引擎二进制

引擎是自包含二进制（skill 内不带），按 `scripts/engine-checksums.txt` 校验后下载，
落在 `~/.impeccable/bin/<engine 版本>/`（不在插件缓存里）。skill 的 `scripts/VERSION` 钉死引擎版本，
所以**升 skill 必须同时拿到对应 engine**。安装后建议先手动跑一次 `detect` 或任一动词把下载预热掉，
再依赖钩子——否则第一次 PostToolUse 可能因下载超时被掐（timeoutMs 10s）。

网络受限时启动器会报错但给出可操作提示。三条逃生口，按省事程度排：

1. **经 GitHub API 取发布件**，不经过 `github.com` 的跳转：
   `gh release download engine-v<版本> -R pbakaus/impeccable -p '<asset 名>*' -D <目录>`
   （asset 名见 `engine-checksums.txt` 第二列，如 `impeccable-windows-x64.exe`），
   再把二进制放到 `~/.impeccable/bin/<版本>/impeccable.exe`；启动器首次运行会按清单校验并打 `.verified` 戳。
   本机 2026-11-30 实测：`github.com` 直连超时，`api.github.com` 与发布 CDN 可达。
2. `IMPECCABLE_BIN` 指向预装的引擎。
3. 源码 `cargo build --release -p impeccable`（stable 工具链即可编）。

## 更新 runbook（上游出新版时）

```bash
# 1) 看两个版本之间改了什么：钩子协议、扫描范围、钉住的引擎版本
gh api "repos/pbakaus/impeccable/releases?per_page=30" --jq '.[] | .tag_name + "  " + .published_at'
# 2) 取上游产物到仓库外的空目录。github.com 可达：
git clone --depth 1 --branch skill-v<版本> --filter=blob:none --sparse https://github.com/pbakaus/impeccable /tmp/imp-new
git -C /tmp/imp-new sparse-checkout set .agents/skills/impeccable crates/hook
#    github.com 连接被重置：改走 Git Data API 逐个取 blob，取完用
#    git hash-object --no-filters <文件> 对照树里的 sha，应全部相等。
#    完整命令见项目技能 .zcode/skills/upstream-skill-port 的「零、先量常驻成本」。
# 3) 比对
diff -rq /tmp/imp-new/.agents/skills/impeccable plugins/impeccable/skills/impeccable
# 4) 重新 vendor（保持排除 agents/），根目录的 NOTICE.md 一并同步
cp -r /tmp/imp-new/.agents/skills/impeccable/. plugins/impeccable/skills/impeccable/
cp /tmp/imp-new/NOTICE.md plugins/impeccable/NOTICE.md
# 5) 四处版本号对齐：plugin.json、根 marketplace.json、根 README.md 与 README.en.md 的插件表；
#    再改本 README 的 vendored 版本与 commit
#    仅改适配层（没换上游版本）时同样四处 bump：在上游版本上进 patch 位，见上表「来源与版本」
# 6) 对照上游 crates/hook/src/hook_lib.rs 的 ALLOWED_EXTS，
#    更新 tests/impeccable-hook.test.mjs 里的副本（名单与它相交即红）；
#    上游若动了 detector.extensions 的读法，照 tests/impeccable-declared-ext.test.mjs
#    文件头的实测语义逐条复验（取配置的位置、匹配方式、相对路径的基准）
# 7) 取对应版本的 engine（见上一节），跑 node --test，再对一个界面文件实跑一次钩子 ——
#    必须在**真实会话**里触发（用 Edit/Write 改一个项目内的界面文件，看工具结果里有没有钩子上下文）；
#    在 Git Bash 里手跑 wrapper 走的是 sh 分支，验证不到本机实际使用的回退路径
```

## 已知校验误报

plugin-creator 的 `validate-plugin.mjs` 会对上游 bundle 报一条
`Unresolved placeholder: skills\impeccable\scripts\live-browser.js` —— 那是上游源码自带的一句
`// TODO` 注释（live-browser.js 内），属脚手架占位符扫描对第三方打包产物的误报；
ZCode loader 只在 manifest / hook 命令串里替换 `${…}` token，不扫 skill 内 JS，无实害。
按「上游文件不改动」原则保留，重 vendor 后仍会出现，勿当缺陷修。

## License

上游 impeccable，Apache-2.0，版权属 Paul Bakaus 及贡献者 —— 见本目录
[LICENSE](LICENSE) 与 [NOTICE.md](NOTICE.md)。本插件的适配 glue（wrapper / hooks /
command / README）随本仓库以 MIT 分发。
