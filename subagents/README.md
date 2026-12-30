# subagents/

子智能体定义的**分发源** —— 与 `skills/` 平行：那边一个目录一个技能，这边一个文件一个子智能体。
每个 `<名字>.md` 都是成品，复制到 `~/.zcode/agents/` 就能用，不需要过设置页；
[`AGENTS.md`](AGENTS.md) 不是定义，是派发路由的片段母本（用法见「路由片段怎么用」）。

> 除本文件与 [`AGENTS.md`](AGENTS.md)（路由片段）外，这个目录里的每个 `.md` 都是一个子智能体（体检与测试都按此认定），别的文档不要放进来。

| | `skills/` | `subagents/`（本目录） |
|---|---|---|
| 单元 | 一个目录，`SKILL.md` 必需 | 一个 `<名字>.md`：前言 + 系统提示词 |
| 用户级安装位 | `~/.agents/skills/`（跨 agent 共享）或 `~/.zcode/skills/` | **只有 `~/.zcode/agents/`** |
| 项目级安装位 | `<仓库>/.agents/skills/` 或 `<仓库>/.zcode/skills/` | `<仓库>/.zcode/agents/` |
| 生效 | 落到技能根，当前会话就能看到 | **会话启动时**读取，装完、改完都要开新会话 |
| 漂移检查 | 体检 F 面，逐字节 | 体检 F 面，模型与推理档位两行除外 |

## 安装

```bash
cp subagents/{standards-reviewer,spec-reviewer,researcher,implementer}.md ~/.zcode/agents/   # 用户级：四个全装
cp subagents/standards-reviewer.md ~/.zcode/agents/   # 挑着装
cp subagents/<名字>.md <仓库>/.zcode/agents/          # 项目级：只在该仓库生效
```

别写成 `subagents/*.md` —— 那会把本文件一起拷进 `~/.zcode/agents/`（它没有前言，宿主静默丢弃，只是多一份不明所以的副本）。

装完开新会话。更新时重新复制。装完还要照下一节把路由片段并进你的 AGENTS.md —— 只装定义不配路由，多数会话仍派 `general-purpose`。
⚠️ `~/.zcode/cli/agents/` 是子 agent 的运行输出目录，不是定义目录 —— 放那里不报错，只是找不到。

两个安装位的来历（读自程序包）：用户级是 `<storage.dir>/agents/`，`storage.dir` 配在 `~/.zcode/cli/config.json`，
缺省 `~/.zcode`，所以是 `~/.zcode/agents/`。项目级只认 `<仓库>/.zcode/agents/` 顶层的 `.md` / `.markdown`，
**不**像 skill 那样从 cwd 向上逐层找，也没有 `.agents/` 回退；附加目录（additional directories）的 `.zcode/agents/` 也算，
名字前加目录名。

## 路由片段怎么用

宿主不按任务分配子 agent：模型选谁，看的是清单行 `- <名字>: <描述> (Tools: …)` 里的 `description`，
和常驻规则里的点名。只装定义不配路由，多数会话仍派 `general-purpose`（2026-12-03 实测：四个定义装好后，
两天里的 10 次派发全是装完当天的验收探针，没有一次任务进行中自发派出）。

定义里的 `description` 已写成触发式，这是第一半；第二半是 [`AGENTS.md`](AGENTS.md)：
把正文里从 `# 子 agent 派发` 起的整段复制进你的 `~/.zcode/AGENTS.md`（用户级，所有项目生效）
或某个仓库根的 `AGENTS.md`（只该项目生效）。改动先落这个母本文件，再同步到各机器 —— 别两处各改各的。
片段里提到的 `jtstudio-code-review`、`research` 两个 skill 来自本仓库 `skills/`；没装它们片段也能用，
触发词的后半句（「审这段 diff」「查官方说法」）独立成立。

## 当前收录

| 文件 | 干什么 | 工具表 |
|---|---|---|
| [`standards-reviewer.md`](standards-reviewer.md) | 评审的 Standards 轴：对照仓库规范和坏味道基线审 diff | `Read`、`Bash` |
| [`spec-reviewer.md`](spec-reviewer.md) | 评审的 Spec 轴：对照原始需求审 diff，找缺失、多做、做错 | `Read`、`Bash` |
| [`researcher.md`](researcher.md) | 查一手来源，把带引用的结论写成一个文件 | `Read`、`Write`、`WebFetch`、`WebSearch`、`Bash` |
| [`implementer.md`](implementer.md) | 在独立 worktree 里按一张票做一个竖切 | `Read`、`Edit`、`Write`、`Bash`、`Skill` |

前三个是只读或只写一个文件的低风险角色。`implementer` 会改代码、动 git，等前三个用顺手了再用；它靠 `Skill` 加载 `tdd`，
所以要先装那条 skill。

