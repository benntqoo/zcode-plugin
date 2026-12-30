# 贡献指南（CONTRIBUTING）

本文件覆盖：如何新增插件 / 技能、hooks 开发的实测规矩、「配置了不生效」的排查手册。
阅读顺序建议：先读 [`docs/analysis/zcode-capability-gaps.md`](docs/analysis/zcode-capability-gaps.md)
（ZCode 插件兼容性三档清单），再动笔。

> 约定：**插件专属文档放 `plugins/<name>/README.md`；技能自身的说明放 `skills/<name>/`**；
> 开发库级约定写根 README；技能安装与目录约定写 [`skills/README.md`](skills/README.md)。

## 仓库结构

```
zcode-plugin/                          ← 市场源根目录
├── marketplace.json                   市场清单（plugins[].source 指向插件目录）
├── README.md / README.en.md           项目说明（中 / 英；各含一张插件版本表）
├── CONTRIBUTING.md                    本文件
├── AGENTS.md                          项目规则（只放「不读会做错事」的；改插件代码前必读）
├── doc-budget.json                    体量闸阈值（与 project-guardrails 的开场注入是同一份）
├── .agents/                           agent 文档面（2026-11-28 统一约定）
│   ├── HANDOFF.md                     交接文档：活账本（未完成项）+ 日期段日志
│   ├── history.md                     里程碑史（蒸馏后的长期结论）
│   ├── archive/                       冷层：账本投影 + 归档的旧章节
│   └── memory/                        memory-loop 项目记忆（MEMORY.md 入 git；inbox/ 公开仓不入库）
├── .zcode/skills/                     项目级技能（从本仓沉淀出的做事方法，入 git）
├── .zcode/commands/                   项目级命令（只由人触发的多步流程；入 git，.gitignore 里放行）
├── docs/                              analysis（能力缺口分析）/ plans / reviews / upstream（上游来源说明与许可）
├── scripts/                           audit-plugins（规范审计）/ healthcheck（九面体检）/ accept-plugin-update（插件更新后的验收）/ check-md-links（相对链接）
├── tests/                             node:test 单元 + 回归；support/ 是测试共用的取入口路径辅助（`pluginFile`）
├── .github/workflows/health.yml       CI：push / PR / 每周
├── plugins/                           插件源（每目录一个可安装插件）
│   └── <name>/
│       ├── .zcode-plugin/plugin.json  插件清单
│       ├── README.md                  该插件的安装 / 验证 / 回滚说明
│       ├── commands/                  斜杠命令（每条一个 .md）
│       ├── hooks/                     hooks.json + 钩子脚本（+ 自带 lib/）
│       ├── scripts/                   命令调用的脚本（纯函数可测，如 skill-forge 的清单用量估算）
│       └── skills/<name>/SKILL.md     插件分发的技能（单层目录）
├── skills/                            技能源（独立于插件，手动安装到用户级技能根；含 vendor 自 mattpocock/skills 与 Cocoon-AI/architecture-diagram-generator 两上游）
│   └── <name>/
│       ├── SKILL.md                   协议 / 方法正文
│       ├── assets/                    可执行件（如体量闸脚本）
│       └── references/                长内容（模板、实证）
└── subagents/                         子智能体定义的分发源（一个文件一个，手动复制到 ~/.zcode/agents/）
    └── <name>.md                      前言（名字、描述、颜色、工具表）+ 系统提示词
```

> vendored 的上游内容多两样：上游的 `LICENSE`，以及逐文件哈希清单 —— `impeccable` 的在插件目录里；
> `skills/` 下两上游（`mattpocock/skills` 与 `Cocoon-AI/architecture-diagram-generator`）的在 `docs/upstream/<upstream>/`，由 `tests/vendored-skills.test.mjs` 守卫。

> 钩子脚本一律用 **`.mjs`** 后缀。插件目录里没有 `package.json`，`.js` 能不能被当成 ESM
> 取决于 Node 的模块自动探测 —— `.mjs` 是显式的，不依赖 Node 版本。（skill-forge 的两个钩子曾是建仓时写的
> `.js`，2026-11-30 改掉了。）`tests/esm-suffix.test.mjs` 守着三件事：`hooks/` 下不留 `.js`、`hooks.json`
> 登记的脚本都存在且是 `.mjs`、入口在关掉模块探测时照常启动 —— 改钩子文件名时它会拦住「忘了改 hooks.json」。

