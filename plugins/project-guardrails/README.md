# project-guardrails

给**单个项目**声明约定、工具规则与会话开场索引，由**用户级**插件负责注入与执行。

## 它补的是哪个缺口

ZCode 对工作区级资源的处理是不一致的（源码确认）：

| 资源 | 工作区级的待遇 |
|---|---|
| MCP servers | 自动信任、自动连接 |
| **Hooks** | **默认处于「待信任」** —— 需显式信任才执行（`trustState: pending_trust`），`trusted_persistent` 可持久；一旦 `bundleDigest` / `hookDeclarationDigest` 变化即 `stale_digest` 失效。**插件与用户级配置的钩子则直接派发、不过这道闸** |
| Skills / commands | 会加载，但被用户级同名**遮蔽** |
| `AGENTS.md` | 会加载，且后可覆盖 |

⇒ 后果：**项目想自带行为约束，门槛很高** —— 每个仓库都得先解决「信任」，换个工作区、
改一次钩子声明就重来一遍。而 `AGENTS.md` 只能写静态文字，管不住工具调用，也**不会**在开场
把项目的待办与体量状态推进上下文。

本插件是**用户级**的（钩子直接派发，不需要逐仓库信任），代替工作区钩子去读项目里的声明文件 ——
于是「项目说了算」重新成立。它在任何项目里都能生效，但只在**该项目的声明存在时**才介入。

而「声明」**可以不写**：`entrypoints`（开场索引）走**约定优于配置** —— 仓库里有账本载体文件时
自动生效，零配置。详见下方「零配置开箱即用」。

## 三个钩子、三件事

| 钩子 | 事件 | 做什么 |
|---|---|---|
| `session-rules.mjs` | `SessionStart` | 注入 `context[]`（项目约定，纯文本） |
| `session-entrypoints.mjs` | `SessionStart` | 注入 `entrypoints[]`：**待办账本索引 + 体量状态**（见下） |
| `pretooluse-guard.mjs` | `PreToolUse` | 按 `rules[]` 做 `deny` / `ask` |

两个 `SessionStart` 条目**刻意分开**：独立失败域，一个挂了不影响另一个。
`additionalContext` 是 **push 累积**的（源码 `case Tl.SessionStart: …push`），互不覆盖。

三个入口脚本都有**顶层兜底**：库函数意外抛错（如规则文件读到一半被换掉）也退化为放行 ——
空输出 + exit 0，不会以 exit 1 结束而丢掉当次输出（`tests/hook-fail-open.test.mjs` 守着）。
兜底这一笔在遥测里记成 `fail_open` 并带错误摘要（见下「遥测」），体检的 E 面会单独列出。

## 与全局 `guard-bash.js` 的关系

**并存、不替代。** 分工：

| | 用户级 `~/.zcode/hooks/guard-bash.js` | 本插件 |
|---|---|---|
| 范围 | 全局兜底，对所有项目一样 | 项目级增量，只在该项目生效 |
| 内容 | 灾难性命令黑名单（`rm -rf /`、fork bomb…） | 该项目的约定（用哪个包管理器、别写 `.env`…） |
| 载体 | 硬编码在脚本里 | `<repo>/.agents/guardrails.json`（或 `.zcode/`），可随仓库进 git |

两者都挂在 `PreToolUse` 上。多方决策按 **`deny` > `ask` > 其它** 归并，
`additionalContext` 是累积的 —— 所以叠加不会互相干扰。

## 安装

在市场里 Install `project-guardrails` → **开新会话，或回到原会话再发一条消息**（hook 配置在会话启动或恢复时加载，
运行中的回合不热加载；更新后同样，2026-11-30 实测）。

开箱即用的那部分（开场索引）**不用做任何事**。只有当你要加 `context` / `rules`，
或要改 / 关掉 `entrypoints` 时，才需要配置文件 —— 跑 `/guardrails init` 生成，或照下面手写。

## 零配置开箱即用