## 装完先验收

### 先核对工具表

对会话说：「派 `<名字>`，不要调用任何工具，只输出三行：TOOLS=<它能调用的工具名>、AGENTSMD=<上下文里 AGENTS.md 的
第一个标题行，没有写 none>、SKILL=<有没有 Skill 工具>」。工具名应该恰好是文件里 `tools` 列的那几个，
外加宿主给的 `RespondToCoordinator`。

### 再逐个派发一次真任务

| 角色 | 对会话说 | 应该看到 |
|---|---|---|
| `standards-reviewer` | 「用 Agent 工具派 `standards-reviewer`，审 `git diff HEAD~1...HEAD`，规范来源列 AGENTS.md。」 | 一份 400 字以内的报告，每条带位置和依据；没有发现就一句「无发现」 |
| `spec-reviewer` | 同上，派 `spec-reviewer`，规格给一个最近的需求原文 | 三个问题各一组，每条引用规格原句；不给规格时回「无规格可对照」 |
| `researcher` | 「用 Agent 工具派 `researcher`，后台运行：查 X 的官方说法，结论写到 docs/research/x.md。」 | 你的会话继续往下走；稍后多出一个文件，每条结论带链接 |
| `implementer` | 「派 `implementer`，票是 <路径>，集成分支是 <分支名>，worktree 在 <目录>。」 | 它的 worktree 里出现提交；汇报里有测试清单 |

两个评审角色最好**一次派出两个**（同一条消息里发两个 Agent 调用），它们互不可见，这正是分两轴的意义。

## 和已装的 skill 怎么配合

- **`jtstudio-code-review`（主审裁决）与两轴评审子智能体（辅助）**：`standards-reviewer` 与 `spec-reviewer` 定位为**双轴辅助**（分别聚焦规范/坏味道轴与需求规格轴的平行排查），而 `jtstudio-code-review`（见 [`skills/jtstudio-code-review/SKILL.md`](../skills/jtstudio-code-review/SKILL.md)）是**主审裁决**——证据标准（测试重跑、产物量测、声明核对）、严重度分级（阻挡／应修／建议／观察）与最终并入结论一律以主审为准。
- **上游 `code-review`（可选替代，非默认）**：若选用上游 `code-review`（而非默认的 `jtstudio-code-review`），其第 4 步是「并行派两个子 agent，并把坏味道基线贴进提示词」。有了命名 agent，基线已经在它的定义里。
  skill 原文（上游，零改动）没写类型，派不派命名的由主 agent 当场决定；要指定就说「派 `standards-reviewer` 和
  `spec-reviewer` 审 X」，基线重复贴一遍无害。（JTStudio 流程已改用 `jtstudio-code-review`，不装上游 `code-review`。）
- **`research`** 的正文是「派一个后台 agent」，有了 `researcher` 就点名用它。
- **`grilling`** 里「事实交给子 agent 去查」那一步：代码库里的事实用内置的 `Explore`，要查文档的用 `researcher`。

## 文件怎么写

```markdown
---
name: "standards-reviewer"          ← 与文件名一致，只用字母、数字、连字符；宿主按它登记类型
description: "给模型看的简短说明"    ← 必填；写成触发条件，见代码块下第一条
color: purple                        ← 只影响显示
tools:                               ← 必须显式写出；不写等于继承全部
  - Read
  - Bash
injectAgentsMd: true                 ← 仓库的 AGENTS.md 进它的上下文
---
系统提示词……                          ← 必填
```

- **`description` 写「什么时候派它」，触发条件放开头。** 主 agent 选谁，看的就是清单行 `- <name>: <description> (Tools: …)`
  里的这一句，它的系统提示词此时还读不到；写成「我是谁、我怎么工作」的，只有被点名时才轮得到。同理，要它出场的 skill、
  命令、指令文件规则都写出 `name` —— 调用时不填 `subagent_type`，宿主一律派 `general-purpose`。宿主怎么选人、
  怎么查派发记录，见项目技能 `zcode-host-internals` 三节。
- **工具表显式写出。** 工具白名单生效，没列的就没有，`Skill` 也在其列。不写 `tools` 等于继承全部：你装的所有 MCP 工具的
  定义都会进这个子 agent 的上下文，每次派发都先为此付钱（实测同一个三行问题，继承全部的用了约 5.6 万 token，受限的约 6 千）。
- **`Skill` 只能用文件给。** 设置页的勾选清单固定九项（`Read`、`Grep`、`Glob`、`Bash`、`Edit`、`Write`、`WebFetch`、`WebSearch`、
  `TodoWrite`），没有 `Skill`。`implementer` 靠它加载 `tdd`，所以写在这里。从空白表单新建是得不到 `Skill` 的 —— 这是本目录存在的原因。