## 新增一个插件

1. 建目录 `plugins/<kebab-case-name>/`
2. 写 `plugins/<name>/.zcode-plugin/plugin.json` —— 最小只需 `name`。
   **真正能跑的组件只有 5 类**：`commands`、`skills`、`hooks`、`mcpServers`、`userConfig`。
   `agents` / `outputStyles` / `settings` / `lspServers` 属于 `diagnosticOnly` —— 写进去会被识别、被记录，
   但**不执行**（详见能力缺口文档）
3. 做内容：`commands/*.md`、`hooks/hooks.json` + 脚本、`skills/<x>/SKILL.md`
4. 在根 `marketplace.json` 的 `plugins[]` 追加一条：

   ```json
   { "name": "<name>", "version": "1.0.0", "description": "...",
     "source": "./plugins/<name>", "category": "productivity" }
   ```

   **版本号四处一起动，而且最后动**：插件的 `plugin.json`、根 `marketplace.json` 的 `plugins[].version`、
   根 `README.md` 与 `README.en.md` 的插件表。更新检测口径 = marketplace 条目 version vs 已装 plugin.json version ——
   不 bump 版本，ZCode 不认为有更新，改动永远到不了安装态（**只改插件目录下的 README 也一样**：
   体检的「安装缓存逐字节」面会一直红到更新为止）。市场缓存是工作树的不定时拷贝（含未提交的改动），版本号相同
   不再重拷 —— bump 之后插件目录下又改了文件，就再 bump 一次，否则装进去的可能是「版本号已新、文件还是半成品」的
   那一份（2026-11-30 踩过）。
5. 本地自测 → commit → GUI 里对该插件执行更新/重装 → `node scripts/healthcheck.mjs`（版本对账与安装缓存两面转绿）
   + `node scripts/accept-plugin-update.mjs`（行为层）。**回到会话再发一条消息，或开新会话**都行 —— hook 配置在
   会话启动或恢复时加载，运行中的回合不热加载。

