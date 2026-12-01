---
name: zcode-host-internals
description: ZCode 宿主内部机制的事实与核实法：自定义子 agent 怎么定义、放在哪、哪些字段生效、插件自带的 agent 能不能调；skill 清单每轮注入的预算（metadataBudget）怎么记账、超限怎么降级、怎么估算。文档没写或与实测不符、要判断某流程做成 skill / 命令 / 子 agent、要给 skill 库算上下文成本时使用。
when_to_use: 要在 ZCode 里定义子 agent（Agent 工具的 subagent_type）；插件里放了 agents/ 却调不到；skill 数量逼近预算或清单只剩名字；官方 zcode-guide 的说法与实测对不上、要从程序包读出真值；整包 vendor 上游 skill 集之前算成本。
metadata:
  author: agent
  version: 1.0.7
---

# zcode-host-internals — ZCode 宿主内部机制

以下事实 2026-11-30 至 12-01 在桌面版 4.0.0 上读自程序包并发探针实证，构建版本会变；标「未实测」的是只读到代码、
没跑过。定义子 agent、vendor 上游、改插件之前，与现实对不上的那条先重测。

## 一、文档与实测对不上时怎么核实

三份文档会打架：`zcode-configuration-guide`（总览，说插件贡献 agents）、`diagnosing-plugins`（诊断，说清单的
`agents`「记录但不执行」）、Agent 工具说明。真值在两个程序包里：

- **宿主核心** `ZCode 安装目录/resources/glm/zcode.cjs`（约 16 MB 的压缩单文件；环境变量 `ZCODE_WINDOWS_APP_INSTALL_DIR`
  就是安装目录）。skill 清单、子 agent 的加载与解析都在这里。
- **桌面应用主进程** `resources/app.asar`（约 385 MB，归档不压缩）。设置页的表单字段、用户级目录的解析在这里。

做法：

- **按可读名搜**。压缩后的函数名是随机的，但每个函数都带一句登记 `r(函数,"可读名")`（asar 里是 `s(函数,"可读名")`），
  搜可读名字符串就能定位：`loadZCodeAgentProfiles`、`loadPluginAgentTemplates`、`resolveSubagentRuntimeProfiles`、
  `parseAgentProfileFromMarkdown`、`parseSubagentMarkdownSelection`、`buildSkillsContent`、`formatSkillLine`、
  `collectSkillsListingAttachment`、`resolveUserSubagentRoot`、`serializeSubagentMarkdown`。
  没有可读名的内层函数，搜它里面独有的字面量（诊断码 `agent_missing_frontmatter`、清单表头）。
- **界面字段按 i18n 键取**：`"settings.<页面>.<键>":` 在 asar 里出现两次（中、英）。用 `Buffer.indexOf` 按字节定位键名、
  读后面 200 字节按 utf8 解码。整份文件按 latin1 读会把中文读成乱码。
- **用 node 做纯字符串定位**，不用 grep 拉上下文：本机 grep 是 ugrep，带 UTF-8 的变长上下文报 `exceeds complexity limits`。
  脚本走 `node - "<路径>" <<'EOF'` 的引号 heredoc，`process.argv[2]` 是路径：

  ```js
  const s = require('fs').readFileSync(process.argv[2], 'utf8');
  const i = s.indexOf('function Pni(');       // 或先搜可读名，再回到它的登记处往前找函数体
  console.log(s.slice(i, i + 2600).replace(/\s+/g, ' '));
  ```