**装了插件 + 项目根里有账本载体文件（默认 `.agents/HANDOFF.md`）= 开场自动注入账本索引与体量摘要。**
不需要任何配置文件。项目根 = 从 cwd 向上最近的含 `.git` / `.zcode` / `.agents` 的目录。
载体的位置**跟随交接文档**：以 `<repo>/doc-budget.json` 里 `documents` 中 `id: handoff` 的 `path` 为准
（没写就是默认的 `.agents/HANDOFF.md`）；`ledger.path` 显式写了字符串才另指文件（v1.1.10 起，
与体量闸的账本 / 补记 / 段头三节是同一个约定）。所以交接文档挪了位置，只改 `documents[].path` 这一处就够 ——
此前三节的默认路径各写死一份，只改 `documents` 时它们不跟过去：闸三项「未检」而报绿，这里的注入也不生效。
`documents` 里的条目**按 `id` 与默认合并**（v1.1.12 起）：只写 `{"id": "handoff", "path": "docs/HANDOFF.md"}`，
`maxLines` / `maxBytes` 自动从默认补回。此前是整列表替换，只写 `id` / `path` 会把阈值一起丢掉 —— 体量块里不再标超限，
体量闸那边连「缺席 = 红」也跟着关掉。没写的 `id` 不检查。

凭什么能零配置：`entrypoints` 的要素里，除了「阈值」本来就是**约定**而不是偏好 ——

| 要素 | 为什么能约定 |
|---|---|
| 载体文件名 | doc-protocol 的约定就是 `.agents/HANDOFF.md`（2026-11-28 起；此前是根目录 `handoff.md`）；挪了位置就改 `doc-budget.json` 的 `documents[].path` |
| 区间起止 | 约定就是「首个二级标题 → 首个日期标题」 |
| 状态符号 | 约定就是 `🔴 🟡 ⏳` |
| 阈值 | 已在 `<repo>/doc-budget.json`，无则内置 `DEFAULTS` |

这些常量原本**就已经写在 `BUDGET_DEFAULTS` 里了**，只是过去没有出口：
`loadEntrypoints` 在配置缺失时直接返回 `null`，于是要求人把同样的内容再抄一遍成 `entrypoints[]`
才肯生效 —— 那不算「配置」，算重复劳动。

三级裁定：

| 情况 | 行为 |
|---|---|
| 没写 `entrypoints`（或整个配置文件不存在） | **用内置约定集** |
| 写了 `entrypoints: [...]` | 完全听配置的（显式优先） |
| 写了 `entrypoints: []` | **明确关掉** —— 「没写」≠「写空」，否则就没有关掉它的办法 |

内置约定集是**全有或全无**的：以「账本载体存在」为唯一约定标志，载体不在 → 整个默认集不生效。
否则任何有 `AGENTS.md` 的仓库都会每会话多出一行体量摘要 —— 那是噪声，不是信号。
自限性还有第二层：解析不出任何带状态符号的行时同样不输出。

注入块会**声明自己的来源**并给出出口，免得用户看到凭空出现的块不知道从哪来、怎么关：

```
…本块是索引，不是真值；年份为推断，以正文为准。（内置约定；可用 guardrails.json 的 entrypoints[] 覆盖或关掉。）
```

**为什么 `context[]` / `rules[]` 不跟着零配置**：它们的前提**不可推断**，不是格式问题。
`context[]` 是**人的项目约定**（而且 `AGENTS.md` 已被 ZCode 自己确定性注入，再经它注一遍是重复）；
`rules[]` 是**人的 deny/ask 意图**。猜不得，所以保持显式。真正「格式即约定」的只有 `entrypoints`。

## 配置文件：两个落点，前者优先

```
<repo>/.agents/guardrails.json     ← 首选（跨 agent 共享目录；实测未被常见 .gitignore 吃掉）
<repo>/.zcode/guardrails.json      ← 回退
```