命名约束：插件 `name` 必须匹配 `^[a-z0-9][a-z0-9._-]{0,127}$`；命令文件名（去 `.md`）必须匹配
`^[a-z0-9][a-z0-9_:-]{0,63}$；SKILL.md 的 `description` **超过 1024 字符整条技能被丢弃**（非截断）。

**搬上游 skill 之前先量两样**。一是清单成本：每条 skill 每轮都占 skill 清单预算（名字 + 描述 + 路径），
用 `node plugins/skill-forge/scripts/skill-budget.mjs --cost <目录,…> --as <插件名>` 估。二是上游靠哪些字段控制行为：
`disable-model-invocation: true`（只能人调）ZCode 不认，靠它约束的 skill 直接搬会变成模型可自动触发 ——
这类改写成项目级命令。**纯 skill 的上游集放 `skills/`，不做插件**：手动复制即可用，不绑定 ZCode，也没有 bump 与镜像时序；
需要钩子或命令的才做成插件。完整做法见项目技能 `.zcode/skills/upstream-skill-port`，实例之一见
`docs/upstream/`（如 `docs/upstream/mattpocock-skills/README.md`、`docs/upstream/architecture-diagram-generator/README.md`）。

## 移除一个插件

与新增对称的一串动作，少一环就有静默残留：

1. 删前核实 `git status --short --ignored -- plugins/<name>` 为空（没有本地改动、未跟踪文件），再删目录
2. 删根 `marketplace.json` 的条目；根 `README.md` / `README.en.md` 的表行、小节、License，
   以及安装节里「其余 N 个插件开箱即用」的计数
3. 改 `AGENTS.md` 里点到它的规则；与它绑定的测试、钩子一并处理
4. **安装态不会自己消失** —— 要到用户在 GUI 里卸载为止。在那之前体检 B 面报
   「已安装但市场里已移除」：这是需要用户动手的硬失败，不是新异常
5. `.agents/HANDOFF.md` 账本里因它而失效的行，投影到冷层后删除

做法与依据见项目技能 `.zcode/skills/upstream-skill-port/` 的「七、移除一个 vendored 插件」。

## 新增一个技能

技能与插件的关键差别：**技能没有市场通道** —— 不进 `marketplace.json`，装法是手动落盘。

1. 建目录 `skills/<kebab-case-name>/`，写 `skills/<name>/SKILL.md`：

   ```markdown
   ---
   name: <name>
   description: 做什么 + MUST USE 当：<触发条件，写具体场景与关键词>
   ---
   ```

2. 长内容放 `skills/<name>/references/`（模板、实证、长文档），`SKILL.md` 保持可扫读
3. 需要打包成插件分发时（要 hooks / commands / 走市场）→ 挪到 `plugins/<name>/skills/<name>/`，
   按上一节的插件流程走（插件内技能只认 `skills/<名>/SKILL.md` **单层目录**）
4. 只该由人触发的多步流程（发布、迁移、改 git 历史）不做 skill，做**项目级命令**：`.zcode/commands/<名>.md`。
   frontmatter 只认 `description`、`argument-hint`、`allowed-tools`、`model`、`skills`、`disable-noninteractive`；
   宿主从 cwd 向上每一层的 `.zcode/commands/` 与 `.agents/commands/` 都认。用 `zcode commands list --json` 能看到它被发现了没有
5. 安装到用户级技能根（当前会话就能看到；没出现再开新会话）：

   ```bash
   cp -r skills/<name> ~/.agents/skills/<name>     # 或 ln -s "$(pwd)/skills/<name>" ~/.agents/skills/<name>
   ```

`description` 是**唯一触发依据** —— 别只写「一个关于 X 的技能」。
> ⚠️ 用户级与项目级**同名**时用户级胜出（各技能根带 `priority`，升序取首个匹配）——
> 分发技能时注意别撞仓库内已有的同名技能。

## 新增一个子智能体

与技能一样没有市场通道，但**一个文件就是一个子智能体**，放 `subagents/<name>.md`，手动复制到 `~/.zcode/agents/`
（用户级只有这一个目录；项目级是 `<仓库>/.zcode/agents/`）。定义在**会话启动时**读取，装完要开新会话。

1. 前言必填 `name`（与文件名一致，只用字母、数字、连字符）与 `description`；正文就是系统提示词，不能为空
2. **`tools` 必须显式写出** —— 不写等于继承全部，你装的所有 MCP 工具的定义都会进它的上下文。
   需要 `Skill` 的只能写在文件里：设置页的勾选清单固定九项，没有它（装好之后界面保存会保留清单外的名字）
3. **不钉模型**：分发源里不写 `model` 与 `thoughtLevel`，让它们跟随派发会话；本机想固定模型，在设置页里选
4. 体检 F 面比对 `subagents/<name>.md` ↔ `~/.zcode/agents/<name>.md`，模型与推理档位两行除外；报红以分发源为准
5. `tests/subagents.test.mjs` 守着上面几条；改完跑 `node --test tests/subagents.test.mjs`

约定与实测事实见 [subagents/README.md](subagents/README.md)。

## hooks 开发硬规矩（实测踩过的坑，别重复）

### 清单与结构

- `marketplace.json` 放**仓库根**、插件放 `plugins/` 下 —— 均已实测可用
- 插件清单目录首选 `.zcode-plugin/`，`.claude-plugin/`、`.codex-plugin/` 也认
- `hooks/hooks.json` 是**标准位置，自动加载** —— manifest 里不要再声明 `hooks` 字段指向它
  （重复声明会产生重复诊断；只有放非标准位置才需要声明）

### hooks.json

- 用 `"type": "process"` + **args 数组**，不要 `"type": "command"` 拼 shell 引号 —— Windows 上会炸
- **字段不能混用**：`process` 只认 `command` / `args` / `timeoutMs` / `statusMessage`；
  `timeout`（秒）属于 `command` 类型。写错字段 → 整条钩子被**静默丢弃**
- `matcher` 是**大小写敏感正则**。写错 = 永不匹配，且没有任何报错。
  SessionStart 的 source 有四种：`startup` / `resume` / `clear` / `compact`
- 引用插件自身资源用 `${ZCODE_PLUGIN_ROOT}`；插件**自带** `lib/`，
  不要 import 用户级 `~/.zcode/hooks/lib/`（用户改自己的库会把插件搞坏）。
  钩子的 stdin / stdout 走自带的 `hooks/lib/io.*`（三个自研插件各一份同语义拷贝），它顺带记一行遥测到
  `~/.zcode/hooks/plugin-telemetry.jsonl`（`PLUGIN_TELEMETRY=off` 关闭）。测试别往生产文件里写 ——
  要么关掉，要么像 `tests/hook-fail-open.test.mjs` 那样把钩子进程的 `HOME` / `USERPROFILE` 指到临时目录
  （遥测目录是从 home 推出来的）
- 支持的 7 个事件：`SessionStart` / `UserPromptSubmit` / `PreToolUse` / `PermissionRequest` /
  `PostToolUse` / `PostToolUseFailure` / `Stop`

### 钩子输出

- 严格 schema：**多一个 key 整个输出作废**
- 合法顶层 key 只有：`additionalContext` / `continue` / `decision` / `hookSpecificOutput` /
  `reason` / `stopReason` / `suppressOutput`
- 注入上下文 → `{ hookSpecificOutput: { hookEventName, additionalContext } }`
- Stop 拦截并让模型继续 → `{ decision: "block", reason }`
- **放行 → 空输出 + exit 0**，不要显式写 allow（会覆盖其他钩子的决策）
- **入口脚本整段包在顶层 `try/catch` 里，兜底走 `emitFailOpen(err)`**（不是 `emitPass()`）：裸露的顶层 `await`
  一旦抛错，进程以 exit 1 结束，当次注入或规则判定直接丢失。兜底同样是空输出 + exit 0，但遥测里记成
  `fail_open` 并带错误摘要 —— 包了兜底之后 ZCode 日志里不再有这个进程的条目，不留这一笔就和「真放行」
  分不出来。`tests/hook-fail-open.test.mjs` 用 `--import` 注入故障逐个守着（六个入口脚本现在都是这个形状）；
  新写的入口一律照 `session-entrypoints.mjs` 包上
- stdin payload 是 **snake_case 与 camelCase 双写**，取值两种都要试
- **插件全局生效**：一套钩子在所有工作区跑，钩子里**不能写死路径**，一律从 payload 的 `cwd` 现算

#### `hookSpecificOutput` 是 7 个分支，字段不能跨事件混用

源码里是 `discriminatedUnion("hookEventName", ...)`，**恰好每个事件一个分支**：

| 事件 | 该分支允许的字段 |
|---|---|
| `PreToolUse` | `additionalContext?` + **`permissionDecision?: "allow"\|"ask"\|"deny"`** + `permissionDecisionReason?` + `updatedInput?` |
| `PermissionRequest` | **`decision?`** —— `{ behavior:"allow", permissionUpdates:[{ type:"addRules", … }] }` 可直接改写权限规则集 |
| `Stop` / `SessionStart` / `UserPromptSubmit` / `PostToolUse` / `PostToolUseFailure` | **只有 `additionalContext?`** |

⇒ **能影响工具调用的只有 `PreToolUse` 和 `PermissionRequest`**。其余 5 个事件只能注入文本。
⇒ `hookEventName` 与当前事件不一致会直接抛错。

#### 多个钩子挂在同一事件上

| 字段 | 合并方式 |
|---|---|
| `additionalContext` | **累积（push 进数组），不覆盖** |
| `permissionDecision` | **后者覆盖前者**，最终归并 **`deny` > `ask` > 其它** |

⇒ 一个钩子「没意见」时必须发**空输出**，不能显式发 `allow` —— 那会把别人的 `deny` 冲掉。

#### `async: true` 的真实语义

只对 `type: "command"` 生效；语义是**后台 fire-and-forget**，不是「延后注入上下文」。
适合纯副作用钩子（写文件 / 上报）；要注入上下文就必须前台。
本项目实测（2026-11-30，真实会话一整天八百多次工具调用，宿主侧端到端、含 node 启动）：中位数约 **100 ms**，
九成在 140 ms 以内，最慢约 270 ms。挂全量 matcher 就要付这个代价，钩子第一件事应该是
「配置不存在就立刻退出」的快速路径。数字随机器和负载变，复核命令（改日期即可）：

```bash
node -e 'const l=require("fs").readFileSync(require("os").homedir()+"/.zcode/cli/log/zcode-2026-11-30.jsonl","utf8").split("\n");const a=l.flatMap(x=>{try{const o=JSON.parse(x);return o.event==="hook.run.allowed"&&o.context?.source==="plugin.project-guardrails@zcode-plugin.PreToolUse.1.0"?[o.durationMs]:[]}catch{return[]}}).sort((x,y)=>x-y);console.log(a.length,"runs: median",a[a.length>>1],"ms, p90",a[Math.floor(a.length*.9)],"ms, max",a[a.length-1],"ms")'
```

#### 钩子进程能拿到的环境变量

`ZCODE_PLUGIN_ROOT`（插件安装目录）/ `ZCODE_PLUGIN_DATA`（数据目录，**重装会清空**）/
`ZCODE_PROJECT_DIR`（＝payload 的 `cwd`）/ `ZCODE_SESSION_ID` / `ZCODE_PLUGIN_ID` /
`ZCODE_STORAGE_DIR` / `ZCODE_SKILL_DIR` / `ZCODE_APP_VERSION`（`CLAUDE_*` 双写）。
`hooks.json` 的 `command` / `args` 里可写 `${ZCODE_PLUGIN_ROOT}` 做替换，
但 `${ZCODE_SESSION_ID}` 在**声明期**替换会抛错，只能在运行时从 env 读。
长期数据写 `ZCODE_PLUGIN_DATA`，**别写回安装目录、别落 tmpdir**。

### 生效机制

| 项 | 行为 |
|---|---|
| 本地目录市场 | **不感知文件变化** —— 改了插件内容必须 bump `version` |
| hook 配置 | **会话启动或恢复时加载**，运行中的回合不热加载 —— 新开会话、或回到原会话再发一条消息都行（2026-11-30 实测：恢复的会话会重新走一遍插件解析） |
| 工作区级 hooks | **默认「待信任」**（`trustState: pending_trust`）；插件与用户级配置的 hook 直接派发、无此闸 |
| 安装缓存 | `~/.zcode/cli/plugins/cache/<marketplace-id>/<plugin>/<version>/` |
| 市场缓存 | `~/.zcode/cli/plugins/marketplaces/<id>/` 是仓库的**副本**（自带 `.git`），不是软链 |
| 插件数据目录 | `~/.zcode/cli/plugins/data/<name>@<marketplace>/`（env `ZCODE_PLUGIN_DATA`）。**重装会清空** —— 孻的状态必须能从零重建 |
| 安装记录 | `~/.zcode/cli/plugins/installed_plugins.json` |
| 启用状态 | `~/.zcode/cli/config.json` → `plugins.enabledPlugins` |
| 设置页 | 插件的 hooks **只读** —— 只能整体启用 / 停用插件 |

### 「配置了不生效」排查顺序

1. 同名遮蔽？（skill / command 是**用户级优先于工作区级**）
2. 更新后还没再发过消息？（hooks 在会话启动或恢复时加载，运行中的回合不热加载）
3. 没 bump version？（本地市场不感知变化）
4. 是工作区级 hooks 还在**待信任**？
5. 先读启动日志确认注册数 —— `hookCount` 是 `0` 就别再查脚本逻辑了：

```bash
grep "bootstrap.app.startup.plugins.completed" ~/.zcode/cli/log/zcode-$(date +%F).jsonl | tail -1
```

再交叉验证：

```bash
# 已装的就是当前源码？
diff -r plugins/<name> ~/.zcode/cli/plugins/cache/<mkt>/<name>/<ver>
# 钩子真跑过？（有状态文件 = 进程真起来过）
ls ~/.zcode/cli/plugins/data/<name>@<mkt>/
```

**「装好了」≠「生效了」** —— 重装不换**正在跑的回合**里的钩子。比对「重装时刻」与日志里最近一次
`bootstrap.app.startup.plugins.completed` 的时间，后者早于前者 ⇒ 钩子还没重新加载：回到会话再发一条消息（走恢复），
或新开一个。日志认 `timestamp` 不认 mtime。

### 权威文档在哪

ZCode **自带**官方 skill，比在线文档全 —— 先读它：

```
~/.zcode/cli/plugins/cache/zcode-plugins-official/zcode-guide/<最高版本>/skills/
├── zcode-configuration-guide/SKILL.md                        路径 / 作用域 / 优先级 / 合并规则
└── diagnosing-{skills,commands,hooks,plugins,mcp}/SKILL.md   分项排查手册
```

在线文档注意单复数：`/docs/skill`、`/docs/plugin`、`/docs/hooks`（复数 `skills` 是 404）。
官方插件源码位置：`<ZCode 安装目录>/resources/glm/packages/<官方插件>/dist/**/*.js`。