- **脚本里别写双反斜杠**。Bash 工具会把 heredoc 里的 `\\` 吃成 `\`（单个的不受影响），正则当场语法错。
  要替换反斜杠用 `split(path.sep).join('/')`。带 `/tmp` 的路径传给 node 前先 `cygpath -m`。
  拼进 `new RegExp('…')` 的转义同样中招（12-01 又踩一次）：要用反斜杠就 `String.fromCharCode(92)` 拼，或写成正则字面量。
- **界面文案表里有词条 ≠ 表单里有这个控件**。i18n 键在文案表里每种语言出现一次，表单代码里引用它才算数。
  核法：按字节定位键名，数它出现在文案表区间之外的次数 —— 0 次就是没做完的功能留下的死词条（12-01：
  `settings.subagents.form.background.*`、`permissionMode`、`maxTurns`、`disallowedTools`、`skills` 五个键都是 0 次）。
- **只读已知路径**，别对 `~/.zcode` 全盘 grep（很大，跑不完）。
- **读到代码 ≠ 这个会话能用**。静态读到的分支可能没接上（三节的插件 agent 就是）。
- **规划模式下宿主连子 agent 的 `node`、`gh`、`git` 一并拦**，只放行 `ls`、`find`、`grep`。要跑代码才能定的核实，
  写进方案的第一步，留到执行阶段。

## 二、skill 清单的预算（每轮注入）

- **配置项**：`~/.zcode/cli/config.json` 的 `skills.metadataBudget`，默认 `20000`。单位是字符（JS 字符串长度），
  不是 token；中文一个字算一个。
- **只能手改这个文件**（2026-12-01 读自 `zcode.cjs` 0.18.0 与 `app.asar`，生效与否用探针实证，放法见下）：设置页没有这个控件
  （asar 里 `metadataBudget` 只出现在诊断包的 `sanitizeCliConfig` 里），没有环境变量（`parseEnvConfig` 只认存储、
  代理、日志、并发那几个 `ZCODE_` 前缀键），命令行覆盖项（`createConfigCliOverrides`）里也没有。项目级的
  `zcode.json` / `.zcode/config.json` 里写了**静默丢弃** —— 项目作用域的 schema 先把 `skills` 里非绝对路径的键滤掉。
  与技能启停条目并列写在 `skills` 对象里：
  `"skills": { "C:/…/SKILL.md": {"enable": false}, "metadataBudget": 30000 }`。
- **值必须是裸的正数**：schema 是 `number().finite().positive()`，不要求整数、没有上限。写成字符串、0 或负数，
  **整份用户级配置校验失败**（`config_file_invalid`，`loadFileConfig` 的 catch 把 config 置空）—— 新会话里
  hooks、MCP、插件启用状态全部回落到默认值，日志之外没有提示。落盘前先 `JSON.parse` 一遍并回读这个值。
- **开新会话就生效，不用重启应用**：配置在每次建会话时从磁盘重读（`createZCodeApp` →
  `createConfigWithPluginMigrations` → `loadFileConfig`），`createZCodeApp` 是每个根会话调一次的工厂
  （12-01 探针实证：改成 `100` 后新会话的清单只剩名字，改成 `30000` 后下一个新会话带回描述）。
  旧会话跟不跟随没测。
- **探针怎么放**：临时写成极小值（如 `100`）→ 用 CreateSession 在同一个工作区另开一个会话，让它不调工具、
  逐字抄清单的表头和前三行，并回答「清单各行有没有描述」「上下文里有没有 `[entrypoints] 待办账本`」→
  行里只剩名字和路径 = 预算生效；连开场注入也没了 = 整份配置被拒（上一个坑）。测完写回要用的值，再开一个会话
  确认清单带回描述，两个探针会话都归档。宿主不留清单记录，这是唯一的实证法。
- **GUI 重写配置不会冲掉它**：宿主核心写这个文件的 9 处（插件启停、插件选项、内置插件停用、界面语言、迁移）
  都是先展开读出来的整份对象、只改 `plugins` / `ui` 段；桌面应用写技能启停（`createSkillDataSyncMethods`）先展开
  已有的 `skills` 对象再改路径键。
- **预算是阈值，不是注入量**：清单没超限时，调高它每轮注入的字符数一个不变，变的只是悬崖的位置。
- **记账对象**：只有一份「skill 清单」附件 —— 表头 `The following skills are available for use with the Skill tool:`
  加每条一行，各行以空格拼接后的总长与预算比。命令不在其中：本机装着多个命令，模型上下文里看不到任何命令清单。
- **单行公式**（`formatSkillLine`）：`- <限定名>: <description 与 when_to_use 拼接后截到 250 字符> (file: <SKILL.md 绝对路径>)`。
  三处容易算漏：
  - 250 是 `description` 加 ` - ` 加 `when_to_use` 的**合计**，不是各自 250；截断处补 `...`。
  - **文件路径计入**。插件 skill 的缓存路径 100 字符上下，一条写满的插件 skill 约 370 字符，用户级 skill 约 300。
  - 插件 skill 的限定名是 `插件名:skill名`，另带 ` (also loadable as <skill名>)` 后缀。
- **降级是整份一起**（`buildSkillsContent`）：总长超预算，整份清单换成 `- <限定名> (file: <路径>)`，所有 skill 同时
  丢描述 —— 不是逐条截断，也没有告警。这就是「超预算后只剩名字、自动触发率骤降」的悬崖。
- **增量过同一道闸**：清单按每行指纹去重，会话中途新增或改动的 skill 另发一份小清单，按同一预算判断。
- **宿主不留清单记录**（2026-12-01 查过）：日志里没有任何清单或预算相关的行，只有启动时的计数
  （`bootstrap.app.startup.plugins.completed` 的 `skillRootCount` 等）；会话的 model-io 记录（`~/.zcode/cli/rollout/`）
  每条只存对话的尾部或增量，系统块和工具描述里也没有清单。实数拿不到，只能按公式估算。
- **估算用** `plugins/skill-forge/scripts/skill-budget.mjs`（`/skill-audit` 调的就是它）。能算准的是用户级、项目级、
  从市场安装的插件；**算不准的是应用自带的内置插件** —— 哪些内置插件启用中，磁盘上没有名单（插件注册表只记
  从市场安装的；缓存目录里留着早已不启用的旧版本）。脚本把内置部分按「应用自带且未被显式停用」计入，作为上限报出，
  并拿日志里的 `skillRootCount` 自检。2026-12-01 用本会话的真实清单校准：上限扣掉自检指出的未启用条目后，
  与真值差 1 个字符。
- `--cost <目录,…> --as <插件名>` 给候选估价，按候选**此刻所在的路径**计；装成插件后换成缓存路径，长短不同。

## 三、自定义子 agent

- **调用**：Agent 工具的 `subagent_type` 填 profile 的 `name`。内置保留名只有 `general-purpose`、`Explore`。
- **探针**：填一个不存在的名字，宿主回 `Agent type 'X' not found. Available agents: ...` —— 这行报错就是「当前有哪些
  类型」的实测，不花 token。定义在**会话启动时**读取：放好定义后本会话仍然找不到，要用 CreateSession 另开一个会话再探
  （测完归档）。让探针自述它能调用的工具，白名单是否生效一次看清。
- **放哪**（`resolveUserSubagentRoot` / `loadZCodeAgentProfiles`，探针实证）：
  - 用户级：`<storage.dir>/agents/*.md`。`storage.dir` 配在 `~/.zcode/cli/config.json`，缺省 `~/.zcode`，所以是
    **`~/.zcode/agents/`**。⚠️ 不是 `~/.zcode/cli/agents/` —— 那里放的是子 agent 的运行输出（`sess_*/`），放错位置
    不报错、只是找不到（2026-12-01 探针：第一版就放错了）。
  - 项目级：`<工作区>/.zcode/agents/*.md`，另加附加目录的 `.zcode/agents/`（名字前加目录名）。设置页不支持建
    工作区级的（「暂不支持工作区级创建或编辑」），手工放文件可以。
  - 只认顶层 `.md` / `.markdown`。**不**像 skill 那样从 cwd 向上逐层找，**没有** `.agents/` 回退。
- **前言键**（`parseAgentProfileFromMarkdown`）：必填 `name`、`description`，缺一个整条被丢、不报错。
  可选 `model`（`inherit` = 跟随会话模型；否则写 `提供方/模型名`）、`thoughtLevel`、`color`（red / blue / green / yellow /
  purple / orange / pink / cyan）、`permissionMode`（default / acceptEdits / auto / bypassPermissions / dontAsk / plan；
  项目级定义里这一项被丢弃）、`maxTurns`、`memory`（`user|project|local`）、`tools`、`disallowedTools`、`skills`、
  `background`、`injectAgentsMd`、`mcpServers`。
  - `tools` 必须是**列表**：`tools: [Read, Bash]`。写成 `tools:` 后面空着等于继承全部。
  - 白名单生效，**没列的就没有，`Skill` 也在其列**（四个真实子 agent 的自述）：`tools: [Read, Bash]` 的只有
    Bash、Read 加宿主给的 `RespondToCoordinator`；`tools` 里有 `Skill` 的才有 Skill 工具。
  - 不写 `tools` = 继承全部：你装的所有 MCP 工具的定义都进它的上下文。实测同一个三行问题，「默认全部」的子 agent
    用了约 5.6 万 token，受限的约 6 千 —— 默认全部不是省事，是每次派发都先付这笔钱。
  - 子 agent 没有 Agent 工具，不能再派子 agent；后台运行不是定义的属性，是派发时决定的（Agent 工具的后台参数）。
    文件里的 `background` 键宿主会解析，但宿主核心与桌面应用里都没找到读它的地方，按无效对待。
  - `injectAgentsMd: true`（界面的默认）时仓库的 AGENTS.md 会进子 agent 的上下文（自述里抄出了第一行）。
  - `name` 只允许字母、数字、连字符（设置页的校验）。应用自己保存时把 `name`、`description` 写成双引号字符串。
  - 宿主启动时会就地规范化定义文件里 `model:` 一行的写法（原子替换，其余内容不动），不用管。
- **设置页**：Settings → 子智能体（Subagents）→「新建子智能体」。表单**只有七项**：名称、描述、颜色标记、模型
  （右侧推理档位）、可用工具、注入 AGENTS.md、系统提示词。模型选「继承默认」（中文界面文案）= 文件里不写模型行，
  跟随派发会话；选了具体模型就固定成那个并带 `thoughtLevel`。
  可用工具是二选一：「默认所有权限」不写 `tools`；「自定义可用工具」写 `tools:` 清单，能勾的固定九项
  （Read、Grep、Glob、Bash、Edit、Write、WebFetch、WebSearch、TodoWrite），**没有 `Skill`**。
  文件里已有、不在清单里的工具名，界面保存时原样保留。**`Skill` 只能在文件里给**：直接在文件里写 `tools:` 清单
  （12-01 实测：`Read`、`Edit`、`Write`、`Bash`、`Skill` 在新会话里生效，自述工具恰为这五个加协调工具；用户确认界面上做不了）。
  「自定义」下全部不勾，保存出来等于「默认所有权限」。
  ⚠️ `permissionMode`、`maxTurns`、`disallowedTools`、`skills`、`background` 在**界面上没有控件**：文案表里有词条，
  但这个版本的表单代码没有引用它们（12-01 踩过：把文案表当成表单字段，手册多列了五项）。只能在文件里写，
  界面再保存时会从原文件带过去。
  「打开用户子智能体目录」打开的就是 `~/.zcode/agents/`。保存 = 往那里写一个 Markdown 文件，与手工放文件等价。
  分组：「已安装」（用户级）、「插件子智能体」、「内置子智能体」。
- **插件自带的 agent 现在调不到**（两轮探针，新会话里同样）：`visual-judge` 与 `pdf:visual-judge` 都报 not found，
  可用类型里只有内置名加用户级的那个。设置页文案说「插件 profile 来自已启用插件」，启动流程里也确实有把它们并进
  可用列表的代码（`loadPluginAgentTemplates` → `resolvePluginAgentProfiles`），但运行时就是找不到，原因未查明。
  官方 `diagnosing-plugins` 的说法是清单的 `agents` 字段「记录但不执行」。⇒ 要做子 agent，只能落在用户级或项目级目录。
- **分发源在仓库 `subagents/`**（一个角色一个文件，复制到 `~/.zcode/agents/` 即可用，不必过设置页）。
  怎么装、怎么验收、排错、文件写法都在 `subagents/README.md` —— 那是这个主题唯一的一份说明，
  别处的说法都是指向它的。体检 F 面比对分发源与安装态，模型与推理档位两行除外；
  `tests/subagents.test.mjs` 守着分发源的规格。
- **未实测**：回到旧会话再发一条消息会不会读到改过的定义（手册里一律要求开新会话）；`injectAgentsMd` 关掉时
  子 agent 上下文里还有没有 AGENTS.md；`permissionMode`、`maxTurns`、`disallowedTools`、`skills` 的实际效果；
  `Grep`、`Glob` 勾了之后子 agent 没有报出这两个工具，可能不是给子 agent 的真实工具。
- **问 agent 自己最快**：定义文件只是声明，实际生效的是宿主解析后的结果。直接派它、不让它调工具、只让它自述
  「能调用的工具名 / 上下文里 AGENTS.md 的第一行 / 有没有 Skill 工具」，三行就够，比读代码可靠。

## 四、skill、命令、子 agent 怎么选

| | 谁能触发 | 每轮成本 | 适合 |
|---|---|---|---|
| skill | 模型或人 | 占清单预算 | 模型要自己够得到、或别的 skill 要调的「纪律 / 词汇」 |
| 命令 `commands/<名>.md` | 只有人 | 无 | 编排型流程（多步、有副作用、不该被模型擅自启动） |
| 子 agent `.zcode/agents/<名>.md` | 模型经 Agent 工具派发 | 无 | 能 AFK 的角色：独立上下文、钉死的提示词、收窄的工具表 |

- 上游 skill 用 `disable-model-invocation: true` 表达「只能人调」，ZCode 忽略这个字段 —— 照搬会让编排流程变成
  模型可自动触发，还白占预算。对应物是**命令**：正文直接写进命令，要调模型可触发的 skill 就写「调 Skill 工具，名字是 X」。
  实例：`skills/` 下来自 mattpocock/skills 的 11 条（上游 27 条里只搬模型可调的）。
- **纯 skill 不需要插件。** 标准的 skill 目录放进任何技能根，宿主当场就认：2026-12-01 实测把 11 条放进项目级的
  `.agents/skills/`，当前会话的清单立刻多出 11 行，Skill 工具加载 `tdd` 成功、旁支文件路径正确。插件对纯 skill
  只是多一层包装，外加命名空间（`插件名:skill名`）和一套 bump / 镜像时序。注意这与子 agent 相反：agent 定义要新会话才读。
- 依赖只能单向：skill 与子 agent 调不到命令，命令可以调 skill。两个命令共用的参考文档放普通文件，互相指路径。
- 访谈、确认测试缝这类**要用户在环**的流程不适合子 agent；评审、调研、自包含的实现票适合。
- **工具表是硬约束，提示词不是**。「不许再派子 agent」写进提示词会被无视（上游 code-review、research 都出过递归
  扇出）；写进 `tools` 白名单（里头不给 Agent）才是宿主层的防线。ZCode 的子 agent 本来就没有 Agent 工具；
  工具表在这里的用处是把改动和联网的能力收窄到角色需要的范围，并避免「默认全部权限」把所有 MCP 工具的定义带进上下文。