插件按序读**第一个存在且可解析**的那个（`.agents/` 坏了会继续试 `.zcode/`）。
两个都没有 → `context` / `rules` 不生效，但 `entrypoints` 仍按**内置约定集**工作（见上）。

> **为什么不只用 `.zcode/`**：很多仓库的 `.gitignore` 里有 `.zcode/*`（如 `stock-agent`），
> 配置**入不了库** ⇒ 换台机器就丢，与「跨会话接续」直接冲突。
> 落盘后务必自检：`git check-ignore -v .agents/guardrails.json` —— **必须无输出**。

### `context[]` 与 `rules[]`

```json
{
  "version": 1,
  "context": [
    "本项目用 pnpm，不要用 npm",
    "提交信息用中文，不加 Co-Authored-By"
  ],
  "rules": [
    {
      "tool": "Bash",
      "pattern": "\\bnpm\\s+(install|i|add)\\b",
      "action": "deny",
      "reason": "本项目用 pnpm，npm install 会写出 package-lock.json"
    },
    {
      "tool": "Write",
      "pattern": "\\.env$",
      "action": "ask",
      "reason": "确认：这是要写 .env 吗？"
    }
  ]
}
```

| 字段 | 说明 |
|---|---|
| `context[]` | 纯文本约定，`SessionStart` 注入。**没有任何工具限制** |
| `rules[].tool` | 工具名，大小写不敏感。`*` 或省略 = 所有工具；也支持 `Bash\|Write` |
| `rules[].pattern` | 正则。默认忽略大小写，`"ignoreCase": false` 可关闭 |
| `rules[].action` | `deny`（拦截）或 `ask`（请求确认）。**其它值一律忽略** |
| `rules[].reason` | 拦截时展示的理由 |

**匹配的文本**：从 `tool_input` 里取已知字段——`Bash` 的 `command`，写文件类工具的 `file_path` 与内容字段等——
**每个字段单独匹配，任一字段命中即命中**（v1.1.14 起；此前各字段用换行拼成一整段，`^` / `$` 只锚在整段的开头结尾，
上面那条 `\.env$` 对带内容的写入永不命中）。所以锚点落在每个字段自己的开头结尾；横跨两个字段的模式不会命中。
一个字段都取不到时退化为整个 `tool_input` 的 JSON。单次匹配的文本总量上限 20000 字符。
守着它的是 `tests/guard-per-field.test.mjs`。

### `entrypoints[]` —— 会话开场索引

补的是**另一个**缺口：技能（skills）是**按需调用的工具**，开场不会自动加载。
于是新会话只丢一句「继续」时，模型根本看不到项目的待办账本。`SessionStart` 注入是**确定性**的。

**这一段不是必需的** —— 不写就按「零配置开箱即用」的内置约定集走。写它是为了：
改 `file` / `from` / `to`、加更多块、收窄 `statuses`，或者用 `[]` 把它关掉。

```json
{
  "version": 1,
  "entrypoints": [
    {
      "id": "handoff-ledger",
      "label": "待办账本",
      "kind": "markdown-table",
      "file": ".agents/HANDOFF.md",
      "from": "## 剩余未完成与遗留事项",
      "statuses": ["🔴", "🟡", "⏳"],
      "maxRows": 20,
      "maxChars": 1800
    },
    { "id": "budget", "label": "体量状态", "kind": "budget", "config": "doc-budget.json" }
  ]
}
```

| 字段 | 必填 | 默认 | 说明 |
|---|---|---|---|
| `id` | — | — | **必填**，诊断用 |
| `label` | 否 | `id` | 注入块的标题 |
| `kind` | 否 | `markdown-table` | `markdown-table` 或 `budget` |
| `file` | table 必填 | — | 相对**仓库根**。**绝对路径与含 `..` 一律拒绝** |
| `from` / `to` | 否 | — / 下一个**同级或更高级**标题 | 正则优先、编译失败回退字面量前缀。「同级」的层级取自命中的标题行，`from` 写成正则也一样 |
| `statuses` | 否 | `["🔴","🟡","⏳"]` | 只保留这些状态的行 |
| `maxRows` / `maxChars` | 否 | `20` / `1800`（硬上限 4000） | 见下 |
| `config`（budget） | 否 | `doc-budget.json` | 阈值来源，见下 |