- **不钉模型。** 分发源里不写 `model` 与 `thoughtLevel`，装到哪台机器都跟随派发会话。想在本机固定模型，在设置页里选，
  那两行留在安装态里，不算与分发源分叉。
- **子 agent 没有 Agent 工具**，不能再派子 agent；「不要再派」不用写进提示词。工具表的用处是把改动和联网的能力收窄到角色需要的范围。

前言里宿主还会解析的键（`parseAgentProfileFromMarkdown`，界面上都没有控件）：`thoughtLevel`、`permissionMode`
（default / acceptEdits / auto / bypassPermissions / dontAsk / plan；项目级定义里这一项被丢弃）、`maxTurns`、
`memory`（`user|project|local`）、`disallowedTools`、`skills`、`mcpServers`。另外三条：`name` 只允许字母、数字、连字符
（设置页的校验）；应用自己保存时把 `name`、`description` 写成双引号字符串；宿主启动时会就地规范化 `model:` 一行的写法
（原子替换，其余内容不动），不用管。
- **后台运行不是 agent 的属性**，是派发时决定的（在会话里说「后台运行」）。`background` 键会被读进去，但没有逻辑用它。
- 内置类型 `general-purpose` 与 `Explore` 的名字不能占用。插件自带的 agent 当前调不到，所以定义只能这样手工分发。

## 在设置页里改

Settings → 子智能体（Subagents）。表单只有七项，与文件里前言的对应关系：

| 界面上的项 | 写进文件的 | 说明 |
|---|---|---|
| 名称 | `name` | 只用字母、数字、连字符，3–50 个字符 |
| 描述 | `description` | 展示给模型的简短说明，**必填** |
| 颜色标记 | `color` | 只影响显示 |
| 模型（右侧是推理档位） | `model`、`thoughtLevel` | 选「继承默认」就不写这两行，跟随派发它的会话；选了具体模型就固定成那个 |
| 可用工具 | `tools` | 见下面的两条规律 |
| 注入 AGENTS.md | `injectAgentsMd` | 保持打开。评审 agent 靠它拿到仓库规范 |
| 系统提示词 | 正文 | **必填** |

「可用工具」是一个二选一的下拉，加一张勾选清单：

- **「默认所有权限」**：文件里不写 `tools`，继承全部。**别用它图省事**，原因见上一节。
- **「自定义可用工具」**：文件里写 `tools:` 清单。带红点的三项（`Bash`、`Edit`、`Write`）会改动东西，只给确实要写的角色。

两条规律：

- **文件里已经有、但不在勾选清单里的工具名，界面保存时会原样保留。** `Skill` 就不在清单里，界面上既勾不上也看不到。
  装好 `implementer` 之后在设置页里改别的东西再保存，`Skill` 不会丢。
- **「自定义」模式下把九项全部取消，保存出来等于「默认所有权限」。** 清单为空就是继承全部。

界面上**没有**的键：权限模式、最大轮数、禁用工具、技能、后台运行。文案表里有这些词条，但这个版本的表单没有使用它们，
属于没做完的功能。它们只能在文件里写；界面再次保存时会从原文件带过去，不会丢。
设置页不支持建工作区级的 agent，用户级也「仅支持桌面端」。
列表分三组：「已安装」（用户级）、「插件子智能体」、「内置子智能体」；「打开用户子智能体目录」打开的就是 `~/.zcode/agents/`。
在表单里保存 = 往那里写一个 Markdown 文件，与手工放文件等价。

## 分发源与安装态

`subagents/<名字>.md` 是分发源，`~/.zcode/agents/<名字>.md` 是安装态。仓库根的 `node scripts/healthcheck.mjs` 的 F 面逐个比对：

- 模型与推理档位两行不比（本机设置）；前言结束线后的空行、换行符、文件末尾的空白不比。
- 工具表、颜色、系统提示词差一个字就报红，并指出在第几行。

报红时以分发源为准：本机的改动先回流 `subagents/`，再重新复制。本机没装的，体检自动跳过。

新增或修改一个子智能体时：改 `subagents/` 里的文件，重新复制，开新会话验收。
`tests/subagents.test.mjs` 守着分发源的规格（名字与文件名一致、描述必填、工具是列表且不含 `Agent`、评审角色只读、不钉模型）。

## 升级之后：五分钟探针

