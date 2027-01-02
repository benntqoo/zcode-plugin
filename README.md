> [!WARNING]
> **本仓库已迁移并停止维护，后续开发已统一整合至 [`siltloop`](https://github.com/benntqoo/siltloop)。**
>
> - **新 GitHub 仓库**：https://github.com/benntqoo/siltloop
> - **npm 包**：https://www.npmjs.com/package/siltloop （`npm install -g siltloop` 或 `npx siltloop list`）
> - **旧版迁移指引**：请参考 [Migrating from Legacy `zcode-plugin`](https://github.com/benntqoo/siltloop#migrating-from-legacy-zcode-plugin)

<p align="center">
  <img src="docs/images/banner.png" alt="zcode-plugin — Open plugin marketplace &amp; skill library for ZCode" width="100%" />
</p>

<h1 align="center">zcode-plugin</h1>

<p align="center">
  <strong>ZCode 的开源插件市场与技能库</strong> —— 补上 ZCode 缺失的三条机制（记忆闭环、项目护栏、经验沉淀），并引入上游的设计能力与工程纪律 skill。
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-f59e0b.svg" alt="License: MIT" /></a>
  <img src="https://img.shields.io/badge/platform-ZCode-2563eb" alt="Platform: ZCode" />
  <img src="https://img.shields.io/badge/marketplace-local%20directory-7c3aed" alt="Marketplace: local directory" />
  <img src="https://img.shields.io/badge/hooks-node%20process-d97706" alt="Hooks: node process" />
</p>

<p align="center">
  <a href="README.en.md">English</a> · <strong>简体中文</strong>
</p>

仓库根本身就是一个 **ZCode 本地插件市场**：把本目录添加为市场源，即可安装下列全部插件。

---

## 亮点

- **开箱即用的本地插件市场**：仓库根即市场源，四款插件分别补齐记忆闭环、项目护栏、经验沉淀与设计能力。
- **绕开工作区 hooks 信任闸**：`project-guardrails` 以用户级插件代读项目声明，零配置自动注入待办账本索引，按需启用工具规则。
- **可审计的记忆与经验沉淀**：`memory-loop` 摒弃低信噪比自动抓取，改为收尾写事实候选 + 按需蒸馏进 `MEMORY.md`；`skill-forge` 将多步任务经验沉淀成项目级 skill 或命令。
- **内置上游设计能力与工程纪律**：vendor `pbakaus/impeccable`（24 个设计动词 + 62 条确定性检测规则）与 `mattpocock/skills`、`Cocoon-AI/architecture-diagram-generator` 两上游技能（见 `docs/upstream/`），并附 4 个可直接复制使用的子智能体。
- **双传感器自检与轻量遥测**：提供 9 面体检脚本、单元测试、钩子回归与 GitHub Actions 定时检查；钩子仅在本地记录轻量遥测，无任何外传上报。

---

## 快速安装

1. ZCode → **Settings → Plugins** → **Create → Add marketplace** → 选本仓库目录（克隆到本地即可）
2. 市场里对目标插件点 **Install**（默认启用）
3. **回到会话再发一条消息，或开新会话** —— hook 配置在会话启动或恢复时加载，运行中的回合不热加载；更新后回到原会话再发一条消息也会重新加载（2026-11-30 实测）
4. **仅 `skill-forge` 有必做的一步**：把三条铁律追加到 `~/.zcode/AGENTS.md`（可复制全文见 [`plugins/skill-forge/README.md`](plugins/skill-forge/README.md)「安装」第 4 步）。其余三个插件开箱即用——约定注入、工具规则、设计扫描全部由钩子自带，**不要**再往 `AGENTS.md` 抄一遍（重复写会形成第二个真值源，漂移比缺失更糟）。唯一的可选项是 `memory-loop`：想让 agent 收尾时更稳定地写事实，可在仓库 `AGENTS.md` 加一行「收尾时用 `/memory-add` 写事实候选」——钩子每个会话也会提示一次，不加照样能用

要求：ZCode 桌面版；钩子进程依赖 PATH 上能解析到 `node`——所有钩子脚本都是 `.mjs`（显式的 ESM，不依赖 Node 的模块语法探测；2026-11-30 之前 `skill-forge` 的两个钩子是 `.js` 文件却用 ESM 语法，要 Node ≥ 22.7 才能跑）。开发与 CI 用的是 Node 22，更低的版本没有专门验证过；`impeccable` 的设计钩子在 Windows 先试 `sh`、起不来再退 `cmd.exe`——钩子进程继承的是桌面应用的 PATH，不是 Bash 工具的 Git Bash PATH，本机 `sh` 不在其中、实际跑的是回退（`cmd /c impeccable.cmd`）。

---

## 插件表

| 插件 | 版本 | 类型 | 一句话 |
|---|---|---|---|
| [`skill-forge`](plugins/skill-forge/README.md) | 1.2.3 | 机制 · 经验沉淀 | 多步任务后自动把可复用做法沉淀成 skill，并在使用中顺手修正已有 skill |
| [`memory-loop`](plugins/memory-loop/README.md) | 1.2.0 | 机制 · 记忆闭环 | 跨 IDE 可便携记忆真值层（随 git）：收尾写候选 → 门槛预警＋两阶段蒸馏进 `MEMORY.md`/`topics/` → 开场相关性注入，附零依赖检索与单档 HTML 检视器 |
| [`project-guardrails`](plugins/project-guardrails/README.md) | 1.1.15 | 机制 · 项目护栏 | 项目级约定与工具规则 + 会话开场自动注入待办账本索引（零配置） |
| [`impeccable`](plugins/impeccable/README.md) | 4.12.5 | 能力 · 设计 | 上游 [pbakaus/impeccable](https://github.com/pbakaus/impeccable) 的 ZCode 适配版：设计词汇表 + AI-slop 检测器 |

---

## 各插件说明

### skill-forge —— 经验自动沉淀

任务收尾时，agent 若走了 5 步以上、踩过非显然的坑、或定下了会重复用到的约定，会自动把经验写成项目级 skill（落在 `<repo>/.zcode/skills/`，随 git 走、可 review）。只会在人明确下令时才跑的多步流程则写成命令（`.zcode/commands/`），不占 skill 清单预算。

- **命令**：`/skill-forge`（手动触发沉淀：skill 或命令）· `/skill-audit`（量 skill 清单用量，查同名遮蔽与规格）
- **钩子**：`Stop`（沉淀提醒）+ `SessionStart`（compact/clear 后重注入规则）
- **用法**：钩子装完即生效；三条铁律需追加到 `~/.zcode/AGENTS.md` 才常驻（主渠道——钩子只在 compact/clear 后补刀），可复制全文见其 README「安装」第 4 步

### memory-loop —— 记忆闭环

跨 Agent / 跨 IDE / 迁移环境的**可便携记忆真值层**（纯文本随 git，与 IDE 自带的本机私有记忆**分层互补**而非互斥）：agent 在收尾时把事实写进 `<repo>/.agents/memory/inbox/`（一条一个文件，同文自动去重，支持 `--supersedes` / `--confidence`），达门槛时开场预警，经 `/memory-loop --dry-run` 两阶段确认后原子蒸馏进 `MEMORY.md`（大项目可下沉专题全文到 `topics/`，淘汰走 `archive/` 软删留审计），新会话开场按相关性排序注入。**不做自动抓取** —— 截「回复前 400 字」当候选的做法已废弃（实测三个仓库 511 条候选九成以上是被截断的汇报开头，头一批 274 条只蒸出 3 条事实）。

- **命令**：`/memory-add`（写候选，支持 `--supersedes`/`--confidence`）· `/memory-loop [--dry-run | status | audit | search <词> | view]`（两阶段蒸馏、截断/断径审计、零依赖跨层检索、生成零 CDN 单档 HTML 检视器 `.viewer.html`）
- **钩子**：`SessionStart`（注入 `MEMORY.md` 相关性排序切片 + `topics/` 提示 + 达门槛预警摘要 ≤800 字符 + 收尾写事实提醒）
- **目录**：默认 `<repo>/.agents/memory/`（含 `MEMORY.md`、`topics/`、`archive/`、`inbox/`、`.viewer.html`），可用 `.agents/guardrails.json` 的 `memory.dir` 改（仅收仓库内相对路径）
- **入库**：`MEMORY.md`、`topics/`、`archive/` 随仓库提交；收件箱 `inbox/` 私人仓可入库，**公开仓应忽略**；衍生视图 `.viewer.html` 与 `.MEMORY.md.bak` 一律忽略

### project-guardrails —— 项目护栏

工作区级 hooks 默认「待信任」，项目自带约束门槛高。本插件以**用户级**插件代读项目声明，绕开信任闸：

- **零配置**：项目根（从 cwd 向上最近的含 `.git` / `.zcode` / `.agents` 的目录）里有账本载体——默认 `.agents/HANDOFF.md`，位置跟随 `doc-budget.json` 里交接文档（`documents` 的 handoff 条目）——SessionStart 就自动注入账本索引 + 体量状态
- **按需配置**：`<repo>/.agents/guardrails.json`（回退 `.zcode/`）声明 `context[]`（开场注入的约定）、`rules[]`（PreToolUse 工具规则，`action` 取 `deny`/`ask`）、`entrypoints[]`（改写或关掉开场索引；写 `[]` 即关）

```jsonc
// <repo>/.agents/guardrails.json 示例
{
  "context": ["本仓库用 pnpm，禁止 npm install"],
  "rules": [{ "tool": "Bash", "pattern": "git push --force", "action": "deny", "reason": "禁强推" }]
}
```

> 规则的字段名是 `action`。写成别的键（例如 `decision`）不会报错，那条规则会被静默忽略。

- **命令**：`/guardrails init`（从现有约定拟出 `context`）· `/guardrails check`（只校验不改）· `/guardrails <一段描述>`（翻译成规则，确认后写入）
- **钩子**：`SessionStart` ×2（规则注入 + 账本索引，独立失败域）+ `PreToolUse`（工具规则）

### impeccable —— 设计能力（vendor 适配）

上游 24 个设计动词（`polish` / `critique` / `audit` / `bolder`…）+ 62 条确定性 AI-slop 检测器（Rust 引擎，无需 LLM）+ 自动设计钩子。上游文件零改动，适配层为 wrapper / 命令路由 / 钩子桥。

- **命令**：`/impeccable <verb> [target]`
- **钩子**：`PostToolUse`（Edit/Write 后自动扫描被改的 UI 文件；文档、数据等引擎默认不扫的类型不唤醒引擎——项目在 `detector.extensions` 里声明过的除外）
- **用法**：

```bash
# 会话内：说「把这个页面 polish 一下」或
/impeccable polish src/app.html

# 纯检测（CI 可用，--json / --github 出结构化结果）
npx impeccable detect src/
```

> 引擎二进制首跑自动下载（校验 checksum）；上游出新版按插件 README 的 re-vendor runbook 跟进。
>
> 应用型 UI（SaaS 后台 / 移动端）的 design-system 选型不在本插件范围内，需要时**显式调用**外部选型类技能（如 `ui-ux-pro-max`）；它没有必要自动触发，保留手动入口即可。

### 技能（手动安装，共 14 条：自研 2 条 + 上游 12 条）

| 技能 | 作用 |
|---|---|
| [`doc-protocol`](skills/doc-protocol/SKILL.md) | 文档职责路由与进度真值协议：每类事实只有一个权威载体、唯一待办账本、热/温/冷分层与体量预算、会话开场/收尾清单。自包含（通用原则 + 落地层 + stock-agent 实例 + 体量闸脚本） |
| [`jtstudio-code-review`](skills/jtstudio-code-review/SKILL.md) | 独立交叉代码审查主审技能：以证据驱动核对 diff、实作者声明、测试重跑与产物量测，输出阻挡／应修／建议／观察与并入裁决（仅审查不改代码、不提交） |

```bash
cp -r skills/doc-protocol ~/.agents/skills/doc-protocol                 # 或 ln -s 软链
cp -r skills/jtstudio-code-review ~/.agents/skills/jtstudio-code-review
```

另收录两组上游 vendor skill（均 MIT、原样搬入、零改动）：

- **[mattpocock/skills](https://github.com/mattpocock/skills)（11 条工程纪律 skill）**：`grilling`（盘问方案）、`tdd`（测试驱动）、`diagnosing-bugs`（先建能变红的反馈回路再立假设）、`codebase-design`（深模块词汇）、`domain-modeling`（`GLOSSARY.md` 与 ADR）、`code-review`（Standards 与 Spec 两轴评审）、`research`（只认一手来源的调研）、`prototype`（一次性原型）、`pr`（PR 正文的形状）、`wizard`（人工步骤向导）、`writing-for-agents`（写给 agent 看的文档）。装法相同，挑要用的：`cp -r skills/tdd ~/.agents/skills/tdd`（其中 `code-review`、`pr` 与 `jtstudio-code-review` 二选一，JTStudio 流程不装那两条）。逐条说明、风险与取舍见 [docs/upstream/mattpocock-skills/README.md](docs/upstream/mattpocock-skills/README.md)。
- **[Cocoon-AI/architecture-diagram-generator](https://github.com/Cocoon-AI/architecture-diagram-generator)（1 条）**：`architecture-diagram`（生成深色主题自包含 HTML+SVG 系统架构图，含模板）。来源、提交与哈希清单见 [docs/upstream/architecture-diagram-generator/README.md](docs/upstream/architecture-diagram-generator/README.md)。

完整收录表与安装约定见 [skills/README.md](skills/README.md)。

### 子智能体（手动安装）

与 `skills/` 平行：一个文件一个子智能体，成品在 [`subagents/`](subagents/README.md) 里，复制过去就能用，不需要过设置页。

| 子智能体 | 干什么 | 工具表 |
|---|---|---|
| [`standards-reviewer`](subagents/standards-reviewer.md) | 评审的 Standards 轴：对照仓库规范和坏味道基线审 diff | `Read`、`Bash` |
| [`spec-reviewer`](subagents/spec-reviewer.md) | 评审的 Spec 轴：对照原始需求审 diff，找缺失、多做、做错 | `Read`、`Bash` |
| [`researcher`](subagents/researcher.md) | 查一手来源，把带引用的结论写成一个文件 | `Read`、`Write`、`WebFetch`、`WebSearch`、`Bash` |
| [`implementer`](subagents/implementer.md) | 在独立 worktree 里按一张票做一个竖切 | `Read`、`Edit`、`Write`、`Bash`、`Skill` |

```bash
cp subagents/{standards-reviewer,spec-reviewer,researcher,implementer}.md ~/.zcode/agents/   # 用户级只有这一个目录；装完开新会话（别用 `*.md`：会把 README.md 一起拷过去）
```

`implementer` 要的 `Skill` 不在设置页的勾选清单里，只能靠文件给 —— 这是把它们做成文件分发的原因。文件写法、验收与排错见 [subagents/README.md](subagents/README.md)。

---

## 架构与目录

### 为什么是这些插件

ZCode 的系统提示管线不弱，弱的是**可编程性与可移植性**。本仓库全部插件都在补机制缺口：

| ZCode 原生 | 后果 | 补足插件 |
|---|---|---|
| 值得长期保留的事实没处放（规则、进度、细节各有载体，环境怪癖与外部行为没有） | 换个会话重踩一遍 | `memory-loop` |
| 项目自带约束门槛高（工作区 hooks 待信任） | 约束进不了工具调用层 | `project-guardrails` |
| 经验不沉淀、skill 库无观测 | 坑重踩、预算超限触发率骤降 | `skill-forge` |

完整分析（含 7 个 hook 事件的字段级契约、`runnable` / `diagnosticOnly` / `unsupported` 三档兼容性清单）见 [`docs/analysis/zcode-capability-gaps.md`](docs/analysis/zcode-capability-gaps.md)。

### 仓库布局

```text
zcode-plugin/
├── marketplace.json        # 本地插件市场清单
├── plugins/                # 四个插件包（skill-forge / memory-loop / project-guardrails / impeccable）
├── skills/                 # 手动安装技能（共 14 条：自研 2 条 + 上游 vendor 12 条）
├── subagents/              # 可复制即用的 4 个子智能体定义
├── scripts/                # 体检、插件更新验收与 Markdown 链接检查脚本
├── tests/                  # 单元与回归测试
├── docs/                   # 能力缺口分析、上游归属说明与横幅资产
├── .agents/                # 跨 agent 共享文档面（HANDOFF.md / history.md / archive/ / memory/）
├── AGENTS.md               # 项目规则
└── CONTRIBUTING.md         # 贡献指南与发版红线
```

**Agent 文档面统一约定（2026-11-28）**：项目规则在根 `AGENTS.md`，交接文档 `.agents/HANDOFF.md`（待办账本 + 日志段），里程碑史 `.agents/history.md`（单文件），冷层归档 `.agents/archive/`，记忆载体 `.agents/memory/`（`memory-loop`：蒸馏后的 `MEMORY.md` 入 git 随仓库同步换设备；候选收件箱 `inbox/` 私人仓可入库，公开仓应忽略）——`.agents/` 是跨 agent 共享目录，配置（`guardrails.json`）也在此。交接文档不在默认位置的老仓库，只改 `doc-budget.json` 里 `documents` 的 handoff 条目一处（如 `{"id": "handoff", "path": "docs/HANDOFF.md"}`，没写的阈值自动从默认补回）；账本 / 补记 / 段头三节的 `path` 默认跟随交接文档（2026-11-30 起），别把它们「补全」成字符串 —— 写了就各算一份，日后只改一处时它们不跟过去。

---

## 自检与测试

```bash
node --test tests/*.test.mjs       # 单元 + 回归：死行判定对齐、python/钩子默认值逐字段相等、三插件项目根标记一致、记忆目录与收件箱、遥测命名与错误摘要、钩子脚本一律 .mjs、工具规则解析的 fail-open 语义与逐字段匹配、impeccable 钩子的预过滤决策（含项目声明扩展名后照常唤醒）、钩子入口的 fail-open 兜底及其遥测留痕、doc-budget.json 的 documents 按 id 合并、插件更新验收脚本的日志对账与安装态重定向、skill 清单用量估算的记账公式（含成对引号）、发现范围与规格体检、Stop 钩子对命令落点的放行、vendored skill 的文件哈希与悬空引用清单、子智能体分发源的规格与漂移比对
node scripts/healthcheck.mjs       # 九面体检：版本对账 / 安装缓存逐字节 / 规范审计 / 体量闸 / 记忆审计 / 遥测 / 技能与子智能体安装态 / 回归测试 / 文档链接
node scripts/healthcheck.mjs --ci  # CI 模式（跳过依赖本机安装态的面）
node scripts/accept-plugin-update.mjs   # 插件 GUI 更新后的验收：激活清单 / 日志对账 / 安装态行为回归 / impeccable 启动分支（`--workspace <目录>` 顺带看某个仓的开场上下文）
bash plugins/project-guardrails/test/entrypoints.test.sh   # 钩子直调回归（零配置注入 / 阈值合流 / 反向变异）
node scripts/check-md-links.mjs . # Markdown 相对链接（挪动文档后必跑；别的仓库用绝对路径调本脚本）
```

单人使用没有外部报障渠道，所以钩子自带**轻量遥测**：每次输出/放行同步追加一行到 `~/.zcode/hooks/plugin-telemetry.jsonl`（512KB / 2000 行自动轮转，本机文件、无任何上报；`PLUGIN_TELEMETRY=off` 关闭）。入口的顶层兜底放行记成 `fail_open` 并带错误摘要 —— 钩子内部出过意外错误、当次输出已丢，这种事在 ZCode 日志里查不到，体检的 E 面会单独列出。GitHub Actions 在每次 push / PR 与每周一跑同一套（单测 + 钩子回归套件 + CI 模式体检，见 [`.github/workflows/health.yml`](.github/workflows/health.yml)），配合本地定时体检构成双传感器。

---

## 文档导航

| 想了解 | 去哪 |
|---|---|
| 单个插件的安装 / 验证 / 回滚 | `plugins/<name>/README.md` |
| 参与贡献：新增插件 / 技能、hooks 开发规矩、排查手册 | [CONTRIBUTING.md](CONTRIBUTING.md) |
| 组件联动图：插件 / skills / hooks / subagents / commands 触发链与共享状态 | [docs/linkage-map.md](docs/linkage-map.md) |
| ZCode 能力缺口分析（选题依据） | [docs/analysis/zcode-capability-gaps.md](docs/analysis/zcode-capability-gaps.md) |
| 子智能体：定义文件（复制即用）、文件写法、验收与排错 | [subagents/README.md](subagents/README.md) |
| 上游 11 条工程纪律 skill 的来源、许可与取舍 | [docs/upstream/mattpocock-skills/README.md](docs/upstream/mattpocock-skills/README.md) |
| 改插件代码前必读的项目规则 | [AGENTS.md](AGENTS.md) |
| 交接文档：待办账本 + 日志段 | [HANDOFF.md](.agents/HANDOFF.md) |
| 里程碑史：蒸馏后的长期结论 | [history.md](.agents/history.md) |
| 技能目录约定 | [skills/README.md](skills/README.md) |

---

## 贡献

欢迎 PR。新增插件/技能的完整流程、hooks 输出协议、实测踩坑清单见 [CONTRIBUTING.md](CONTRIBUTING.md)。注意两条红线：

1. 插件 `name` 必须匹配 `^[a-z0-9][a-z0-9._-]{0,127}$`；
2. 发版时**版本号四处一起动**——插件的 `plugin.json`、根 `marketplace.json`、以及本文件与 `README.en.md` 的插件表（更新检测口径，少一处就漏同步）。

---

## 许可证

**MIT** —— 见 [LICENSE](LICENSE)。

`impeccable` 插件 vendor 自 [pbakaus/impeccable](https://github.com/pbakaus/impeccable)（**Apache-2.0**，版权属 Paul Bakaus 及贡献者，见 [plugins/impeccable/LICENSE](plugins/impeccable/LICENSE) 与 [NOTICE.md](plugins/impeccable/NOTICE.md)）。其上的适配层随本仓库以 MIT 分发。

`skills/` 下来自 [mattpocock/skills](https://github.com/mattpocock/skills) 的 11 条技能 vendor 自上游（**MIT**，版权属 Matt Pocock，见 [docs/upstream/mattpocock-skills/LICENSE](docs/upstream/mattpocock-skills/LICENSE)）；`architecture-diagram` vendor 自 [Cocoon-AI/architecture-diagram-generator](https://github.com/Cocoon-AI/architecture-diagram-generator)（**MIT**，版权属 Cocoon AI，见 [docs/upstream/architecture-diagram-generator/LICENSE](docs/upstream/architecture-diagram-generator/LICENSE)）；把它们复制到别处时请把许可一并带上。

---

<p align="center">
  Made by <a href="https://jtstudiotw.com"><strong>JTStudioTW</strong></a> ·
  下游移植版：<a href="https://github.com/benntqoo/minimax-code-plugin"><strong>minimax-code-plugin</strong></a>（将本仓的 <code>skill-forge</code> / <code>memory-loop</code> / <code>project-guardrails</code> 与评审 subagent 移植至 MiniMax Code）
</p>