`⏳` 行带日期时会标过期天数（如 `⏳过期 29 天`）：日期写在前两格，`YYYY-MM-DD`（年份明确）与 `MM-DD`
（补本年度）两种写法都认；未到期或不带日期的只标 `⏳`。

**四条硬规则**（都是踩出来的）：

1. **只读。** 绝不写回交接文档或任何文件。注入块是**索引不是副本** ——
   每条带 `（file:起-止 行）` 与标题摘要，正文永远靠 `Read` 回填。
   这是「每类事实只有一个权威载体」的延伸：本块是**指针**，不是第二份真值。
2. **完成行不出现。** 判定与 `check-doc-budget.py` 同语义：先剥掉行内反引号 span（里面的 `~~` 是字面
   引用），再对**整行**找 `~~` —— 单个也算，落在哪一格都算（「未完成投影」不变量；v1.1.3 对齐，
   此前是「成对 `~~` + 只查前两格」，与 Python 闸三处不一致）。
   注意**有状态符号但被 `statuses` 过滤**的行（如 `✅`）是静默丢弃、**不计入**「无状态」，
   只有**一个状态符号都没有**的行才计数。
3. **`from` 的终止是「同级或更高级标题」**，不是「任意标题」。真实账本的表格常挂在
   `### 子分组` 之下（`## 剩余未完成…` → `### 规划内剩余…` → 表格）；按任意标题截断会让
   **表格整个读不到**。
4. **标题取自前两格里「剥掉状态符号后更长」的那一格。** 真实仓库两种列序并存：
   `| 🔴 **事项** | 待开工 | 说明 |`（状态与事项同格）与 `| 🔴 待办 | 事项 | 来源段 |`；
   取更长者对两者都成立。

**`kind: "budget"`** —— 把「账本 N KB / 交接 N 行 / 已越线」推到模型面前，让回弹**在越线前可见**：

```
[entrypoints] 体量：HANDOFF 387 行/48 KB · AGENTS 6 KB · 活账本 2 KB
```

越线的项在括号里标出来（`超` 或 `超 6×`），账本区有死行时也附在括号里
（如 `活账本 90 KB(超 6×, 26 死行)`）。文档名取自 `doc-budget.json` 里的文件名。

阈值来自 `<repo>/doc-budget.json` —— 与
[`skills/doc-protocol/assets/check-doc-budget.py`](../../skills/doc-protocol/assets/check-doc-budget.py)
的 `--config` **是同一个文件**（单一真源）。没有该文件时退回内置 `DEFAULTS`，
其值须与脚本的 `DEFAULTS` 相等，由测试断言守住（见下）。

> 为什么阈值必须单一真源：同一个量被两处计算（收尾时的 Python 闸 / 开场时的 Node 注入），
> 各自硬编码一份常量必然漂移。这与「把 SKILL.md 复制进插件 = 两份必漂移」是同一个道理。

**长度上限**：单条 ≤ `maxChars`（默认 1800，硬上限 4000）；多 entry **总** ≤ 6000。
SessionStart 每会话吃一次 token，必须有天花板。超长标题截到 80 字并加 `…`。

**任何字段非法都不抛错**：结构非法（缺 `id`、`kind` 未知、`file` 缺失/绝对/含 `..`）→
**丢弃该条**；可选字段非法（`maxRows` 非数）→ **回退默认值**。

### `memory.dir`（给 memory-loop 读的）

同一个文件里的 `memory.dir` 本插件**不读**，是 [memory-loop](../memory-loop/README.md) 用来改记忆目录的
（默认 `.agents/memory`；只收仓库内相对路径，非法值回退默认）。放在这里是因为它同样是「随仓库走的项目声明」。

## 命令

