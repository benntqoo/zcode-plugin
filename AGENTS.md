# AGENTS.md — zcode-plugin

ZCode 本地插件市场仓库：`plugins/` 下每个子目录是一个可安装插件，`skills/` 是手动安装的技能。
文档协议单一规范源 = 用户级 `doc-protocol` 技能（`~/.agents/skills/doc-protocol/SKILL.md`）。
本文件只放**不读就会做错事**的规则；过程与证据在 `.agents/HANDOFF.md`，里程碑在 `.agents/history.md`。

## 改插件代码

- **版本号四处一起动**：插件的 `.zcode-plugin/plugin.json`、根 `marketplace.json` 的 `plugins[].version`、
  根 `README.md` 与 `README.en.md` 的插件表。本地目录市场**不感知文件变化**——不 bump，改动永远到不了安装态。
  （提交 `8ac1151` 曾漏根 README 表；审计脚本只比对前两处，README 靠人。）
- **版本号最后动，验收看 B 面**：bump 之后插件目录下又改了文件，就再 bump 一次。本地市场的流转是
  「工作树 → 市场镜像目录 → 安装缓存」两次保留 mtime 的拷贝，镜像不定时拍工作树现状（含未提交改动）；
  拍到「版本号已是新的、文件还是半成品」的那份之后，GUI 的更新装进去的就是它，版本号相同不再重拷。
  更新后以体检 B 面（安装缓存逐字节）为准，A 面对上不算数；B 面绿了再跑 `node scripts/accept-plugin-update.mjs`
  过一遍行为层（2026-11-30，pg 1.1.12；判法见 HANDOFF 第 38 段与技能 `plugin-update-acceptance`）。
- **改完必须 `git check-ignore -v <路径>` 无输出**。`.gitignore` 里有 `_*.mjs` / `_probe/` 这类宽规则，
  落盘前不查就会写出「文件在、不随仓库走」的东西。
- **hooks 用 `"type": "process"` + args 数组**，不用 `"type": "command"` 拼 shell 引号（Windows 路径会炸）。
- **钩子「没意见」= 空输出 + exit 0**，不要显式发 `allow`——那会冲掉其它钩子的 `deny`。
- **插件自带 I/O 库**（各插件 `hooks/lib/io.*`），不 import 用户级 `~/.zcode/hooks/lib/`。
  三份自包含拷贝必须同语义：改一份就同轮改另两份，并把纯函数导出成可测 helper（`tests/`）。
- **插件数据目录重装会清空**。放里面的状态必须能从零重建，不能当持久存储。
- **同一事实不要写两遍**。路径解析逻辑只在钩子模块里定义，命令（`commands/*.md`）一律调钩子导出的
  函数取路径——写进 markdown 就是第二份真源。（`/memory-loop` 命令曾因写死旧路径而静默失效，`2e32ca5` 后由 CLI 入口修复。）
- **vendored 上游插件零改动**（`impeccable` 的 `skills/` 子树）。只动适配层
  （`hooks.json` / `hooks/` / `commands/` / README）。更新走插件 README 的 re-vendor runbook，更新前先看上游
  是否动了钩子协议或扫描范围（钩子预过滤的否认表不得与上游 `ALLOWED_EXTS` 相交；名单上的类型项目可经
  `detector.extensions` 声明，wrapper 放行前先查它——引擎的实测语义在 `tests/impeccable-declared-ext.test.mjs` 文件头）。
- **`skills/` 里的上游 skill 零改动**（`mattpocock/skills` 与 `Cocoon-AI/architecture-diagram-generator` 两上游）。来源、许可与哈希清单在
  `docs/upstream/<upstream>/`，由 `tests/vendored-skills.test.mjs` 守文件集与哈希；其中「对没搬 skill 的引用清单」
  只守 `mattpocock/skills`（re-vendor 后那条清单红了，先决定搬不搬被引用的 skill，再改测试里的已知清单与来源说明，2026-12-01），
  `architecture-diagram` 只守文件集与哈希。

## 几处必须保持一致的东西

- **死行判定**：钩子 `entrypoints.mjs` 与 doc-protocol 的 `check-doc-budget.py` 对「完成行」必须同语义
  （两侧都判「剥掉行内反引号后整行含 `~~`」）。改一侧必同轮改另一侧——两侧结论相反时，
  开场注入会报「0 死行」而体量闸报违规。
