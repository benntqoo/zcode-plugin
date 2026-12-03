---
name: zcode-host-internals
description: 改 skill 清单预算、定义子 agent、查宿主对 frontmatter 与钩子的真实行为时用：ZCode 宿主内部机制的读法与实测事实 —— 清单预算怎么记账与估算、子 agent 怎么核实、skill / 命令 / 子 agent 怎么选。
when_to_use: 文档没写或与实测不符、要从程序包读出真值；skill 数量逼近预算或清单只剩名字；插件里的 agents/ 调不到；自定义子 agent 装了却不被派发；vendor 上游 skill 前算成本。
metadata:
  author: agent
  version: 1.2.0
---

# zcode-host-internals — ZCode 宿主内部机制

以下事实 2026-11-30 至 12-03 在桌面版 4.0.0 上读自程序包并发探针实证，构建版本会变；标「未实测」的是只读到代码、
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

- **脚本里别写双反斜杠**（几份技能里只在这里记）。Bash 工具会把 `\\` 吃成 `\`（单个的不受影响），正则当场语法错。
  要替换反斜杠用 `split(path.sep).join('/')`；拼进 `new RegExp('…')` 的转义同样中招，要用反斜杠就 `String.fromCharCode(92)` 拼，
  或写成正则字面量。带 `/tmp` 的路径传给 node 前先 `cygpath -m`（node 不认 MSYS 的 `/tmp`）。给钩子喂 JSON payload 也一样：
  最稳的是 `spawnSync` 的 `input: JSON.stringify(payload)`，别在命令文本里手拼转义。
- **界面文案表里有词条 ≠ 表单里有这个控件**。i18n 键在文案表里每种语言出现一次，表单代码里引用它才算数。
  核法：按字节定位键名，数它出现在文案表区间之外的次数 —— 0 次就是没做完的功能留下的死词条（12-01 的实例是
  `settings.subagents.form.background.*`；整份死词条清单与它说明的问题见 `subagents/README.md`「在设置页里改」）。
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
  - `name` / `description` / `when_to_use` 的值两头是成对引号时宿主先剥掉（`parseScalar`）；description 的 1024 上限
    也按剥完算。2026-12-01 更正：此前说「宿主不去引号」，说反了。
- **frontmatter 的硬规则**（`NodeSkillAdapter`，读自程序包）：顶层键只认五个 —— `name` / `description` / `when_to_use` /
  `license` / `metadata`。多出来的键不丢技能，只让 `/skill <名>` 检查输出里的 `safeToAutoLoad` 变 no（没做探针）。
  有 frontmatter 而 `name` 或 `description` 缺失、或 description 超过 1024 字符 → 整条丢弃，不是截断。
- **降级是整份一起**（`buildSkillsContent`）：总长超预算，整份清单换成 `- <限定名> (file: <路径>)`，所有 skill 同时
  丢描述 —— 不是逐条截断，也没有告警。这就是「超预算后只剩名字、自动触发率骤降」的悬崖。
- **增量过同一道闸**：清单按每行指纹去重，会话中途新增或改动的 skill 另发一份小清单，按同一预算判断。
- **宿主不留清单记录**（2026-12-01 查过）：日志里没有任何清单或预算相关的行，只有启动时的计数
  （`bootstrap.app.startup.plugins.completed` 的 `skillRootCount` 等）；会话的 model-io 记录（`~/.zcode/cli/rollout/`）
  每条只存对话的尾部或增量，系统块和工具描述里也没有清单。实数拿不到，只能按公式估算。
- **估算用** `plugins/skill-forge/scripts/skill-budget.mjs`（`/skill-audit` 调的就是它）。能算准的是用户级、项目级、
  从市场安装的插件；**算不准的是应用自带的内置插件** —— 哪些内置插件启用中，磁盘上没有名单（插件注册表只记
  从市场安装的；缓存目录里留着早已不启用的旧版本）。脚本把内置部分按「应用自带且未被显式停用」计入，作为上限报出，
  并拿日志里的 `skillRootCount` 自检 —— 多出的是没启用的插件**根**，一个根可以带好几条，根数不等于条目数。
  2026-12-01 用真实清单校准：上限扣掉没启用的条目后差 1 个字符，差的是没剥的引号；同日已让取值处按宿主剥成对引号，
  更正后没有重新逐字符对账。那个会话拿自己的清单对出：脚本 53 条里有 4 条当次没注入，扣掉后约 1.70 万字符。
- `--cost <目录,…> --as <插件名>` 给候选估价，按候选**此刻所在的路径**计；装成插件后换成缓存路径，长短不同。
  `--lint` 按上面的硬规则逐条体检（字符数、顶层键、会不会被丢弃）。技能根有四个：用户级 `~/.zcode/skills/` 与
  `~/.agents/skills/`，项目级 `.zcode/skills/` 与 `.agents/skills/` —— 查同名遮蔽时四个都要列，少列一个就是空对空。

## 三、自定义子 agent

写法、安装、设置页、验收、排错与「没有验证过的」清单，**唯一的一份说明是 `subagents/README.md`**；这里只留派发机制与怎么核实。

- **派谁由主模型定，宿主里没有「分析任务再分配」的那一步**（2026-12-03 读自 `zcode.cjs`）。宿主只做两件事：
  - **发清单**：把可用类型发进对话（`collectAgentListingAttachment`；首次带表头 `Available agent types for the Agent tool:`，
    之后只发增减的差量）。每行 `- <name>: <description> (Tools: <工具表>)`（`formatAgentProfileForPrompt`）——
    description 原文不截断、换行折成空格，系统提示词不进清单。
  - **按名字找 profile**：执行入口是 `subagent_type ?? general-purpose` —— **不填类型静默派 `general-purpose`**，不报错。
    名字先精确匹配，再按 NFKC、小写、去掉空白 / 连字符 / 下划线归一后匹配，唯一命中才算数，否则报 not found 或
    ambiguous 并列出可用类型（`resolveAgentProfileByType`）。
  可读名里带 `Agent` 的函数没有一个是按任务选类型的，`subagent_type` 只出现在参数定义、执行入口与两处结果回读里。
  ⇒ 自定义 agent 装了却不被派发，查两处：清单行里的 `description` 写的是不是触发条件；调用它的 skill / 命令 / 指令文件
  有没有点名类型（写法在 README「文件怎么写」）。上游 `code-review`、`research` 的原文都没点名。
- **调用**：Agent 工具的 `subagent_type` 填 profile 的 `name`，不填就是 `general-purpose`。
- **探针一，有哪些类型**：填一个不存在的名字，宿主回 `Agent type 'X' not found. Available agents: ...` ——
  这行报错就是「当前有哪些类型」的实测，不花 token。
- **探针二，定义有没有被读进来**：用 CreateSession 另开一个会话再探（测完归档）。定义是会话启动时读的，这与 skill
  相反（skill 放进技能根当前会话就认，见四节）；什么时候必须新会话，结论在 README 开头的对照表。
- **探针三，声明有没有生效**：定义文件只是声明，实际生效的是宿主解析后的结果 —— 问 agent 自己比读代码可靠。
  让它不调工具、只自述三行，写法见 README「装完先验收」。
- **读代码时**：用户级目录由 `resolveUserSubagentRoot` 解析，定义由 `loadZCodeAgentProfiles` / `parseAgentProfileFromMarkdown`
  解析；插件自带 agent 的那条链与它调不到的线索，在 README「没有验证过的」。
- **派发历史在哪**：`~/.zcode/cli/agents/sess_<父会话>/agent_<id>/metadata.json`，类型在 **`profileId`**
  （没有 `agentType` / `subagentType` 字段），另有 `description`（主 agent 写的任务短题）、`createdAt`（UTC）、`status`、
  `totalTokens`。按 `profileId` 计数就是「谁被派过、什么时候」的实测。12-03 实测：四个自定义 profile 的记录全是
  装完当天（12-01）的验收探针，没有任务进行中自发派发的；查的时候最后一条停在 12-01 01:00，之后的派发还写不写
  这里没有核实。

## 四、skill、命令、子 agent 怎么选

| | 谁能触发 | 每轮成本 | 适合 |
|---|---|---|---|
| skill | 模型或人 | 占清单预算 | 模型要自己够得到、或别的 skill 要调的「纪律 / 词汇」 |
| 命令 `commands/<名>.md` | 只有人 | 无 | 编排型流程（多步、有副作用、不该被模型擅自启动） |
| 子 agent `.zcode/agents/<名>.md` | 模型经 Agent 工具派发 | 无 | 能 AFK 的角色：独立上下文、钉死的提示词、收窄的工具表 |

- 上游 skill 用 `disable-model-invocation: true` 表达「只能人调」，ZCode 忽略这个字段 —— 照搬会让编排流程变成
  模型可自动触发，还白占预算。对应物是**命令**：正文直接写进命令，要调模型可触发的 skill 就写「调 Skill 工具，名字是 X」。
  实例：`skills/` 下来自 mattpocock/skills 的那批（只搬了模型可调的，取舍见 `upstream-skill-port` 二节 A′）。
  仓库自己的实例：`history-scrub-unpushed` 原是 skill（改写 git 历史的多步流程），2026-12-01 按这条改成了命令
  `.zcode/commands/history-scrub-unpushed.md` —— 项目级命令目录默认被 `.gitignore` 的 `.zcode/*` 吃掉，要放行。
- **纯 skill 不需要插件。** 标准的 skill 目录放进任何技能根，宿主当场就认：2026-12-01 实测把 11 条放进项目级的
  `.agents/skills/`，当前会话的清单立刻多出 11 行，Skill 工具加载 `tdd` 成功、旁支文件路径正确。插件对纯 skill
  只是多一层包装，外加命名空间（`插件名:skill名`）和一套 bump / 镜像时序。注意这与子 agent 相反：agent 定义要新会话才读。
- 依赖只能单向：skill 与子 agent 调不到命令，命令可以调 skill。两个命令共用的参考文档放普通文件，互相指路径。
- 访谈、确认测试缝这类**要用户在环**的流程不适合子 agent；评审、调研、自包含的实现票适合。
- **工具表是硬约束，提示词不是**。「不许再派子 agent」写进提示词会被无视（上游 code-review、research 都出过递归
  扇出）；写进 `tools` 白名单（里头不给 Agent）才是宿主层的防线。工具表的成本与取舍见 `subagents/README.md`「文件怎么写」。