| 命令 | 作用 |
|---|---|
| `/guardrails init` | 从 `AGENTS.md` / 近期提交里拟出约定，写入 `context`（`rules` 留空） |
| `/guardrails check` | 只校验不改：JSON 能否解析、每条 `pattern` 能否编译、`action` 是否合法 |
| `/guardrails <一段描述>` | 把它翻译成规则，**说明可能误伤什么并得到确认后**才写入 |

## 怎么验证它在工作

```bash
# 1. 会话顶部是否出现 [guardrails] 或 [entrypoints] 前缀
# 2. 在项目里试一条会被拦的命令，例如被规则禁止的包管理器
```

直调回归（不需要装插件、不需要开新会话；在仓库根跑）：

```bash
bash plugins/project-guardrails/test/entrypoints.test.sh        # node / python 取 PATH 上的
NODE=/path/to/node PY=/path/to/python bash plugins/project-guardrails/test/entrypoints.test.sh   # 或显式指定
```

A 组直调各钩子入口（含 **A14 阈值合流**：hook 与 Python 脚本对同一仓库输出的共同子集必须相等），
B 组是反向变异（把实现改坏，断言必须变红）。这套测试也接进了 CI 与 `scripts/healthcheck.mjs` 的回归面。

## 遥测

每次钩子输出或放行，都往 `~/.zcode/hooks/plugin-telemetry.jsonl` 追加一行（时间、插件名、事件、结果、耗时；
512KB / 2000 行自动轮转，本机文件、无任何上报，`PLUGIN_TELEMETRY=off` 关闭）。
单人插件没有外部报障渠道，这是唯一能看出「钩子还在不在跑」的传感器；
仓库根的 `node scripts/healthcheck.mjs` 会汇总它。

结果一栏除了 `pass` / `context` / `deny` / `ask` / `block`，还有 **`fail_open`**（2026-11-30 起）：入口的顶层兜底
放行了 —— 钩子内部出了意外错误，当次的输出或判定已经丢了。这种行多一个 `error` 字段（错误摘要：名字、消息、
`文件名:行:列`，不带目录路径）。包了兜底之后进程不再 exit 1，ZCode 日志里查不到它，这一行是唯一的痕迹；
体检的 E 面看到会单独打一行 ⚠️。三个自研插件的入口都走同一个出口。

## 设计决策（为什么这么做）

- **fail-open，不是 fail-closed。** 规则文件坏了 / 读不到 → 一律放行。
  这是**用户自己写的项目配置，不是安全边界**；为了它把整个会话卡死是荒谬的。
- **坏正则被逐条忽略，不影响同文件里其它规则。** 一条写错不该让整份配置失效。
- **默认忽略大小写。** 路径与命令的大小写不该决定规则是否命中。
- **`PreToolUse` 的 `matcher` 故意省略**（= 匹配所有工具），因为规则可以针对任意工具。
  代价是每次工具调用都会启动一次进程 —— 所以脚本的第一件事就是
  「没有规则文件就立刻退出」，把开销压到 node 启动本身（实测中位数约 100 ms，2026-11-30；分布与复核命令见仓库
  [`CONTRIBUTING.md`](../../CONTRIBUTING.md)「async: true 的真实语义」一节）。
  嫌慢可以在 `hooks.json` 里把 matcher 收窄成 `"Bash|Write|Edit"`。
- **`deny` 不是默认推荐。** 大多数情况 `ask` 更合适 —— 把判断权留给当下的人，
  而不是写死在配置里。一条误伤正常流程的 `deny` 会让人直接关掉整个插件。
- **`cwd` 落在 home 时一律跳过。** 否则规则会意外地对所有会话生效。
- **配置的门槛按「信息能否推断」分，不按「功能大小」分。** `entrypoints` 的载体名 / 区间 /
  状态符号都是 doc-protocol 的约定 ⇒ 零配置；`context` / `rules` 是人的意图 ⇒ 显式。
  过去三者挤在一个文件里、又共用「文件必须存在」这一道闸，于是 `entrypoints` 白白要求人抄一遍。