- **`BUDGET_DEFAULTS`**：`entrypoints.mjs` 里的默认值与 python 脚本的 `DEFAULTS` 逐字段相等
  （字节、行数、区间正则，以及派生节 path 的哨兵：JS `null` ↔ python `None`）。同一份预算两处消费；
  `tests/skill-parity.test.mjs` 逐字段比对。**交接文档的路径只在 `documents` 的 handoff 条目写一处**，
  `ledger` / `addenda` / `segmentHeader` 三节的 `path` 默认是哨兵（= 跟随交接文档），别「补全」成字符串——
  合并后的配置分不清默认值和用户显式写的同一个值。2026-11-28 四处同值时批量替换只改了一处，三检静默停摆
  而闸报绿；11-30 之前三节写死路径，仓库只改 `documents[].path` 时三节不跟过去，同样三项「未检」而 exit 0。
  闸摘要里的 `[未检]` 就是路径没对上的信号。
- **技能分发源与安装态逐字节一致**：`skills/doc-protocol/` ↔ `~/.agents/skills/doc-protocol/`。
  改协议或脚本时两侧同轮同步（体检 F 面比对）。只改一侧，下次照 README 重装就把协议退回旧版。
  安全钩子不许用 `cp` 覆盖 `.py`：在另一侧用 Edit 重放同样的修改，再 `diff` 兜底。
- **子智能体的分发源与安装态一致**：`subagents/<名>.md` ↔ `~/.zcode/agents/<名>.md`，体检 F 面比对，
  **模型与推理档位两行除外**（本机设置，分发源不钉模型）。改了分发源要重新复制并开新会话；本机的改动先回流分发源。
  分发源里 `tools` 必须显式写出 —— 设置页的勾选清单里没有 `Skill`，`implementer` 要它只能靠文件
  （`tests/subagents.test.mjs` 守着规格；2026-12-01）。
- **改了钩子行为就同步它的回归套件并跑一遍**：`plugins/project-guardrails/test/entrypoints.test.sh`
  与 `tests/`。默认值变了，套件夹具要跟着搬。「通过」不等于测到了东西——夹具指空时，
  比对类断言会空对空假绿。**新写「按路径 spawn 钩子入口」的测试，入口用 `tests/support/plugin-file.mjs` 的
  `pluginFile(import.meta.url, …)` 取** —— 验收脚本的 C 面靠这个调用形式找到它们、跑在安装态上；
  写成 `new URL(...)` 就漏在安装态之外。
- 以上三处的共同约束是：**python 脚本的真源是技能 `assets/`**，别的仓库若有派生实例，
  本地改动先回流技能再向下重派生（实例 = 技能版 + 头注，去掉头注逐字节相同）。

## 提交前

```bash
node --test tests/*.test.mjs                               # 单元 + 回归
bash plugins/project-guardrails/test/entrypoints.test.sh   # 钩子直调回归
node scripts/healthcheck.mjs                               # A 版本 / B 缓存 / C 审计 / D 体量闸 / M 记忆审计（含 --ci）
                                                           # E 遥测 / F 技能安装态 / G 回归 / H 文档链接
```

`healthcheck` 的 A、B 两面（版本与安装缓存）在版本 bump 后、GUI 更新前**预期是红的**——那是正确信号，
不要为了让它变绿去改缓存。CI 用 `--ci`（跳过依赖本机安装态的面）。

## 文档面

- agent 文档面集中在 `.agents/`：`HANDOFF.md`（活账本 + 日期段日志）、`history.md`（里程碑）、
  `archive/`（冷层）、`memory/`（`MEMORY.md` 蒸馏后的记忆，入 git；`inbox/` 事实候选不入公开仓）。
  位置声明在根 `doc-budget.json`。
- **收尾时写事实候选**：本轮得到可复用口径、非显然的坑（含根因）、外部系统与环境事实或用户偏好，
  且没写进 AGENTS.md / docs / HANDOFF → `/memory-add`。进度、数字、一次性过程不记（那是 HANDOFF 的）；
  做事方法进 skill。收件箱攒了就跑 `/memory-loop` 蒸馏。
- **HANDOFF 只放两类内容**：顶部待办账本（未完成项）、按日期追加的日志段。
  规则迁这里、里程碑迁 `history.md`、过程叙事进 `archive/`——不要在 HANDOFF 里新开主题式章节
  或第二份待办清单（「四、待办」那样的平行账本曾积累 5 条死行）。
- 记忆目录**不要写死路径**，用 `node plugins/memory-loop/hooks/lib/project.mjs status` 取。
- **挪动或改名任何文档后跑链接检查**：`node scripts/check-md-links.mjs .`（别的仓库用绝对路径调本脚本）。
  Markdown 相对链接按**文件所在目录**解析，只搜路径「记号」查不到断链。
  批量替换路径时先干跑并逐处验证目标存在，再落盘。
- 时点文档（`docs/reviews/`、`docs/plans/`、`docs/architecture/`）发布后不改写，里面的旧路径是有意保留的。