升级 ZCode 之后，或者哪天 agent 突然找不到，先跑一遍。在 `%USERPROFILE%\.zcode\agents\` 下建一个 `zz-probe.md`：

```markdown
---
name: "zz-probe"
description: "临时探针：验证用户级子 agent 定义是否被加载。测完即删。"
tools: [Read, Skill]
---
你是一个用于验证宿主配置的探针 agent。不读任何文件，不执行任何命令，不修改任何东西。
只输出恰好一行：PROBE tools=<你能调用的工具名，逗号分隔>
```

开一个**新会话**，对它说：「调用 Agent 工具，`subagent_type` 填 `zz-probe`，让它按系统提示词输出那一行。原样报告结果或错误。」

- 回了 `PROBE tools=Read,Skill,…`：目录生效、白名单生效。删掉探针文件，继续。
- 回了 `Agent type 'zz-probe' not found`：用户级目录变了。到 Settings → 子智能体（Subagents）点「打开用户子智能体目录」，
  看它打开的是哪里，把安装命令里的路径换成那个目录。

## 排错

| 现象 | 多半是 | 处理 |
|---|---|---|
| `Agent type 'X' not found. Available agents: …` | 文件不在用户级目录；或还没开新会话；或前言缺 `name` / `description` | 先做上面的探针，逐项排除 |
| 找不到，但文件明明在 `%USERPROFILE%\.zcode\cli\agents\` | 那是运行输出目录，不是定义目录 | 挪到 `%USERPROFILE%\.zcode\agents\` |
| 清单里有它，任务里却从不派它 | 宿主不按任务分配，派谁由主 agent 看清单行的 `description` 决定；不填类型默认派 `general-purpose` | `description` 改写成触发条件（「文件怎么写」）；要它出场的 skill / 命令 / 规则里点名；并在 AGENTS.md 里放路由片段（「路由片段怎么用」） |
| 子 agent 很慢，还没干活就很贵 | 用了「默认所有权限」，所有 MCP 工具的定义都进了它的上下文 | `tools` 里显式写出需要的工具；照分发源重新复制 |
| 子 agent 调不了 skill | `tools` 里没有 `Skill` | 照分发源重新复制；或直接在文件里加 `- Skill` |
| 子 agent 能改文件、能跑任意命令 | `tools` 没写成列表，被当成继承全部；或清单里勾了 `Edit`、`Write` | 只读的角色写成 `Read`、`Bash`；调研角色只留 `Write`，去掉 `Edit` |
| 勾了 `Grep`、`Glob`，子 agent 却没有报出这两个工具 | 这个版本里它们似乎不是给子 agent 的真实工具 | 不用管，`Bash` 能做同样的事；分发源里没有列它们 |
| 想在后台跑某个 agent | 这不是定义里的事 | 派发时说「后台运行」，或让模型带上后台参数 |
| 想限制权限模式、最大轮数 | 界面上没有这两项 | 直接在文件前言里写 `permissionMode`、`maxTurns`；界面再保存会保留 |
| 体检报「分发源 ≠ 安装态」 | 两边有一边改过 | 看报出来的那一行：本机的改动回流 `subagents/`，再重新复制 |
| 想只在某个仓库用 | 设置页不支持工作区级 | 手工放到 `<仓库>\.zcode\agents\`，同样开新会话 |
| 定义文件的 `model:` 行被改写过 | 宿主启动时会规范化这一行的写法 | 正常，内容不变 |

## 没有验证过的

- 「注入 AGENTS.md」关掉之后，子 agent 上下文里还有没有 AGENTS.md。只验过开着的情况。
- 回到旧会话再发一条消息，会不会读到改过的定义。这里一律要求开新会话。
- `background` 键：宿主和桌面应用的代码里都没找到读它的地方，按「无效」对待。升级后如果设置页出现了这个开关，以界面为准。
- `permissionMode`、`maxTurns`、`disallowedTools`、`skills` 这四个键：解析代码认它们，但四个角色都没用到，没有实测效果。
- 插件自带的 agent 为什么调不到：设置页说会加载，运行时找不到，原因没查明。读到的线索：启动流程里确实有把它们并进
  可用列表的代码（`loadPluginAgentTemplates` → `resolvePluginAgentProfiles`），但两轮探针（新会话里同样）里 `visual-judge`
  与 `pdf:visual-judge` 都报 not found；官方 `diagnosing-plugins` 的说法是清单的 `agents` 字段「记录但不执行」。

## 移植到别的 agent

文件格式是按 ZCode 写的，只在 ZCode 上验证过。别的 agent 读取的目录不同（没有 `~/.zcode/agents/` 的等价共享位），
`tools` 等字段的写法也可能不同，移植前先对照那边的文档。

## 依据

以上行为 2026-11-30 至 12-03 在 ZCode 桌面版 4.0.0 上实测或读自程序包。核实方法与更多事实见项目技能 `zcode-host-internals`。
11 条 skill 的来源与取舍见 [`docs/upstream/mattpocock-skills/README.md`](../docs/upstream/mattpocock-skills/README.md)。