- **`entrypoints` 不做 `source` 分流。** `SessionStart` 的 `source`（`startup`/`resume`/…）
  原样可读（payload 是 `{...e, …别名}` 全量 spread），但**任何一次会话开始都该注入**
  —— compact 之后更需要。按 source 过滤只会漏。

## 已知限制（未验证项，别当结论）

- **真实会话里只验证了一部分。** 开场索引（`SessionStart` → `[entrypoints]` 块）已在真实会话里
  持续出现，`startup` 与 `compact` 两种 source 都见过（2026-11-29 记）；`PreToolUse` 钩子进程确实在
  每次工具调用前被拉起（遥测有条目）。`rules[]` 命中时的 `deny` 已在真实会话里验证过（2026-11-30：临时规则
  + 哨兵命令，工具结果是 `[guardrails] <理由>`、命令没有执行）。`context[]` 注入 2026-12-01 验证过
  （只带 `context` 的配置文件 + 新会话，开场出现 `[guardrails] 本项目约定（…）:` 块）。**没在真实会话里验证的只剩
  `ask`** —— 它会弹权限确认，只有直调测试覆盖。
- **`clear` 是否触发 `SessionStart` 未单独实测。** 官方 guide 列出四种 source
  （`startup` / `resume` / `clear` / `compact`），实测见过 `startup` 与 `compact`；`resume` 见过的是「更新后回到原会话
  再发一条消息，hook 配置重新加载」（2026-11-30）。`hooks.json` 的 matcher 写全四种（多写不报错）。
- **这不是安全边界，是防手滑。** 删掉规则文件、或换个工具绕过正则，都能规避。
  密钥、权限之类的事不要指望它。
- **正则能力没有沙箱。** 复杂的用户正则可能很慢（ReDoS）；目前只做了
  「匹配文本总量截断到 20000 字符」这一层防护。
- **`PreToolUse` 上的进程启动开销是真实成本。** 一轮里几十次工具调用会累积成秒级延迟。
  这是省略 matcher 换来的通用性，用不用取决于你更在意哪一边。
- **账本解析器与 `check-doc-budget.py` 是两份实现。** 共同子集由 A14 断言守住，
  但边界行为（如 `~~` 出现在第 3 格之后）两侧未必一致。
- **`ledger.to` 为空 = 止于下一个同级或更高级标题**（2026-11-30 用户拍板，两侧同语义；此前 Python 读到
  文件末尾，是一条已知分叉）。层级取自 `from` 自身，所以 `### 子分组` 之下的表格行仍算账本；
  `tests/entrypoints.test.mjs` 与 bash 套件的 A21 守着两侧一致。默认值恒带 `to`（第一个日期段标题），
  不写它走的就是默认。
- **显式 `ledger.from` 一行都没命中 = 账本区为空**（v1.1.12 起；此前从文件头算，等于把全文当账本）。体量块不再列出
  「活账本」这一项。`to` 也一行都不命中视为明确声明；只有 `from` 不命中时体量闸另记一条 warning
  （`ledger.from_not_found`），因为那多半是写错了。`from` 缺省不受影响；表格块的「没命中 → 从文件头读」也不受影响。
  bash 套件的 A24 守着。
- **内置约定集是开着的**（v1.1.1 起）。因此**任何有账本载体（默认 `.agents/HANDOFF.md`，位置跟随
  `doc-budget.json` 里交接文档的路径）的仓库**都会在开场收到一段账本索引 —— 哪怕那份文档跟 doc-protocol 无关。自限性靠两层：载体不存在就不进、
  解析不出带状态符号的行就不输出。若某个仓库不想要，写 `"entrypoints": []` 明确关掉。
- **`from` 缺省的语义在 v1.1.1 修正过**：表格块过去是「从文件第 0 行起」，账本块是「从首个二级
  标题起」。现在两处一致（首个二级标题）。v1.1.0 从未安装，无迁移影响。
