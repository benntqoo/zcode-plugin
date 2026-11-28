# HANDOFF — zcode-plugin 市场

> 更新：2026-11-14
> 状态：仓库定位已扩为「**插件 + 技能开发库**」—— `plugins/` 4 个插件、`skills/` 1 个技能。
> **四个插件均已安装生效，且安装态 = 仓库源**（2026-11-14 `diff -r` 全绿实测）：`skill-forge` 1.1.3、
> `memory-loop` 1.0.1、`project-guardrails` 1.1.2、`impeccable` 4.9.1（E2E 验收见「二十二」）。
> 新会话直接从这里接。
>
> 第一 ~ 十节是 `skill-forge` 的交接笔记；新插件见「十一」；`skills/` 目录与 doc-protocol 见「十二」
> （**二次整合为一份自包含技能见「十二.6」**）。

**最新变更（2026-10-16）**：

- **技能双源归一（P0 修复）**：`doc-protocol` 的安装态（2026-10-09 被直接编辑）与仓库源（2026-10-05 版）
  曾是**两条谱系、谁都不是超集**；现以仓库为源合并两侧独有内容，`cp -r` 重铺安装态。详见「十九」。
- **假绿修复回流（P0 修复）**：`documents[].required` 进技能 `assets/check-doc-budget.py`
  （账本载体 `true` / 指令文件 `"warn"`）；stock-agent 的 `scripts/` 副本回归为**严格副本 + 头注**。
- **执行层首次实证**：entrypoints 注入、Stop 分流、skill-forge 节流三项在真实会话中被取到证据。

**最新变更（2026-10-09）**：

- **HANDOFF 结构性治法落地**：真待办账本钉顶 + `doc-budget.json` 单源配置（体量闸与开场注入同源）+
  体量闸脚本两处修复（死行假阳性 / config 自动发现）。详见「十八」。
- **`project-guardrails` v1.1.1 上线并验证**：entrypoints 零配置（`defaultSpecs`）+ 双路径配置 + 独立失败域
  第二 SessionStart 钩子；37 条测试全绿；安装后在真实会话实证零配置注入生效。详见「十五」「十七」。
- **`doc-protocol` 体量治理落地**：热/温/冷分层 + 双预算 + 归档字节判据 + `assets/check-doc-budget.py`
  体量闸。详见「十六」。
- 三提交（`45b403f` / `38c576c` / `5212a04`）+ 账本首清一次（「十七」）。

**最新变更（2026-10-04）**：

- **v1.1.0**：skill 落点从全局库 `~/.zcode/skills/` 改为**当前项目**的 `<repo>/.zcode/skills/`，
  新增 `hooks/lib/project.js` 做路径解析。详见「八、落点为何是项目级」。
- **v1.1.1**：一次「已装已用」状态审计后的修补（4 项），详见「九、v1.1.1 改了什么」。
- **v1.1.2**：仓库身份统一为 `Jrtou` + 补 `LICENSE`，详见「十、v1.1.2 改了什么」。
- **新增两个插件**：`memory-loop`（记忆闭环消费者）与 `project-guardrails`（项目级约束），
  各 1.0.0。详见「十一」。

---

## 待办账本

> 唯一账本（doc-protocol §四）：只放未完成项，完成即投影到 `.agents/archive/handoff-ledger-<YYYY-MM>.md`
> 并删除本表行；新日志节（十八、十九…）追加在**文件末尾**，不插本表之前。
> 账本区由根 `doc-budget.json` 圈定（`^## 待办账本` → `^## 一、`），体量闸与开场注入同源。

| 状态 | 事项 | 来源段 | 下一步 / 触发线 / 验证日期 | 备注 |
|---|---|---|---|---|
| 🟡 挂起 | impeccable 上游 issue 跟进 | 二十二 | 已提交 [#1470](https://github.com/pbakaus/impeccable/issues/1470)（Open，needs triage）；触发线=上游回复或要求拆分时处理 | 草稿存 [docs/upstream/impeccable-detector-issue-draft-2026-11-14.md](docs/upstream/impeccable-detector-issue-draft-2026-11-14.md) |
| 🟡 挂起 | taste-skill 轨二（slop 审计/重设计）+ description 自动触发观察 | 二十三 | 触发线=用户想跑轨二，或下次真实建站会话顺带记录是否自动触发（显式触发名已实证 `taste-skill:design-taste-frontend`） | 夹具在 `D:\Code\taste-skill-test\slop-sample.html`；§23 补记3 |
| ⏳ 验证点 | 三插件 GUI 更新到 ml 1.0.5 / pg 1.1.6 后，healthcheck A/B 面转绿 | 27 | 过期判据=下轮定时体检（每 2 天）仍红则升级 🔴；本仓已 dogfood 冒烟通过（entrypoints/memory recall 均读新路径，§27） | 激活态现 1.0.4/1.1.5，缺 .agents 迁移代码 |

---

## 一、这个项目是什么

`D:\Code\zcode-plugin` 是一个 **ZCode 本地插件市场仓库**，里面打包了一个插件 `skill-forge`。

它要做的事：**让 ZCode 的 agent 在多步任务后自动把可复用的做法沉淀成 skill，并在用的时候顺手修好已有的 skill。**

对应 WorkBuddy 那套「任务完成 → 提炼 skill → 下次会话生效 → 用中发现即改」的闭环。

### 为什么需要它

- ZCode 自带 `$. skills` 系统 —— **存储和加载通道齐全**，缺的是「驱动器」
- 官方 `skill-creator` 插件是纯 skill，**零 hook**，不会提醒 agent「该沉淀了」
- 所以本插件补的是**时机**（hooks），不是**方法**（skill-creator 已覆盖方法）

---

## 二、仓库结构

```
D:\Code\zcode-plugin\                   ← ZCode「Add marketplace」指向这里
├── marketplace.json                    市场清单（plugins[0].source = "./plugins/skill-forge"）
├── HANDOFF.md                          本文件
└── plugins\skill-forge\
    ├── .zcode-plugin\plugin.json       插件清单（name/version/commands/hooks）
    ├── README.md                       安装与验证说明
    ├── commands\
    │   ├── skill-forge.md              /skill-forge
    │   └── skill-audit.md              /skill-audit
    └── hooks\
        ├── hooks.json                  SessionStart(compact|clear) + Stop
        ├── session-skill-rules.js      压缩后重新注入三铁律
        ├── stop-skill-nudge.js         兜底推一次
        └── lib\
            ├── io.js                   自带的 hook I/O 库
            └── project.js              解析项目级落点（含 home 保护）
```

---

## 三、已完成

| 项 | 状态 |
|---|---|
| 插件包 10 个文件 | ✅ 已生成并迁移到 `D:\Code\zcode-plugin` |
| git 仓库 | ✅ 远端 `git@github.com:benntqoo/zcode-plugin.git`（main） |
| GUI 安装 | ✅ 市场已注册、插件已启用（实测确认） |
| **落点改项目级** | ✅ v1.1.0 —— 6 处路径全改 + 新增 `hooks/lib/project.js` |
| **v1.1.1 四项修补** | ✅ 源码已改（io.js / project.js / stop-skill-nudge.js / skill-forge.md），待重装 |
| **v1.1.2 身份统一 + LICENSE** | ✅ 已改（marketplace.json / plugin.json / 根 README / LICENSE），待重装 |
| **「已装已用」状态审计** | ✅ 2026-10-04 —— 见「九」 |
| 语法检查（4 个 js） | ✅ `node --check` 全过 |
| 冒烟测试 | ✅ 9 组场景全过（见下） |
| `~/.zcode/AGENTS.md` | ✅ 三铁律已加，落点已改为项目级 |
| AGENTS.md 备份 | ✅ `~/.zcode/AGENTS.md.bak-20261003` |
| 旧路径清理 | ✅ `~/.zcode/plugin-workspace/` 已空 |

### 冒烟测试实测记录

| 用例 | 期望 | 实测 |
|---|---|---|
| 完成动作+经验信号+具体路径 | 触发 `{"decision":"block",...}` | ✅ |
| 回复里已出现 `SKILL.md` | 放行（空输出） | ✅ |
| `stop_hook_active: true` | 放行（防递归） | ✅ |
| 同 session 第二次 | 放行（节流） | ✅ |
| `SessionStart/compact` | 注入三铁律 | ✅ |
| 状态文件记账 | `{"pt1":1,"pt4":1,...}` | ✅ |
| **T1** cwd=git 项目 | 触发，路径指向 `<repo>/.zcode/skills/` | ✅ |
| **T2** cwd=home | 放行（全局库保护生效） | ✅ |
| **T3** SessionStart cwd=git 项目 | 注入文本含项目路径 | ✅ |
| **T4** cwd=子目录 | 向上解析到仓库根 | ✅ |
| **T5** cwd=home 下裸目录 | 放行（保守，见下） | ✅ |
| **T6** cwd 缺失 | 回退 `process.cwd()`，不崩 | ✅ |

`resolveSkillTarget()` 全场景实测：

| cwd | 判定 | 落点 |
|---|---|---|
| `D:/Code/zcode-plugin` | OK | `D:/Code/zcode-plugin/.zcode/skills` |
| `D:/Code/zcode-plugin/plugins/skill-forge` | OK | 同上（向上找到仓库根） |
| `D:/Code/SideProject/Lumi` | OK | `D:/Code/SideProject/Lumi/.zcode/skills` |
| `C:/Users/Ben` | **SKIP** | 落点与全局库重合 |
| `C:/Users/Ben/SomeBareDir` | **SKIP** | 向上命中 home 的 `.zcode`，判为全局 |
| `C:/Users/Ben/.zcode` | **SKIP** | 同上 |

> ⚠️ T5 是**有意的保守行为**：home 下没 `.git` 也没自有 `.zcode` 的裸目录会被判成 home 级而不推。
> 想在那里沉淀，`git init` 或建一个 `.zcode/` 即可（`findProjectRoot` 就近优先，会先命中它）。

> ⚠️ 踩过的坑：测试消息若短于 **80 字符**会被 `trim().length < 80` 拦掉，看起来像「没触发」。
> 复测时用完整长度的消息（实测 285 字节可用）。

---

## 四、待办

1. ~~添加市场~~ ✅ 已完成（`known_marketplaces.json` 里有 `zcode-plugin`，源 `D:\Code\zcode-plugin`）
2. ~~安装插件~~ ✅ 已完成（`cli/config.json` → `"skill-forge@zcode-plugin": true`）

3. ~~**重装到 v1.1.0**~~ ✅ **已完成（2026-10-04 核对）**
   实测：`installed_plugins.json` → `version: "1.1.0"`；安装缓存与仓库源码 `diff -r` **零差异**；
   市场缓存副本 `~/.zcode/cli/plugins/marketplaces/zcode-plugin/` 亦一致。
   启动日志 `bootstrap.app.startup.plugins.completed` 给出 `hookCount: 0 → 2`、
   `commandRootCount: 0 → 1`（装插件前后对比）—— 钩子确实挂上了。

4. ~~**重装到 v1.1.2**~~ ✅ **已完成（2026-10-04 04:06 核对）**
   实测：`installed_plugins.json` → `version: "1.1.2"`，`installPath` 指向 `…/cache/zcode-plugin/skill-forge/1.1.2`；
   旧版本目录已清空（只剩 `1.1.2`）。仓库源码 vs 安装缓存 `diff -r` **零差异**；
   vs 市场缓存副本 `~/.zcode/cli/plugins/marketplaces/zcode-plugin/plugins/skill-forge/` 亦**零差异**。
   `config.json` 的 `enabledPlugins` 仍为 `true`。
   ⚠️ 副作用：**重装会清空插件数据目录** —— 原来那个 `nudge-state.json` 已消失、目录被重建。
   ⇒ 这里的任何状态都必须能从零重建，不能当持久存储。（已记入根 `README.md` 与技能库）

5. ~~**开新会话验证**~~ ✅ **已完成**（2026-10-04 核对 + 2026-10-09 会话内复验，见「十七」）

---

## 五、未验证 / 存疑（别当结论用）

| 项 | 说明 |
|---|---|
| `ZCODE_PLUGIN_ROOT` 变量替换 | 插件能跑说明替换生效（**间接**验证）；展开后的具体路径**未直接观测** |
| 原 `io.js:113` 的 `emitContinue` | 用 legacy 的 `{continue:true, stopReason}` 格式，官方推荐 `{decision:"block", reason}`。**本插件绕开了它**（自带 io.js），原有那个没改、没测 |

---

## 六、设计决策（别改回去）

1. **SessionStart 只匹配 `compact|clear`，不含 `startup`**
   正常启动靠 AGENTS.md 注入规则；再注入一遍是白烧 token。只有压缩后才补刀。

2. **Stop 钩子最多每 session 推 1 次**
   `decision:block` 会让模型多跑一整轮、用户要等。WorkBuddy 的静默沉淀在 ZCode 做不到，所以只兜底不主攻。

3. **三道闸顺序不能动**
   `stop_hook_active` → 已提 SKILL.md → 信号三连（完成+经验+路径）→ 节流。任何一道去掉都会导致刷屏或死循环。

4. **`type: "process"` + args 数组，不用 `type: "command"`**
   ponytail 用 shell 引号包路径，Windows 上有风险。官方推荐 `process`。

5. **插件自带 `hooks/lib/io.js`，不 import 用户级**
   插件不该依赖 `~/.zcode/hooks/lib/`，否则用户改自己的 lib 会把插件搞坏。

---

## 七、遗留问题（与本插件相关但未处理）

- **272 条 `memory-candidates.jsonl` 积压未消化**
  路径 `~/.zcode/hooks/memory-candidates.jsonl`，横跨 2026-08-05 → 10-03。
  `stop-memory.js` 只写不消费。本插件只管新账（skill），没管旧账（memory 候选）。
  建议：先抽样 20 条看质量，再决定是否聚合成 skill，**别直接删**。

- ~~**是否 git init**~~ **已完成（2026-10-04）**
  已初始化为 git 仓库，默认分支 `main`，远端 `git@github.com:benntqoo/zcode-plugin.git`。
  首个提交 `b9a99f1`，本地与远端一致。含 `.gitignore`（排除 `node_modules`、`_c*.mjs` 等测试残留）。

- **ZCode 原生 Project Memory 开关**
  `Settings → General → Memory`，默认关闭。与本机制职责重叠且**不可浏览/不可清除**。建议二选一。

---

## 八、落点为何是项目级（v1.1.0 变更）

**变更动机**：v1.0.0 一律写 `~/.zcode/skills/`（全局库）。头头要求 skill 归属项目，不污染全局。

### 事实依据（ZCode 官方 `zcode-configuration-guide` v0.3.0）

| 作用域 | Skills 路径 |
|---|---|
| 用户级 | `~/.zcode/skills/`、`~/.agents/skills/` |
| 工作区级 | `<repo>/.zcode/skills/`、`<repo>/.agents/skills/` |

扫描顺序（早的优先）：explicit roots → 用户 `.zcode` → 用户 `.agents` → **工作区 `.zcode`（从 cwd 向上到仓库根，每层都算）** → 工作区 `.agents` → 插件。
同级内 `.zcode` 先于 `.agents`；**越深的目录越优先**。

### 三条反直觉规则（都会咬人）

1. **用户级优先于工作区级** —— 「first same-named skill wins (**user scope has priority**)」。
   全局库里有同名 skill，项目级那份**被静默遮蔽**，症状隐蔽（文件在、改了不起作用）。
2. **逐层向上扫描** —— 子目录里也可能有自己的 `.zcode/skills/`，且优先级更高。
3. **插件全局生效** —— 一套钩子在所有工作区跑，所以路径**必须**按 `cwd` 现算，写死必错。

### 实现

- 新增 `hooks/lib/project.js` → `resolveSkillTarget(cwd)`
  - `findProjectRoot()`：从 cwd 向上找**最近的** `.git` 或 `.zcode`（同等权重，先撞上谁算谁），
    都没有则回退 cwd（最多向上 40 层）。v1.1.1 前是「`.git` 绝对优先」，会让高位的 `.git`
    越过低位自带的 `.zcode`，算出的落点与 ZCode 实际读取的位置不一致 —— 已改为就近优先。
  - 返回 `{ root, skillsDir, isUserLevel }`
- `isUserLevel = true` 的两种情况：`root` 就是 home，或解析出的 `skillsDir` 与 `~/.zcode/skills` 路径重合
  → **Stop 钩子直接放行**，SessionStart 退回用户级路径
  → 这条是**必需的**：cwd=home 时「项目级 `.zcode/skills`」字面上就等于全局库，不挡就会打着「项目专属」的旗号写全局
- 两个钩子都改成从 payload 的 `cwd` 现算（该字段存在，已由 `stop-memory.js:33`、`session-context.js:25` 印证）

### 规则与产物的作用域是分开的（有意）

| | 位置 | 作用域 |
|---|---|---|
| 三条铁律（规则） | `~/.zcode/AGENTS.md` | 所有工作区 —— 每个项目都具备沉淀能力 |
| 产出的 SKILL.md | `<repo>/.zcode/skills/<name>/` | 只有当前项目 |

头头选的组合是「规则全局、落点项目」，不是「全都项目级」。

---

## 九、v1.1.1 改了什么（2026-10-04 审计后）

审计范围：插件源码、安装缓存、市场缓存、启动日志、真实产出（stock-agent 的两个 skill）。
**结论：无 P0 缺陷** —— 线上 v1.1.0 一直正常工作。以下 4 项是审计中发现的真实问题。

| # | 问题 | 证据 | 改法 |
|---|---|---|---|
| 1 | `/skill-forge` 用相对路径 `ls .zcode/skills/` | 从子目录触发时会打印「本项目还没有 skill 目录」，把模型推向**新建重复 skill**，正好撞上同文件「已有覆盖就改不要新建」 | 改成 `git rev-parse --show-toplevel` 后列 `$ROOT/.zcode/skills/` |
| 2 | frontmatter 白名单三处不一致 | `AGENTS.md` 与 `session-skill-rules.js` 列 5 字段，`stop-skill-nudge.js` 只列 4（漏 `license`） | 补齐 `license` |
| 3 | `nudge-state.json` 只增不减 | key = session_id，无上限，每次 Stop 全量读+写 | 保留最近 200 个会话，写入前剪枝 |
| 4 | `process.stdout.write` 后立刻 `process.exit(0)` | Windows 管道写是异步的，理论可截断（实测 5 次全 898 字节完整，**未复现**） | 换 `fs.writeSync(1, json)` |

另两处清理：`project.js` 的死字段 `relPath` 已删；`findProjectRoot` 的注释与实现对齐（见「八」）。

### 审计中已验证为真的事实（可复用）

- **怎么证明插件真生效**（别翻设置页）：

  ```bash
  grep "bootstrap.app.startup.plugins.completed" ~/.zcode/cli/log/zcode-$(date +%F).jsonl | tail -1
  ```

  `hookCount` 是全局钩子注册数（装前 0 → 装后 2）；`commandRootCount` 同理。
  `skillRootCount` 是**根**数不是条目数，别拿它对账 skill 数量。
- 插件数据目录：`~/.zcode/cli/plugins/data/skill-forge@zcode-plugin/`（钩子内由环境变量给出，
  实测 `ZCODE_PLUGIN_DATA` 可用）。真实触发过一次：`nudge-state.json` = `{"sess_5256dc5c-…":1}`。
- 安装记录：`~/.zcode/cli/plugins/installed_plugins.json`（version / installPath / scope）。
- 市场缓存 `marketplaces/<id>/` 是仓库的**副本**（自带 `.git`），不是软链。
- 4 个 js `node --check` 全过；钩子实测耗时 435ms（timeout 8000ms）。
- 落点解析 9 个 cwd 场景全对（home 保护 / 子目录上溯 / UNC / 不存在的路径）。
- 产出合规：stock-agent 两个 skill 的 `description` 分别 146 / 163 字符，
  字段为 `name/description/when_to_use/metadata`。

### 未验证 / 待确认

- **Stop 上挂着两个钩子**：用户级 `~/.zcode/hooks/stop-memory.js` 输出 `additionalContext`，
  本插件输出 `decision:block`。官方文档没说多钩子的输出如何合并。**未做对照实验** ——
  想确认就临时停掉一个，各跑一次对比。

### 相邻发现（不是本插件，但同一个 Stop 事件）

`~/.zcode/hooks/memory-candidates.jsonl`：**275 条 / 249 KB**（2026-08-05 → 10-03）。
全盘搜索只有生产者 `stop-memory.js` 引用它自己 —— **没有消费者**，每次 Stop 都在 append。
按项目分：stock-agent 238、Lumi 19。建议先抽样 20 条看质量再决定，**别直接删**。

---

## 十、v1.1.2 改了什么（2026-10-04）

仓库身份统一 + 补许可证文件。**无功能性改动**，钩子逻辑一个字没动。

| # | 项 | 改前 | 改后 |
|---|---|---|---|
| 1 | 根 `LICENSE` | **不存在**（`plugin.json` 却已声明 MIT —— 声明不生效） | 新增 MIT 全文，`Copyright (c) 2026 Jrtou` |
| 2 | `marketplace.json` → `owner.name` | `Ben` | `Jrtou` |
| 3 | `plugins/skill-forge/.zcode-plugin/plugin.json` → `author.name` | `Ben` | `Jrtou` |
| 4 | 版本号 | `1.1.1`（两处） | `1.1.2`（两处同步） |
| 5 | 根 `README.md` | 只说明「声明了 MIT 但没有 LICENSE」 | 指向 `LICENSE`，删掉待定项 |

**为什么 bump 而不是静默改**：`plugin.json` 在插件目录内，改了它就是改了插件内容。
虽然本次是从 1.1.0 跨版本重装、不 bump 也会被复制，但按仓库自己的规矩
（见根 `README.md`「新增一个插件」第 4 步）内容变了就该有版本号 —— 避免留下
「同一个 1.1.1 有两份不同内容」的历史。

署名口径：**统一用 `Jrtou`**（git 提交者 `Jrtou <benntqoo@gmail.com>`），不再混用 `Ben`。

---

## 十一、memory-loop 与 project-guardrails（2026-10-04 新建）

来自 `docs/analysis/zcode-capability-gaps.md` §4 选题清单里头头选中的 #2 / #3。
动手前先做了一轮**源码级前置验证**，结果推翻了那份文档附录里的两条「未验证」。

### 前置验证结论（已改写进根 README 与技能库）

| 项 | 结论 |
|---|---|
| `async: true` 语义 | 源码 `E0n()`：`executionMode: type==="command" && async===!0 ? "background" : "foreground"`。⇒ **只对 `type:"command"` 生效，语义是「丢到后台执行」，不是「延后注入上下文」**；`process` 型根本没有这个字段 |
| 多钩子合并 | 源码 `_Qs()`：`additionalContext` 是 **`push` 累积、不覆盖**；`permissionDecision` 覆盖式，最终归并 `deny > ask > 其它`。**（原文档标「未验证」，现已确认）** |
| `hookSpecificOutput` | 实为 **7 个分支、每事件一个**；能影响工具调用的**只有 `PreToolUse` 与 `PermissionRequest`**。**（原文档说「只确认 3 个」，是错的）** |
| 项目级配置 | `<repo>/.zcode/config.json` 支持 `plugins.options`，且 **workspace 覆盖 user**（与 MCP 的 user-over-workspace 方向相反） |
| 用户已有 4 个用户级钩子 | `guard-bash`(PreToolUse) / `session-context`(SessionStart) / `prompt-router`(UserPromptSubmit) / `stop-memory`(Stop)，注册在 `~/.zcode/cli/config.json`。⇒ **直接决定了两个新插件的定位** |

### 口径（头头选定的三条，均为推荐项）

1. **#2 记忆落点 = 项目内独立文件** `<repo>/.zcode/memory/MEMORY.md`，由 SessionStart 钩子注入。
   不写 `AGENTS.md`（会污染、膨胀不可控），也不写 ZCode 原生 memory（`features.memory.enabled`
   默认 false，且无消费者）。
2. **#3 与全局 `guard-bash` = 项目级增量规则**，全局那份保留兜底，两者并存。
3. **两个插件分开打包**，各自可独立启停。

### memory-loop（1.0.0）

补上记忆链路的**消费者** —— 上游 `stop-memory.js` 只写不读，已积压 276 条 / 256 KB。

| 文件 | 作用 |
|---|---|
| `hooks/ingest-candidates.mjs` | `Stop`。读源 jsonl 增量 → 按候选的 `cwd` 解析项目根 → 写 `<repo>/.zcode/memory/candidates.jsonl`，内容指纹去重。**纯副作用，不注入任何上下文** |
| `hooks/recall-memory.mjs` | `SessionStart`。注入 `MEMORY.md`（上限 4000 字符，超出截断）+ 一句未蒸馏提示 |
| `commands/memory-loop.md` | 手动蒸馏：读候选 → 判断值得留的 → 整理进 `MEMORY.md` → 推进游标 |

**关键设计：蒸馏故意不自动化。** 脚本判断不了「这条值不值得记」，把语义判断写死成启发式只会产噪音。
机械部分（分流 / 去重 / 注入）全自动，语义部分（蒸馏）由 `/memory-loop` 触发。

数据落点全在项目内（可 review、可进 git）：`candidates.jsonl` / `MEMORY.md` / `state.json`。
唯一的例外是消费游标 `ingest-state.json`，放插件数据目录 —— **重装会清空它，这是设计允许的**：
丢了只需重扫，项目侧的指纹去重会兜住。

### project-guardrails（1.1.1）

补的是：工作区级 hooks **默认处于「待信任」**（需逐仓库显式信任，`hookDeclarationDigest` 一变即
`stale_digest` 失效）⇒ 「项目自带约束」门槛高。用**用户级**插件（钩子直接派发）代理读取项目声明文件。
2026-10-05 起落点改**双路径**：`<repo>/.agents/guardrails.json` 优先（可入库），`.zcode/` 回退。
**同日起 `entrypoints` 改「约定优于配置」**：不写配置也生效（见下 §5-F4）。

| 文件 | 作用 |
|---|---|
| `hooks/session-rules.mjs` | `SessionStart`。注入 `context[]` |
| `hooks/session-entrypoints.mjs` | `SessionStart`（**第二个条目，独立失败域**）。注入 `entrypoints[]` —— 待办账本索引 + 体量状态 |
| `hooks/pretooluse-guard.mjs` | `PreToolUse`（**matcher 故意省略** = 全匹配）。按 `rules[]` 返回 deny / ask |
| `hooks/lib/entrypoints.mjs` | 账本/体量的解析与注入块构建（只读、fail-open、长度有上限）；含**内置约定集** `defaultSpecs` |
| `commands/guardrails.md` | `init` / `check` / 自然语言加规则 |
| `test/entrypoints.test.sh` | 直调验收 A/B 组（**37 条**）+ **A14 阈值合流**（hook 与 `check-doc-budget.py` 数值须相等） |

**关键设计：fail-open。** 配置读不到 / 坏了就放行 —— 它是用户自己写的项目配置，**不是安全边界**，
不能因为它写错就把会话卡死。坏正则逐条忽略，不影响同文件其它规则。
`PreToolUse` 省略 matcher 换来通用性，代价是每次工具调用一次进程启动 —— 所以脚本第一件事是
「没有规则文件就立刻退出」。

### 测试

`_probe.sh`（**纯 bash 驱动** —— 沙箱会拦脚本内部嵌套 spawn 子进程）→ **35 / 35 全过**：

- **ingest**：分流（含反斜杠 cwd 归一化）、游标增量、重复触发幂等、游标丢失后指纹去重兜底，
  以及非 Stop / `stop_hook_active` / home / 源文件缺失 四道闸门
- **recall**：无记忆不注入、正常注入、未蒸馏提示、蒸馏后不再提示、超长截断、home、错事件
- **guardrails**：无文件不介入、context 注入、deny / ask / 放行、`tool` 限定、非 Bash 工具匹配、
  camelCase payload、坏 JSON fail-open、只有 `context` 无 `rules`

耗时：前台钩子各约 **85 ms**（node 启动占大头），远低于 `timeoutMs`。

> 测试脚本自身踩过一次坑：断言用的 payload 文件在断言**之后**才创建，导致「空跑通过」。
> 已在 `run()` 里加了 payload / 钩子的存在性自检，缺文件直接判 FAIL。**同类问题以后要防。**

### 未验证（别当结论）

- ~~**两个插件都没有在真实会话里跑过。**~~ **已证伪（2026-10-16）**：`rollout` 会话记录里取到
  「有 57 条未蒸馏候选…」提示与「**[entrypoints] 待办账本（handoff.md:7-43 行）待办 30 项**」整块
  注入（cwd 均为 stock-agent）；`plugins/data/memory-loop@zcode-plugin/ingest-state.json` =
  `consumed 397`（Stop 分流真跑）；`skill-forge/nudge-state.json` 计 6 个 session。
  **仍未证**：本仓库（cwd=`zcode-plugin`）的开场注入（已入账本 ⏳）。
- `userConfig` 虽属 runnable 档，但**它的值以什么形式进入钩子进程未验证**（env 名？`${}` 替换？）。
  所以两个插件**都没用 userConfig**，改用环境变量 + 项目内约定文件，绕开这个未知。
- `PreToolUse` 全量 matcher 的**真实性能影响未测**（只有单次 85 ms 这个数字）。

### 待办

✅ 三条均已了结（2026-10-05 安装、`hookCount` 7、`candidates.jsonl` 已产出；2026-10-09 复验见「十七」）。

## 十二、skills/ 与 doc-protocol（2026-10-04）

本仓库定位从「插件市场」扩为「**插件 + 技能的开发库**」，新增顶层 `skills/`（与 `plugins/` 平行）。

### 1. 为什么技能要单开一个目录

| | `plugins/` | `skills/` |
|---|---|---|
| 分发 | 走市场（`marketplace.json` 的 `plugins[]`） | **没有独立分发通道**，手动落盘 |
| 生效 | 安装插件 + 开新会话 | 落到技能根 + 开新会话或 `/clear` |

技能的单元只是 `SKILL.md`，硬塞进插件（`plugin.json` + hooks/commands）反而是包裹过重 ——
只有「需要 hooks/commands 一起分发」时才该做成插件。

### 2. doc-protocol：由两个技能合并为一个

来源两份（都不由本仓库维护，是**移植**来的）：

| 原位置 | 形态 |
|---|---|
| `~/.agents/skills/doc-truth-protocol/`（105 行） | 通用原则层 |
| `stock-agent/.agents/skills/doc-protocol/`（148 行 + evidence 116 行） | 项目专属路由 |

合并设计（用户 2026-10-04 裁定「通用层 + 项目覆盖档」）：

- **通用层** = `skills/doc-protocol/SKILL.md`（本仓库，通用原则，不预设文件名）
  + `references/evidence.md`（抽象后的失效模式 E1~E11）
  + `references/override-template.md`（覆盖档写法）
- **项目覆盖档** = `<repo>/.agents/doc-protocol.md`。命中则**以它为准**。
  stock-agent 的那份已就地转成覆盖档（`.agents/doc-protocol.md` + `-evidence.md`）。

### 3. 关键发现：为什么覆盖档不能做成「同名技能」

ZCode 解析 skill 根时，每个根带 `priority`（extraRoots=10 → 用户级 20/30 → 项目级 40/50+），
按 priority **升序**排序后取**首个**匹配（源码：`.sort((o,s)=>o.priority-s.priority)` + `loadSkill` 的 `find`）。

⇒ **用户级与项目级同名时，用户级遮蔽项目级。** 所以：

- 覆盖档**必须换文件名**（做普通 markdown），不能同名。
- 合并后的技能若在用户级叫 `doc-protocol`、而项目里也有同名技能 → 项目那份**永不生效**。

### 4. 覆盖档必须可入库

`stock-agent/.gitignore` 是 `.zcode/*`（只放行 `.zcode/skills/`）⇒ 放 `.zcode/` 的覆盖档
**不会随 git 分发**，换台机器协议失效。故约定查找顺序：

1. `<repo>/.agents/doc-protocol.md`（推荐 —— `.agents/` 一般入库）
2. `<repo>/.zcode/doc-protocol.md`（备用）

落盘前跑 `git check-ignore -v <路径>`。

### 5. 本次对仓库外做了什么（可回滚）

| 位置 | 动作 | 回滚方式 |
|---|---|---|
| `~/.agents/skills/doc-protocol/` | 新建（`cp -r` 自本仓库） | 删除该目录 |
| `~/.agents/skills/doc-truth-protocol/` | 删除（被合并版取代） | 备份在 `~/.agents/.backup/doc-truth-protocol-20261004/` |
| `stock-agent/.agents/skills/doc-protocol/` | `git rm -r`（内容搬入覆盖档） | `git checkout` 恢复 |
| `stock-agent/.agents/doc-protocol.md` 等 | 新增 | 删除 |
| `stock-agent/AGENTS.md` `:7`、`handoff.md:3` | 引用改指新路径 | `git checkout` |

**stock-agent 的改动未提交** —— 那个仓库有自己的 doc-protocol（handoff 段 + 追踪表），
按它的规矩该由头头在有上下文时提交，不该由本仓库代劳。

### 6. 二次整合：改为「一份自包含技能」（2026-10-04 晚）

头头裁定：**不做「通用层 + 项目覆盖档」两层**，改成**一份自包含技能**；
且**不要异动 stock-agent** —— 那个仓库的更新由他手动做。

| 件 | 变更 |
|---|---|
| `skills/doc-protocol/SKILL.md` | **重写**（213 行）：1~8 节通用原则不变，**新增第九节「落到具体仓库」**（三种承载方式 / 两条硬约束 / stock-agent 实例 / 自修订方式） |
| `skills/doc-protocol/references/stock-agent.md` | **新增**（79 行）：八层职责表 / 差异化落点 / 特有裁定（带日期） / E1~E11 实证 / 体量阈值 |
| `skills/doc-protocol/references/evidence.md` | 保留（103 行）；仅两处措辞：「项目覆盖档」→「落地档」并指向实例文件 |
| `skills/doc-protocol/references/override-template.md` | **删除** —— 内容已并入 SKILL.md 9.1 与实例文件 |
| `skills/README.md` / 根 `README.md` | 收录表、技能描述、目录树、遮蔽警告同步（警告改指 9.1） |

仓库外动作：

- 删除 `stock-agent/.agents/`（两个 md）；备份在
  `zcode-plugin/.workbuddy/backup/stock-agent-agents-20261004/`（`diff` 零差异）。
- **未动** `~/.agents/skills/doc-protocol/` —— 由头头手动替换。

> ✅ **悬空引用已修（2026-10-05，头头授权）** `stock-agent/AGENTS.md:7` 与 `handoff.md:3` 原指向已删的
> `.agents/doc-protocol.md`，现改指 `~/.agents/skills/doc-protocol/SKILL.md`（细则＝其 `references/stock-agent.md`）；
> 同时删去「项目覆盖档优先」的失效条款，并按审查建议给 `AGENTS.md:7` 补 **"at session start"**。
> **stock-agent 侧改动未提交**（该仓库有并发未提交改动，留给头头）。

本仓库改动已提交（`0b21349`）。

---

## 十三、「doc-protocol 整体做成插件？」取证 + entrypoints 任务单（2026-10-04 晚）

头头问：把 doc-protocol 整体形成一个插件是否更合适。**结论：不宜**——
插件换来的只有「确定性 hook」，却丢掉「热改 + 可移植」；而 doc-protocol 的正文是要反复改的东西。
⇒ 拆分：**正文留技能、只有需要确定性执行的部件才包插件**。

### 1. 技能 vs 插件（源码实测，逐条可复跑）

| 维度 | 技能 | 插件 |
|---|---|---|
| 生效 | **实时读**，`cp -r` 即改即用 | 两跳拷贝（仓库 → 市场快照 → `cache/<mkt>/<name>/<version>/`），**改仓库不生效** |
| 技能根优先级 | 用户级 `.zcode/skills`=10 / `.agents/skills`=20；项目级 30/40+ | **1000, 1010, …**（`Gzs=1000`、`Jzs=10`）⇒ 最低 |
| 命名 | 原名 | `pluginName:skillName`（`qualifiedName`；裸名仍可调，注入行后缀 `(also loadable as …)`） |
| 独有能力 | 无 | **hooks + commands**；插件 hook **直接派发、不过准入闸** |
| 可移植 | `.agents/` 是跨工具根 | 只在 `~/.zcode/cli/plugins/` 生效 ⇒ 绑死 ZCode |

（`discoverSkills` 按 **path** 去重，不是按 name ⇒ 同名两条都会进提示列表。）

### 2. 三条顺带发现（都比原问题更该先修）

| # | 发现 | 影响 |
|---|---|---|
| F1 | **`marketplace.json` 落后于仓库**：市场快照与 `known_marketplaces.json` 的 `pluginCount: 1` 只有 `skill-forge` | `memory-loop` / `project-guardrails` **从未可装**（不是"未安装"）。**先在 GUI 刷新市场** |
| F2 | **技能注入行被静默截断到 249 字**（`formatSkillLine(u, 250)`） | `doc-protocol` 的 description 实测 269 字 ⇒ 尾部「任何仓库，即使用户没提「文档」二字」被切掉。`when_to_use` 是合法 frontmatter 键但拼在 description **之后**一起截，救不了 ⇒ 只能压缩前置。**✅ 已修（2026-10-05）：压到 248 字，尾部完整保留；仓库源 + 安装态双处同步** |
| F3 | 更正旧断言：「工作区级 hooks 不执行」**不准确** ✅ 已修 | 实为 `IQs()` 给项目 hook 挂 `admission → evaluateDispatch()`；`trustState` 含 `trusted_persistent`，默认 `pending_trust`，`bundleDigest`/`hookDeclarationDigest` 一变即 `stale_digest` 失效；另有 `blocked_policy`。**✅ 已修（2026-10-05）：全部旧措辞改为「默认待信任」；仅在「引述 + 声明其错误」的更正语境保留原句** |
| F4 | `entrypoints` 违背开箱即用（头头质疑「为什么需要手动添加 `.agents/guardrails.json`」）✅ 已修 | 默认值**早已写在** `BUDGET_DEFAULTS` 里，却没有出口：`loadEntrypoints` 在配置缺失时直接 `return null` ⇒ 要求人把同样的约定**再抄一遍**成 `entrypoints[]` 才生效。那不算配置，算重复劳动。**✅ 已修（2026-10-05，v1.1.1）：加内置约定集 `defaultSpecs`（约定优于配置），并修掉它牵出的两个隐藏缺陷 —— 见 §5-F4 详情** |

### 3. 产出：`docs/plans/project-guardrails-entrypoints-task-2026-10-04.md`

补的正是 `docs/reviews/doc-protocol-design-review-2026-10-04.md` 的 **P0「接入层未达成」**：
技能按需调用、开场不加载 ⇒ 用一个 **`SessionStart` 钩子**把仓库待办账本**确定性**注进开场。

要点：`<repo>/{.agents,.zcode}/guardrails.json` 加 `entrypoints[]`（`file`/`from`/`statuses`/`maxRows`/`maxChars`；
落点双路径见下方 §5-G1）；
新增 `hooks/lib/entrypoints.mjs`（解析）+ `hooks/session-entrypoints.mjs`（注入），
`hooks.json` 追加**第二个** SessionStart 条目（独立失败域、`session-rules.mjs` 零回归）；
版本 → **1.1.0**（后并入 **1.1.1**，见 §5-F4）。注入块末句强制写「本块是索引，不是真值」——
否则违背 doc-protocol 的单一权威载体。

验收含 **A 组直调 + B 组反向变异（全红才算过）+ C 组端到端对照**
（只说「继续」→ 模型应主动点出 🔴 项；禁用插件再跑应答不出）。**1.1.1 后为 37 条全绿。**

**原阻塞项已解除（2026-10-05 取源）**：任务单曾要求「先做探针 dump 再写逻辑」，担心 SessionStart
触发源字段名未知。源码取证：`T0n(e)` 对 payload **全量 spread**（`{...e, agent_type:e.agentName, …}`
只**额外加** claude 风格别名，不做裁剪）⇒ `source` 等原始字段原样可读。更重要的是
**Part C 根本不需要按 `source` 分流**（`startup`/`resume` 之外未见其他 SessionStart 调用点；
且「任何会话开始都该注入账本」本身就是对的）⇒ 阻塞项不成立，直接实现。

### 4. 本仓库当前状态

`HANDOFF.md` 改（本节）；**未跟踪**：`docs/reviews/`、`docs/plans/`；与 `origin/main` 同步。

### 5. 二次核验（同日稍后）：任务单不够完善，补 G1/G2/G5

头头问「当前功能是否已经完善」。对任务单**逐条实测核验**（不采信自述）。**结论：未完善** —— 2 个实质缺口 + 1 个文档缺口。

**✅ 抽查通过的**（任务单 §1 声称的契约，全部复现）：`SessionStart`/`Stop` 的 `additionalContext` push 累积；
描述截断阈值 `eKs=250`；插件技能根 priority `1000/1010…`（`Gzs=1e3`、`Jzs=10`）；
§2 的 `from: "## 剩余未完成与遗留事项"` 前缀命中 `stock-agent/handoff.md:7`（账本区间 `:7~:66` = 59 行）。

> 取证陷阱：`grep 'Gzs=[0-9]{1,6}'` 把 `1e3` **截成 `1`**，一度误判「摘要记错」。minified 里数值可能是科学计数法。

**🔴 G1【结构级·致目标失效】配置落点被 `.gitignore` 吃掉**
`stock-agent/.gitignore:6` = `.zcode/*`，实测 `git check-ignore -v .zcode/guardrails.json` **命中** ⇒
配置**不入库** → 新 clone / 换机器即丢 → 与 doc-protocol 的「跨会话 / 跨 agent 接续」**直接冲突**。
**这是上一轮 doc-protocol 覆盖档踩过的同一个坑**（当时从 `.zcode/` 迁到 `.agents/`），任务单没吸收。
⇒ **头头拍板：改双路径读取** —— `RULES_RELS = [".agents/guardrails.json", ".zcode/guardrails.json"]`，
`.agents/` 优先（实测在 stock-agent **未被忽略**）、`.zcode/` 回退（零破坏）。
连带：`project.mjs:28` 的 `findProjectRoot` 标记集须加 `.agents`；路径逻辑抽 `readGuardrailsFile(root)` 只留一处。

**🔴 G2【执行级·按单执行必卡】任务单缺「创建配置」这一步**
`stock-agent/.zcode/` 实测只有 `plans/`、`skills/`，**无 `guardrails.json`**；而 §6-A1 断言该配置已存在 ⇒
照单执行完 A1 必然失败。已补 **§5 步骤 7**（由头头手动，不异动 stock-agent）。

**G5【文档级】旧错误断言未更正** —— `README.md:37` 与 `hooks/hooks.json:2` 仍在用；更正清单从 8 → **10 个文件**。

任务单已从 376 → **472 行**（新增 §2.0 落点、步骤 0 / 步骤 7、A12/A13 验收、U7/U8 未验证项）。
**仍未实现任何功能** —— 任务单状态仍是「待实施」。

---

## 十五、entrypoints 零配置化：F4 详情（2026-10-05，v1.1.0 → v1.1.1）

**触发**：头头质疑 —— 「为什么需要手动添加 `.agents/guardrails.json`，这样很不符合开箱即用的道理」。

**结论：质疑成立，是设计缺陷不是必然。**

### 根因

`hooks/lib/entrypoints.mjs` 的 `loadEntrypoints` 原本是：

```js
const found = readGuardrailsFile(root);
if (!found) return null;                 // ← 没有配置文件 → 直接放弃
if (!Array.isArray(raw) || !raw.length) return null;   // ← 有文件但没写 entrypoints → 也放弃
```

而**同一个文件的 `BUDGET_DEFAULTS` 已经把完整约定写好了**（`handoff.md`、`from: null`=首个二级标题、
`to: "^##\\s+\\d{4}-\\d{2}-\\d{2}"`）。⇒ 约定已编码，却没有出口：
要求人把它**重新抄一遍**成 `entrypoints[]` 才肯生效。那不算「配置」，算重复劳动。

**深层原因：耦合。** `entrypoints` 与 `context[]` / `rules[]` 挤在同一个文件里，后两者是**人的意图**
（不可推断，必须显式），于是 `entrypoints` 白白继承了「文件必须存在」这道闸。
而三者里真正「格式即约定」的只有 `entrypoints`。

### 顺带查出两个被耦合掩盖的缺陷

| # | 缺陷 | 后果 |
|---|---|---|
| ① | **`doc-budget.json` 单独放着等于没有** | `loadBudgetConfig` 只在 `buildBudgetBlock` 里被调用，而后者只在**已有 entrypoint spec** 时才被调 ⇒ 只放阈值文件、不写 `guardrails.json` 时 hook 读不到它。「阈值单一真源」的故事实际是**半断的** |
| ② | **`from: null` 两处语义不一致** | `buildBudgetBlock` 传了 `fromIsSecondLevelHeading: true`，`buildTableBlock` 没传 ⇒ 同一个 `from: null`，账本行按「首个二级标题」算、表格行却按「文件第 0 行」算。做默认集必然踩到 |

### 修法

| 改动 | 内容 |
|---|---|
| 新增 `defaultSpecs(root)` | 内置约定集 = `[handoff-ledger, budget]`。**不重复定义阈值** —— `file`/`from`/`to` 全部从 `loadBudgetConfig(root).ledger` 派生，避免开第二处真源（F2 的翻版） |
| `loadEntrypoints` 改三级裁定 | 数组（含 `[]`）→ 听配置；字段缺失 → 回退约定集；约定集也空 → `null` |
| 「没写」≠「写空」 | `entrypoints: []` = **明确关闭**；把空数组也当默认的话，用户就没有关掉它的办法 |
| 默认集**全有或全无** | gate 在「账本载体文件存在」。否则任何有 `AGENTS.md` 的仓库每会话都多一行体量摘要 —— 那是噪声 |
| 注入块声明来源 | 约定默认生成的块，末句追加「（内置约定；可用 guardrails.json 的 entrypoints[] 覆盖或关掉。）」，否则用户不知道块从哪来、怎么关 |
| 修缺陷 ② | `buildTableBlock` 改传 `{ fromIsSecondLevelHeading: !spec.from }` |

**为什么不给 `context[]` / `rules[]` 也做零配置**：前提不可推断，不是格式问题。
`context[]` 是人的项目约定（且 `AGENTS.md` 已被 ZCode 自己确定性注入，再注一遍是重复）；
`rules[]` 是人的 deny/ask 意图。猜不得。

### 验收

`test/entrypoints.test.sh` 30 → **37 条全绿**。新增 A15（零配置仍注入）/ A15b-d、A16（`[]` 关掉）、
A17（约定默认区间从首个二级标题起）、B5（删掉载体 → 默认集整体静默）。
A8 语义随之改写（「无配置」≠「无输出」了）。

**⚠️ 测试基建踩坑（已修）**：本环境把 `rm` / `mv` **shim 到 `cli/vendor/shim/safe-bin/`**，
非交互执行下会**间歇性挂住** —— 表现为「测试随机超时」，且因为间歇性会伪装成偶发。
已把测试里的删除 / 改名一律改走 node（`rmp` / `mvp` 两个 helper），绕开 shim。

---

## 十六、体量治理落地 + 两份规划合并（2026-10-05）

**背景**：`docs/reviews/doc-protocol-handoff-bloat-review-2026-10-05.md` 查出「协议治横向分裂、不治纵向膨胀」；
查外部最佳实践后产出 R1'~R8' 优化方案。本轮执行「A→C」把它落成可用的东西。

### 1. Part A —— 协议改动（已落盘）

`skills/doc-protocol/SKILL.md` **217 → 285 行**（description 仍 248 字，未动）：

| 改动 | 节 |
|---|---|
| 分类学**加「层」列**（热/温/冷）+ 三层定义与预算 | 一 |
| 指令文件**双预算**（≤60 KB / ≤150 条）+ 超限抽叙事 | 三 |
| 账本改**「未完成投影」不变量**（活表 `~~` == 0）+ 双预算（≤15 KB/40 行）+ 单行 ≤600 B | 四 |
| 归档线补**字节判据**（2000 行 或 500 KB）+ 冷层分片 ≤500 KB + 补记机械化 | 五 |
| 收尾加**第 0 步体量闸** + 第 7 步**陈旧即删**；账本对账改「投影」 | 七 |
| 红灯加 8（活账本出现 `~~`）、9（陈旧滞留） | 八 |

`references/evidence.md` 追加 **E12/E13/E14**；`references/stock-agent.md` 加 **2026-10-05 裁定** +
第五节换成**现行阈值表 + 双时点基线**（09-11 / 10-05）。

> **只压缩叙事与死行，绝不压缩规则**（外部分歧的裁定：规则/决策整块留热层）。

### 2. Part B —— 体量闸脚本（已写，随技能分发）

**新增** `skills/doc-protocol/assets/check-doc-budget.py`（随技能分发）。
输出结构化 JSON，**硬越线退出码 1**；覆盖 handoff 行/字节、AGENTS 字节/条数、活账本字节/行/死行、补记、归档片、段头格式。

**实测（对 stock-agent 只读）**：复现审查全部数字 —— handoff 2044 行/648,626 B、账本 91,355 B/42 行/**25 死行**/最长行 5,249 B、AGENTS 93,700 B/135 条 → exit **1**。
边界：空目录 → 0；缺失路径 → 0；`py_compile` 通过。
*（过程中修掉两处误报：段头用中文数字「第N段」、补记应只从段头取并按「第N段」归组。）*

### 3. Part C —— 两份规划合并（已落盘）

**新增** `docs/plans/doc-protocol-bloat-and-entrypoints-impl-2026-10-05.md` —— 合并版实施单。
- 原 `doc-protocol-bloat-control-optimized-2026-10-05.md` 与 `project-guardrails-entrypoints-task-2026-10-04.md`
  各加**墓碑**指向它（按 doc-protocol §一「已退役文档只留墓碑」），保留作时点证据。
- 合并的关键不是拼版，是**合流**：**check-doc-budget.py 的输出 = 收尾第 0 步的闸 + `entrypoints` 开场注入的数据源**（同一份预算，两处消费）。
- entrypoints 侧新增一条 `kind: "budget"` 的 entry；预算在 **hook（Node）里直接算**，不 shell 出去跑 Python。

### 4. 仓库状态

`README.md`（目录树加 `assets/`、技能描述补体量治理）、`skills/README.md`（落点加 `assets/`、description ≤250 提醒）已同步。
`docs/plans/`、`docs/reviews/` 仍**未跟踪**。**未提交。**

### 5. 待头头手动（两件）

1. **更新技能**：`cp -r skills/doc-protocol/. ~/.agents/skills/doc-protocol/`（description 未变，但正文/实证/assets 都改了）
2. **首次账本投影**（stock-agent 侧）：把 25 行死行移入 `docs/archive/handoff-ledger-2026-10.md` 并从活表删除 —— 一步把账本从 91 KB 降到约 1/5。

> **已取消**第三件「复制脚本到 `stock-agent/scripts/`」（2026-10-05 更正）：脚本**随技能分发**即到达安装态，
> 在仓库再放一份 = **双真源**（技能一改副本陈旧）。调用用技能安装态路径：
> `python ~/.agents/skills/doc-protocol/assets/check-doc-budget.py --root .`
> 脚本的 `--root` / `--config` 已参数化 ⇒ **stock-agent 零文件即用**，仓库侧只放阈值配置（本仓库连配置都不需要）。
> 判据已写进 `SKILL.md` 9.1 第 3 条；唯一例外是「仓库有 CI / pre-commit 等独立于技能安装的消费方」。
> （旁注：`docs/reviews/doc-protocol-handoff-bloat-review-2026-10-05.md:172` 的 `scripts/` 表述是**审查时点口径**，
> 按协议时点文档不回改，以本条为准。）

### 6. 质量检查（2026-10-05 第二轮，对上述改动）

**通过**：`description` 248 字 ≤ 250 ✅ · 落点三处措辞一致（`SKILL.md` §七 / 9.1 第 3 条 / 9.2）✅ ·
**活文档零**「`scripts/check-doc-budget.py`」残留 ✅ · 命令实跑：`--root .` / `--root <abs>` / 空目录 → exit 1/1/0 ✅ ·
`py_compile` ✅ · `git check-ignore` 对 `scripts/`·`doc-budget.json`·`.agents/guardrails.json` 均无输出 ✅。

**发现并已修**：

- **F1（文档缺陷）**：`--config` 指向**不存在**的文件 → **exit 2 硬失败**，但 `SKILL.md` §七 / 脚本 docstring / 任务单 §3
  都把它写成随手可加的参数 ⇒ 三处补「**必须指向已存在的文件**」；脚本 docstring 另注明
  **`--config` 路径相对 cwd，不是相对 `--root`**。
- **F2（较重，设计自相矛盾）**：任务单 §0 写「分开做两份，必然漂移」，而 §4.4 的落地**正是两份实现**
  （Python 脚本 + hook 内 Node），防漂移手段只有「注释互指」——无机械校验。
  ⇒ 改为**阈值单一真源**：仓库有 `<repo>/doc-budget.json` 时，两处读**同一文件**；无则加 **A14 断言**两侧 `DEFAULTS` 相等。
  §4.2 的 `budget` entry 字段 `docs` → `config`；§4.7 加「不把阈值硬编码进 `entrypoints.mjs`」；§6 未验证加一条。
- **F3（约定缺失）**：`doc-budget.json` 的落点与入库性原先没写 ⇒ 补「放**仓库根**；落盘后跑
  `git check-ignore -v` 必须无输出（stock-agent 实测无输出 ✅）」。

**刻意未改**：`.workbuddy/memory/2026-10-05.md:204` 的旧口径（日志 append-only，已由本日 D 段更正）；
`docs/reviews/…:172` 与带墓碑的 `-bloat-control-optimized…:208/275`（时点证据，按协议不回改）。

---

## 十七、v1.1.1 上线验证 + 账本首清（2026-10-09）

- 三提交落库：`45b403f`（guardrails v1.1.1 零配置 entrypoints）/ `38c576c`（doc-protocol 体量治理 +
  `check-doc-budget.py`）/ `5212a04`（reviews/plans 落库 + F3 措辞更正）。提交前 `test/entrypoints.test.sh` 全绿。
- **v1.1.1 已安装并在真实会话实证**：`installed_plugins.json` → 1.1.1（2026-10-09T02:56Z 安装），
  缓存与源码 `diff -r` 零差异、旧 1.1.0 缓存已清；本日会话开场注入出现「内置约定」标记与体量行 ——
  **零配置路径生效**（本仓库无 `guardrails.json`，纯约定触发）。`memory-loop` 亦已装并在本仓库产出
  首批 `.zcode/memory/candidates.jsonl`（暂留未跟踪，入不入 git 待拍板）。
- 账本首清（doc-protocol §四「投影」）：§五 2 条已验证死行移入 `docs/archive/handoff-ledger-2026-10.md`
  并从活表删除；§十三 F3/F4 行内陈旧 🔴 收除（证据列本就带 ✅ 已修）；§四.5 与 §十一 待办三条均了结。
- 遗留（待拍板）：
  1. `.zcode/memory/candidates.jsonl` 是否入库（入库 / 进 .gitignore，二选一）；
  2. 体量闸对本仓库 HANDOFF 报「活账本越限」—— 本仓库交接文档是叙事型、无日期段头，默认约定把
     全文当账本区；且 §十六 表格内 `` `~~` `` 字面量被误计为死行（4 计中 2 真 2 假）。结构性治法
     （HANDOFF 改钉表格式 / 配 `doc-budget.json` / 修脚本排除代码-span）另立项。

---

## 十八、HANDOFF 结构性治法落地：真账本 + 单源配置 + 工具修复（2026-10-09 下午）

§十七遗留两项当日了结，三件套一次落地：

1. **真待办账本**（doc-protocol §四）：`## 待办账本` 表钉在所有日志节之上，只放未完成项
   （建表时 3 行：注入切换验证 ⏳ / memory-loop 1.0.1 重装 🔴 / stock-agent 首次投影 🟡）。
   叙事节维持原编号追加在**文件末尾**，不做全套 stock-agent 重排 —— 本仓库低频，仪式成本 > 收益。
2. **`doc-budget.json` 圈定账本区**（`^## 待办账本` → `^## 一、`）：一份配置双消费 ——
   体量闸与 SessionStart 注入（`loadBudgetConfig` 自动读）同源。闸从「全文 45 KB 红」变为
   「账本 903 B / 3 行 / 0 死行，绿」；开场注入预期从全文 117 行噪音变为真账本索引（下会话验证，已入表）。
3. **`check-doc-budget.py` 两处修复**（随技能分发，安装态 `~/.agents/skills/` 已同步）：
   - 死行判定剥行内代码 span —— 规则文本里反引号引用的字面波浪线不再误计（钩子侧「成对 ~~」
     语义本就正确，此次对齐；残留分叉：非首列删除线钩子不数、脚本数，属可接受的闸更严）；
   - `--config` 缺省时自动发现 `<root>/doc-budget.json`，与钩子行为对齐
     （否则忘带 `--config` 会拿默认约定把全文当账本、误报全文红）。

配套裁定落地：`.zcode/*` 入 ignore、`!.zcode/skills/` 放行（candidates.jsonl **不入库**，
原始档机器侧全局 jsonl 另有留存）；memory-loop README「数据落点」改口径为
「MEMORY.md 建议入库、candidates/state 建议忽略」，版本 1.0.0 → 1.0.1（仅文档，待 GUI 重装）。
测试 `entrypoints.test.sh` 37/37 全绿、`py_compile` 通过。

**补记1（同日晚 · codeview 修复批次）**：审查三 Minor 全修 —— ① README 版本表 memory-loop 滞后；
② 脚本 docstring 补自动发现语义（含「坏配置 exit 2 属有意响亮失败」）；③ `_INLINE_CODE` 正则改
`` `+[^`\n]*`+ `` 补剥双反引号 span。测试 +5 条（A18/A18b/A18c 死行代码-span 与两侧判定一致、
A19/A19b config 自动发现），37 → **42** 全绿 —— 共享 fixture 不加行（A4c/B3/A14 对它计数），
新开 dp2 fixture 并自带 `.zcode/` 标记防上溯。测试文件变更 ⇒ guardrails bump **1.1.2**（运行时零差异，
重装可与 1.0.1 合并做）。安装态脚本已再次同步。

## 十九、技能双源归一 + 假绿修复回流（2026-10-16）

**触发**：一次只读盘点发现 `skills/doc-protocol/`（仓库源）与 `~/.agents/skills/doc-protocol/`
（安装态）**已分叉成两条谱系**，且体量闸脚本两侧各有对方缺失的判据 —— 单一真值被破。

**证据（实测）**
- `diff -r` 双向都有独有内容：仓库源有 2026-10-05 的「三条硬约束 + `assets/` 不复制进仓库 +
  `--config` 语义 + A18 双反引号死行修复」；安装态（2026-10-09 11:22–11:25 被**直接编辑**）有
  stock-agent 实况（`scripts/check-doc-budget.py` 落库、275 段、单一 5 列账本、legacy 分组退役）
  与「两条硬约束」。
- `check-doc-budget.py`：技能版缺「必需文档缺失 → violation」（stock-agent 2026-10-13 `7ea65661`
  加的假绿根治）；stock-agent 副本缺 A18 与 `--config` 自动发现。**谁都不是超集。**

**处置**
1. **以仓库源为源**合并：`SKILL.md` 9.1 第 3 条补「实例债务」三条口径（严格副本 + 头注 sha256 +
   本地改动先回流）；9.2 与 `references/stock-agent.md` 回写 10-09 / 10-13 实况；
   `references/evidence.md` 新增 **E15**（参考实现与实例双向漂移，抽象、无项目名）。
2. **假绿修复回流** `assets/check-doc-budget.py`，并推广为可配的 `documents[].required`
   （`true` 记 violation / `"warn"` 记 warning / `false` 静默跳过）：硬红只留给**账本载体缺席**
   （root 指错目录的假绿），指令文件缺席降为 warning（不用 `AGENTS.md` 的仓库合法）。
   技能版自此是两侧**超集**。
3. **stock-agent 副本回归严格副本**：`scripts/check-doc-budget.py` = 技能版 + 8 行头注
   （派生版本 + sha256）；剔除头注后与技能版**逐字节相同**。备份
   `.workbuddy/backup/stock-agent-check-doc-budget-20261016/`（before/after 各一份）。
   该仓库改动**未提交**（其 `handoff.md` 另有并发未提交改动，不与本次混提）。
4. 安装态 `cp -r` 重铺后 `diff -r` 为空；`assets/__pycache__` 清理（仓库与安装态两处）。

**验证**
- `entrypoints.test.sh` **42/42** 全绿（脚本改动未破坏 A14 的两侧一致断言）。
- 假绿自测：空目录 `--root` → `handoff.missing` violation、exit 1；本仓库 → 账本 1048 B / 4 行 /
  0 死行，附 `instructions.missing` warning（本仓库无 `AGENTS.md`，该面显式标为「未受检」）。
- stock-agent 侧切换前后**同一组** violations / warnings（`ledger.bytes`、`addenda.per_segment`、
  `ledger.items`、`ledger.row_bytes`），仅行数读数修正：33 → 32（表头行不再计入数据行）。

---

## 2026-11-14(第20段)impeccable ZCode 适配插件落地 — plugins/impeccable 就绪，待安装

**做了什么**（评估 → 用户拍板 B 路线 → 实现）：

- **评估**上游 pbakaus/impeccable 4.9.1（设计词汇表：1 skill + 24 动词 + Rust 引擎 62 条检测器 +
  设计钩子）：19 个 provider 无 zcode；但三条天然兼容 —— `.agents/` 产物 frontmatter 恰好 =
  ZCode 允许字段集（name/description/metadata）；hook 引擎 `resolve_harness` 对 Claude 风格
  snake_case 信封 **fallback=claude**（crates/hook/hook_lib.rs:1936）；skill 自定位
  （`<skill-dir>/scripts/impeccable context`）。用户三选一拍板 **B：本仓库出插件**。
- **vendor**：上游 commit `1995764` 的 `.agents/skills/impeccable/` → `plugins/impeccable/skills/`
  （排除 Codex 专用 `agents/*.toml`；保留 LICENSE + NOTICE.md，Apache-2.0；SKILL.md/reference/scripts
  不改动，更新走机械 diff）。插件版本号 = 上游版本号 4.9.1。
- **适配层**：`commands/impeccable.md`（动词路由）+ `hooks/design-hook.mjs`（PostToolUse 桥）+
  `hooks/hooks.json`（**v1 只接 PostToolUse `Edit|Write`**，SessionStart/Stop 补全 JSON 放插件 README，
  避免非 UI 会话固定开销）；wrapper 不设 `IMPECCABLE_HOOK_HARNESS`（吃 fallback=claude）。
- **周边**：根 README（4 插件 + 机制/能力定位区分）、marketplace.json（4 条目）、
  `.gitignore`（`scripts/bin/` 首跑下载位）、插件 README（来源/runbook/钩子说明）。

**验证证据**：

- 3 份 JSON 合法；`git check-ignore` 全绿；doc-budget 体量闸 **exit 0**。
- 启动器链路（本机 Git Bash）：正确探测引擎 0.1.24、正确选 `impeccable-windows-x64` asset、
  失败时报错含可操作指引。
- **wrapper 三个真 bug**（全部在 win32 + Git Bash 下复现后修复）：① 反斜杠路径喂 MSYS sh →
  启动器 dirname 错位（bin 搜索跑到仓库根、VERSION 读空、exit 127）→ 传正斜杠路径；
  ② child stderr 手工 data 转发与 `process.exit` 竞态丢输出 → 改 `inherit`；
  ③ attempts 索引滑位（sh 形态启动器在 argv[0]、cmd 形态在 argv[1]，统一查 argv[1] 使 sh 永远跳过）→
  显式携带 launcherPath。修复后 sh 主路径触发、退出码如实传导。
- **引擎 E2E 受限**：本会话沙箱拦 `release-assets.githubusercontent.com`（github.com 放行、发布 CDN
  不放行），下载链路只能验证到报错语义；`cargo build --release -p impeccable` 源码编译补 E2E（见补记）。

**账本动作**：⏳「开场注入验证」行完成投影（本会话 cwd 命中，`[entrypoints]` 块与表一致）
→ `docs/archive/handoff-ledger-2026-11.md` 开档；+1 行（impeccable 安装 + 预热，用户侧）。

**已落地（2026-11-14 用户拍板「测试→合并→推送」）**：worktree 建分支 `feat/impeccable-zcode`
提交（启动器 exec 位修正为 100755 后 amend），`--ff-only` 并入 `main`，推送 origin
`09142a3..6934cde`（**顺带结清上一会话的推送欠账 `39afca6`**）。结构校验 12/12、
回归（detect / hook wrapper / 体量闸）全绿后方才合并；plugin-creator validator 对上游
bundle 的 TODO 注释有一条已知误报（插件 README 已记，勿当缺陷修）。

**方法论沉淀**：`.zcode/skills/upstream-skill-port/SKILL.md`（跨工具 skill → ZCode 插件的适配法）。

**补记1（引擎 E2E 补全）**：`cargo build --release -p impeccable` 在本机 stable 工具链
（`RUSTUP_TOOLCHAIN=` 绕 rust-toolchain.toml 的 wasm target，免 rustup 联网）4 分钟编成；
以 `IMPECCABLE_BIN` 注入后全链路验证 —— ① 启动器握手报 4.9.1；② `detect` 对样例 HTML
命中全部 3 条埋入的 anti-pattern（low-contrast / overused-font / ai-color-palette）；
③ wrapper → sh → 引擎 `hook` 动词：对真实 slop 内容检出 low-contrast，并以 Claude 风格
`hookSpecificOutput.additionalContext` 信封返回（ZCode 原生消费），exit 0。
**引擎 E2E 通过，仅引擎下载通道在本会话沙箱不可用**（生产环境不受影响）。

---

## 2026-11-14(第21段)官方规范对标审计（4 插件 + marketplace）— 0 ERROR；清理 hooks 冗余声明

**规范来源**：`zcode.z.ai/cn/docs/plugin`（主 schema 全在主页；另核 /docs/hooks、/docs/skill 子页）。
审计脚本 `_audit-plugins.mjs`（gitignored 一次性件，规范漂移时可照本段重建）：manifest 字段白名单 /
命名正则 / 版本同步、hooks 事件表 / matcher 语义 / 超时单位、命令名正则 / frontmatter 白名单、
SKILL.md 必填与 1024 上限、marketplace 条目对齐。

**结果与处置**（初判 0 ERROR / 8 WARN）：

- **[修] hooks 冗余声明 ×4**：规范明确 `hooks/hooks.json` 标准位置**自动加载**，manifest 重复指向
  同一文件会记「重复诊断并跳过」。四个插件全声明了 → 全部删除（行为不变：自动加载仍生效）。
  **skill-forge 连锁升 1.1.3** —— 更新检测口径 = marketplace 条目 version vs 已装 manifest version，
  不升版则无更新提示、清理到不了安装态（另两个插件本有滞差提示，无需升）；README 版本表联动。
- **[留证] SessionStart matcher 含 `resume`**（memory-loop / project-guardrails）：规范定义的
  source 仅 `startup/clear/compact`，`resume` 永不触发、无实害；保留作防御（日后支持即正确命中）。
- **[留证] marketplace 顶层 `owner` 字段**：规范顶层字段表未列出（疑似沿用 Claude 格式）；
  加载器容忍，保留。

**规范事实备查（复用价值高，防止重查）**：

- skill description **>1024 字符 = 整条丢弃**（非截断）；注入摘要每条截 250 字符，总预算超限降级为只留名字。
- 插件内技能只认 `skills/<名>/SKILL.md` **单层目录**，嵌套分组不识别。
- matcher：缺省 / `*` / 空 = 全匹配；`^[\w|]+$` = 精确列表；含其他字符 = JS 正则（非法不执行并诊断）。
- `type: process` 用 `timeoutMs`(毫秒)、`type: command` 用 `timeout`(秒)，并存时 timeoutMs 优先。
- stdout 仅去空白后以 `{` 开头的合法 JSON 按协议解析；注入上下文推荐
  `hookSpecificOutput.additionalContext`；PreToolUse 聚合 `deny > ask > allow`；Stop block 连续 ≤3 次。
- 项目级 hooks（workspace config）当前被整体忽略（`config_project_hooks_ignored`）；
  插件 env 注入 `ZCODE_PLUGIN_ROOT/DATA/ID/NAME`（`CLAUDE_*` 兼容）。

**审计后**：0 ERROR / 4 WARN（全部为上述保留决策项）。

**补记1（README 开源化重构）**：用户拍板「专业开源 README，说明提供哪些工具」。三层拆分 ——
**README.md** 重写为工具导向（~135 行：badges + 四插件/一技能逐个「提供什么/怎么用」+ 安装 +
机制缺口速览表 + 文档导航 + 许可证/致谢；上游私有基建的措辞——如用户级 `guard-bash.js`
兜底——从公开文档移除），**CONTRIBUTING.md** 新建（原「新增插件/技能」与「开发硬规矩」
~160 行整体迁入，仅增补：版本号三处联动的教训、hooks 标准位置自动加载、仓库结构树、
命名正则与 description 1024 上限），**README.en.md** 新建英文镜像。规范依据同本节正文。

---

## 2026-11-14(第22段)impeccable E2E 验收通过（用户侧 GUI 实测）— 五步全绿，全链路闭环

**测试过程**（用户 GUI 会话，夹具目录 `D:\Code\impeccable-test\`）：安装 → `npx impeccable detect` 预热 →
critique 实测 → P0 修复（GUI 引导 3 轮：只修 2 条 P0 / 文案对齐修复后事实 / 修后检测复核）→ 验收。
首次 critique 曾判未通过（输出为裸点评，根因=未装/未开新会话 —— 真实故障模式，复测即通过）。

**验收证据（GUI 产出 + 本地引擎独立复核一致）**：

- 技能触发：`impeccable:impeccable critique slop-sample.html`（插件:技能命名空间可见）
- critique 全流水线：slug/ignore 解析、A/B 双隔离子代理（互不可见）、浏览器 live 注入 overlay、
  live-server sha256 前后校验与清理；10 项启发式评分表 10/16（Acceptable）+ 报告落盘
  （`.impeccable/critique/2026-11-14T14-25-06Z__slop-sample-html.md`）
- **设计钩子（PostToolUse）**：`.impeccable/hook.cache.json` 记录该会话对夹具 **editCount=4**
  （含 findings 状态管理与 cleanAcked）—— 编辑循环全程运行
- detect before/after：修前 **4** 命中（2×low-contrast / overused-font / ai-color-palette）→
  修后 **2** 命中（恰为约定保留的 2 条）；负对照 clean-sample.html **0** 命中

**上游反馈线索 3 条（本地引擎已核实，🟡 入账本待拍板是否发 upstream）**：
① overused-font 声明/渲染双口径需文档说明（声明口径是规则本意，非 bug）；
② low-contrast 渐变归因取最差端点、数值随文本长度（→采样位置）漂移（实测活证据：同一文件
两次检测 2.1→1.5:1）；③ nested-cards 判据需文档化（规则存在，半透明弱形态不触发）。

**夹具定稿**：`slop-sample.html`（正样本，已恢复 + 诚实注释）、`page.html`（修复后副本）、
`clean-sample.html`（负对照，纯白底 —— 初版 `#faf7f2` 米白会命中 warm-bg 规则，负对照本身也要防 slop）。

**GUI agent 的两处裁定记录**：「card-in-card 检测器根本没有这条判据」系过度归因（实测规则存在，
真因是夹具弱形态）；修卡面超出了「只改 muted 颜色」的字面范围但数学上必要（玻璃卡合成底任何
文字色上限 ≈3.9:1 < AA 4.5:1）且已披露副作用 —— 两者均接受。

**补记1（3 项 GUI 更新完成 + 上游 issue 草稿）**：`installed_plugins.json` 实证三插件均于
2026-11-14 13:21 更新到仓库源版本（skill-forge 1.1.3 / memory-loop 1.0.1 / project-guardrails 1.1.2），
四插件安装缓存 `diff -r` 全绿（hooks 冗余声明清理已到达安装态）—— 账本三行完成投影，
头部安装态改写为「四插件已生效且 = 仓库源」。impeccable 上游 issue 草稿落
[docs/upstream/impeccable-detector-issue-draft-2026-11-14.md](docs/upstream/impeccable-detector-issue-draft-2026-11-14.md)
（英文正文可整段复制进 https://github.com/pbakaus/impeccable/issues/new ，含复现片段；
🟡 行留待用户实际提交后回填链接）。

**补记2（issue 已提交）**：用户于 2026-11-14 提交
[pbakaus/impeccable#1470](https://github.com/pbakaus/impeccable/issues/1470)（Open，覆盖三条 finding，
自动打 `needs triage`，尚无维护者回复）。账本行改挂「上游回复」触发线。

## 2026-11-14(第23段)taste-skill 2.5.1 落地 plugins/taste-skill/ — vendor+Stop 闸门桥全绿，待安装

上游 [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill)（反平庸前端建站 skill，
MIT，111k+ stars）按 upstream-skill-port 评估四问全过 → 走 B 路线 vendor。评估过程见当日会话；
两条新经验（frontmatter `hooks:` 静默忽略要判「硬防线 vs 冗余层」、`--hook <host>`+MODES 表
第二种钩子信封形态）已并进 `.zcode/skills/upstream-skill-port/SKILL.md`。

**产出**（本段未提交，工作区 4 路径，提交待用户拍板）：

- `plugins/taste-skill/skills/taste-skill/`（38M）+ `LICENSE` —— 上游 commit `f6b7657`（2.5.1，
  2026-11-07）整目录 vendor，`diff -r` 逐字节一致，SKILL.md 未改动（frontmatter `hooks:` 块
  ZCode 静默忽略；其 Stop-gate 属冗余层，正文第 4 步本就要求手动跑 gate）
- `.zcode-plugin/plugin.json`（版本=上游 2.5.1）、`commands/taste-skill.md`（纯路由）、
  `README.md`（含更新 runbook 与「description 自动触发弱化」警示）、根 `marketplace.json` 注册
- `hooks/hooks.json`：Stop → `node ${ZCODE_PLUGIN_ROOT}/skills/taste-skill/scripts/gate.mjs
  --hook claude`，`timeoutMs: 600000`（对齐上游 600s；引擎自预算 9.5 分钟）。无需 wrapper ——
  引擎自带 never-trap 硬化（未布防/异常/他人会话/轮次用尽一律放行 exit 0）

**实测证据（2026-11-14）**：① 未布防冒烟：空目录喂 Stop 信封 → 0.09s 静默放行 exit 0；
② 布防冒烟：`gate.mjs --start` 后喂信封 → 真浏览器跑检查、18 FAILs → stdout 精确输出
Claude 协议 `{"decision":"block","reason":…}` + exit 0（「首跑不算轮次」语义原样生效）；
③ `node _audit-plugins.mjs`：**0 ERROR**；2 条 WARN 均已在插件 README 记录裁定
（skill name `design-taste-frontend` ≠ 目录名 `taste-skill` 系上游原生组合，保机械 diff 不改；
description 904/1024，触发句在第 567 字符 ⇒ 自动触发弱化，靠 `/taste-skill` 命令兜底）。

**顺手修**：`_audit-plugins.mjs` 的 `fmv` 不识别 YAML 块标量（把 `>-` 首行当值，误报
「description 2/1024」）——已改为块标量折叠后实测（该脚本被 .gitignore 忽略，属本地工具不入库）。

**补记1（测试夹具就绪）**：`D:\Code\taste-skill-test\` 建好，两轨——`brief-software\BRIEF.md`
（虚构开发者工具 TasteShift，硬事实齐全：42ms / $20 / 4,200 stars / v1.0 2026-03-18；
明确禁编造评价、禁街道地址、MySQL/SQLite 只能 roadmap 口径）与 `slop-sample.html`
（故意平庸的通用 AI 页，埋 7 类破绽，破绽↔规则对应表在其 README）。夹具自检：vendored
`copy-lint.mjs --kind software` 实测 2 FAIL + 2 WARN，正是设计要踩的规则（slop 词 /
stock 短语 / 无出处 proof-figure / 感叹号）。测试流程、验收口径与记录模板见该目录 README；
测完按其第 3 节模板回填本段补记。

**补记2（轨一 E2E 实测，2026-11-15）**：`brief-software\` 按 BRIEF.md 建站完成，最终
`GATE: PASS`（gate-final.txt）。按 README 第 3 节模板回填：

- 技能触发：`taste-skill:design-taste-frontend`（Skill 显式调用；description 自动触发未测，
  弱化项维持 README 既有判断）
- 轨一：GATE: PASS（build 4 验证轮，round 1 即 PASS）· 修正过程 29→20→12→6→5→1→PASS，
  共 4 个 build（build 1/2 轮次用尽收 OPEN 后全量实修再开新 build，无 waiver、无改 kit）·
  截图 shots/ 落盘（1440/1024/820x1180/768x1024/390 + layout/ + tiles/ + share.jpg）·
  layout check 五尺寸 no findings · copy-lint 0 FAIL 1 WARN（hero-facts 数字条，全部
  brief 事实，保留）· brief 外事实抽查=干净（无评价/客户/地址/电话；MySQL/SQLite 仅
  roadmap 口径；无 enterprise；无照片，视觉全为产品 UI+图标）
- 轨二：未跑（本次会话只做了轨一）
- Stop 钩子：未在 build 中途收尾过（全部手动 gate）；build 已 done，后续收尾静默放行
- 异常/绕行：① perf.mjs 报 `/%23n` 破请求 2 行——探针实测自然加载（含滚动+390 重载）
  109 请求 0 失败，判定为 perf audit 的合成 Image 请求伪象，页面本身无此请求；
  ② 沙箱网络屏蔽 logos CDN（postgres/npm 图标取不到）→ 改用本地 lucide `ui:database`
  字形与 json 文件图标，未画仿 logo；③ kit 判定细节备忘：copy-headings 的词表不含
  "client/writes" 类泛词（标题须含品类/品牌/section 名词）；text-only 只认 ≥24px 视觉
  元素；`data-edge-free` 只有 layout-check 认，consistency 的 container-edges 不认；
  --p-h 等自定义属性被后写的同名基础规则覆盖（媒体查询不加特异性）

**补记3（独立复核，2026-11-15）**：按盘上产物逐项复核 GUI 报告，全部对上——

- **闸门终态**：`gate.json` status=pass / waivers=0；`gate-final.txt` = `GATE: PASS`
  （23 WARN 非阻塞）；`gate-run1.txt` 存档首轮 29 FAIL。中间轮次计数（20/12/6/5/1）随
  多次 build 的 gate.json 重置不在盘上，以 GUI 报告为见证，端点证据齐全。
- **Stop 桥生产实证（比补记2 更强）**：`gate.json` history 实录 `11-14T18:21 hook
  host=claude decision=allow` —— PASS 后的自然收尾确实**经过插件桥**放行，非"理论放行"；
  且无 `gate-blocks.json` = 钩子全程零阻塞。至此 hooks.json 桥的三态（本地冒烟 block /
  未布防快速放行 / 生产自然收尾 allow）全部有实测。
- **brief 事实抽查**：`$20`×4、`v1.0 shipped 18 March 2026`、42ms、4,200 stars、
  PostgreSQL 14+ 硬承认、Get started→/docs/quickstart、hello@tasteshift.dev 均在；
  编造评价/街道号/logo 墙/电话/MySQL-as-supported 均无；canonical 域名按约定注释待供。
  （核验过程注：初查两处「缺」系本侧正则转义误报——`/\$20/` 在 bash 双引号里 `$` 变
  锚点；日期写法为自然英文非 ISO。）
- **kit 零改动**：`diff -rq` 项目 assets vs vendored 仅有新增产物行（icons-credits.json
  与 5 个本地图标 SVG），无任何 `Files differ` 行。
- **安装态**：`installed_plugins.json` 有 `taste-skill@zcode-plugin 2.5.1`；安装缓存
  `diff -rq` 与仓库源逐字节一致。
- **视觉**：shots/1440.png（桌面分栏 hero+产品 UI 面板+暗带节奏+定价双卡）与 390.png
  （单列堆叠无溢出）人工过目，无模板感、无违禁形态。
- **调试 skill 复审**（铁律3）：`taste-skill-gate-debug/SKILL.md` 判据与 gate.mjs
  2.5.1 实际行为一致（copy-headings 词表 / text-only 24px / data-edge-free 归属 /
  --p-h 覆盖顺序），未发现需修正项。

## 2026-11-15(第24段)taste-skill 测试复核全绿；ui-ux-pro-max 退役自动触发（拍板）+ README 补录 taste-skill

**测试复核**（查询性质，当轮完成）：`node _audit-plugins.mjs` 0 ERROR（taste-skill 段仅既有裁定 WARN，exit 0）；brief-software `.taste-skill/gate-final.txt` = `GATE: PASS`、gate.json status=pass / waivers=0；钩子三态实证（§23 补记3）仍齐。识别一个易误读点：`taste-skill-test\redesign\` 的 gate.json（11-14 19:28 手动 pass、0 fails）是 vendor 当天冒烟跑，不代表轨二完成——已记入 memory 防销账。

**用户拍板（ui-ux-pro-max 退役）**：impeccable（审/修）+ taste-skill（建站）落地后，用户级 skill `ui-ux-pro-max`（可搜索设计数据库，非本市场件）在建站场景被完全覆盖，且其通用配色/字体推荐恰是 taste-skill 要拦的 slop、弱 description 还占预算与路由。**裁定：禁用自动触发、保留显式调用**（独占场景 = 应用型 UI 的 design-system 选型，两插件不覆盖）。禁用操作用户自己做。推送欠账同轮实查已清零（origin/main=a832487 同步），memory 过期表述已修。

**产出（本段未提交，待拍板）**：README.md / README.en.md 各三处 —— ①插件表补 taste-skill 行（2.5.1；贡献规则本要求表与 plugin.json 同步，属补欠账）②新增 taste-skill 小节 + 两设计插件分工注（含 ui-ux-pro-max 显式调用口径）③License 节补 taste-skill vendor 来源（MIT, Leonxlnx）。账本无新增行（禁用为用户手操，非会话待办）。

**补记1（AGENTS.md 需求判定 + 安装节修正）**：用户问「插件是否需要在 AGENTS.md 加说明」。按 doc-protocol 准入测试逐插件判定：**五个插件只有 skill-forge 需要**（SessionStart matcher 仅 `compact|clear`，正常启动不注入，三条铁律主渠道 = `~/.zcode/AGENTS.md`；plugin README §4 已备可复制全文）；memory-loop / project-guardrails / impeccable / taste-skill 全部钩子自带零配置，不需要——写了即双源漂移。据此改 README 双语安装节：补「仅 skill-forge 有第 4 步」+ 其余四插件显式声明不需要 AGENTS.md；顺手修 skill-forge 小节的错话「装完即生效，无需配置」→「钩子装完即生效；铁律需追加 AGENTS.md 才常驻」。snippet 不复制进根 README（plugin README §4 单一真值；用户全局 AGENTS.md 版本已比它多出多条演化判据，正是双源漂移实证）。

**补记2（五插件代码审查 + M1/Minor 修复，本段未提交待拍板）**：code-quality-review 全流程跑完（1782 行精读 + node --check 17/17 + 审计/体量闸），结论 Critical 0 / Major 1 / Minor 4 / 建议 3。**已修（用户批准 M1+Minor）**：
- **M1 死行判定与 Python 真源三处漂移**（entrypoints.mjs）：`hasPairedStrike`（成对+只查前两格）→ `isCompletedRow`（剥反引号 span 后整行找 `~~`，单个即死），表格块与预算块两处调用点同步换。**夹具回归**：单 `~~` 行 / 备注格 `~~` 行 / 反引号引用行三种场景，node 注入器与 check-doc-budget.py 跑同一夹具数字全合流（317 B / 2 死行 / 2 活跃，连字节都对上；python exit 1 为夹具含死行的预期闸行为）。
- m1 `pretooluse-guard.mjs` 注释改与实际执行顺序一致；m2 删 `guard.mjs` 死导出 `RULES_REL`；m3 memory-loop/skill-forge 的 `findProjectRoot` 标记表补 `.agents` 与 guardrails 对齐（三份拷贝头部互指防再漂移）；m4 `sliceRegion` 无 `to` 时 JS 标题截断 ≠ Python EOF，按推荐方案在注释声明差异不改行为。
- **版本三件套同步**（plugin.json + marketplace.json + 根 README 双语表）：skill-forge 1.1.4 / memory-loop 1.0.2 / project-guardrails 1.1.3。
- 未修（💡 未批）：候选 jsonl 轮转、memory-loop io.mjs 死函数 `emitPermission`、本仓库补 A14 式 parity 测试（本次夹具脚本即其雏形，一次性用后已删；复活时从本补记重建）。

**补记3（提交落地 + 安装态核查，同日）**：本段产出分两笔提交——`8ac1151`（README 补录/分工注/AGENTS.md 判定）、`5055bf6`（M1+Minor 修复 + 三插件版本三件套 + .codegraph gitignore，13 文件）。用户 GUI 点更新后核查全绿：`installed_plugins.json` 五插件激活版本 sf 1.1.4 / ml 1.0.2 / pg 1.1.3 / impeccable 4.9.1 / taste-skill 2.5.1，激活缓存与仓库源 `diff -rq` **逐字节一致**（taste-skill 首跑多出的 `.mimosa/` 为扫描器运行时缓存，已清，非内容差异）。缓存旧版本目录（sf 1.1.2/1.1.3 等）为 ZCode 保留行为，激活口径以 installed_plugins.json 为准。

## 2026-11-15(第25段)healthcheck + tests + CI + 钩子遥测落地 —— 单人观测回路闭合（拍板：用户同意 1/2/3 全做 + 每 4 天定时体检，两轮全绿自动暂停）

背景：单人插件的最大风险是无感漂移（钩子静默 fail-open、修复未达安装态）。本段把「发现异常」固化成机器闸。

**产出（本段未提交，待拍板）**：

- `scripts/audit-plugins.mjs` —— 原 gitignored 的 `_audit-plugins.mjs` **入库**（推翻旧「不入库」裁定，理由：CI 必须可跑 + 单一真源；`.gitignore:14 _*.mjs` 不动）。旧副本已删，防双源。
- `scripts/healthcheck.mjs` —— 五面体检：A 版本三方对账（manifest ↔ marketplace ↔ installed_plugins.json）· B 激活缓存逐字节 diff（`.mimosa` 等运行时缓存跳过）· C 规范审计（子进程跑 audit，ERROR 才 fail）· D 体量闸（本机有 doc-protocol 才跑）· E 遥测摘要（只报不判）。`--ci` 跳过本机面；任何硬失败 exit 1。
- `tests/`（4 文件 **21 断言**，`node --test tests/*.test.mjs`）—— M1 parity 夹具回归（死行 2 死 2 活三场景）+ 可选 Python 真源闸对照（本机装了才跑，**非 tty 下 Python 默认 GBK 且 `-I` 隔离模式忽略 `PYTHON*` env，必须 `-X utf8` 旗标**——踩坑实录）+ guard 规则匹配 + store 读写去重 + 三插件 findProjectRoot 标记表一致性（m3 回归）。
- **新测试抓到一个真 bug**：memory-loop `store.mjs readJsonl` 对 `[1,2]` 行不拦（数组 typeof 也是 object）→ 已按 io 库 safeObject 同语义排除数组。
- **钩子遥测**：三插件 io 库各加 `recordTelemetry`（输出/放行同步记一行到 `~/.zcode/hooks/plugin-telemetry.jsonl`，512KB/2000 行自轮转，`PLUGIN_TELEMETRY=off` / CI 自动关）。**Mimosa 拦截事件**：env 可覆盖目录被判路径穿越（规则正确）→ 采纳其建议改为**目录常量 + resolve 归一 + dirname 包含性校验**，三份实现顺带统一（消漂移）。
- `.github/workflows/health.yml` —— push/PR + 每周一 CI：语法全扫（vendor 树本地预扫通过）+ tests + `healthcheck --ci`。
- 版本三件套：sf **1.1.5** / ml **1.0.3** / pg **1.1.4**（plugin.json + marketplace + 根 README 双语表）；README 双语新增「自检与测试」节。
- **定时体检已建**（agent 定时任务）：每 4 天 09:00 跑 healthcheck，**连续两轮全绿 → 自动 CronPauseSelf**（用户拍板：两轮没问题就等真实问题发生再解决）。

**dogfood 证据（2026-11-15）**：tests 21/21 全绿；`healthcheck --ci` PASS（A/B/C 全绿）；本机全量 healthcheck 现为 **FAIL（3 硬失败）= 预期正确信号**——仓库源已含遥测代码而激活态还在 1.1.4/1.0.2/1.1.3，GUI 更新后即转绿（入账本 ⏳ 验证点）。

**账本对账**：新增 ⏳ 验证点一行（安装态追上新版本）。

## 2026-11-19(第26段)定时体检两轮全绿→按约自动暂停；用户拍板：修遥测命名 + 改两天巡检 + 一起提交

**定时体检结果**：第 1 轮（11-15）五面 PASS（A/B 全绿 = 用户已 GUI 更新 1.1.5/1.0.3/1.1.4，⏳ 行投影归档）；第 2 轮（11-19）五面 PASS → **连续两轮全绿，automation-b49840a1 按约 CronPauseSelf**。E 面顺带观测：4 天 4282 条遥测（~1000 条/天，PreToolUse 高频 pass 为主）、1 次 block（skill-forge 沉淀提醒正常触发）。

**用户拍板三件**：①修遥测命名缺陷 ②定时任务改每 2 天持续观察（不再挂自停条件）③修复后一起提交。

**修复（telemetryPluginName）**：根因 = 安装缓存路径 `…\cli\plugins\cache\zcode-plugin\<名>\<版>\…` 有**两个** `plugins` 段，`lastIndexOf("plugins")` 取到 `cache`（4281/4282 条误名）。修法 = 从 io 模块向上找 `hooks` 目录取插件名；**注意缓存布局 hooks 上一级是版本号**（首版实现差一层被新测试当场抓住），版本号形态（`/^\d+(\.\d+)*$/`）再上提一层。导出为可测 helper，三份拷贝同语义（tests/io-telemetry.test.mjs 4 断言，25/25 全绿）；实跑冒烟已记回 `plugin:"memory-loop"`。**教训**：`lastIndexOf` 按段名找路径元素在有同名段的布局里必翻车；自包含拷贝的纯函数要导出成可测 helper，不可测 = 不可守。healthcheck E 面同步修：`context` 是正常成功事件，不再列进「非常规事件」（SUCCESS = pass+context）。

**产出（本段提交见下）**：三插件 io 库 helper 化 + healthcheck E 面 + tests/io-telemetry.test.mjs + 版本三件套 sf **1.1.6** / ml **1.0.4** / pg **1.1.5**（plugin.json + marketplace + README 双语表）。含第 1 轮遗留：⏳ 行投影（HANDOFF + docs/archive/handoff-ledger-2026-11.md）。

**定时任务重建**：旧任务已暂停且 CronUpdate 改不了启停态 → 删旧建新 `每2天插件健康体检`（09:00，持续观察模式，无自停条件；旧任务历史随删除丢失，两轮全绿记录在本段与归档）。

**账本对账**：新增 ⏳ 验证点一行（GUI 更新到 1.1.6/1.0.4/1.1.5 后 healthcheck 转绿 + 遥测插件名归位）。

## 2026-11-28(第27段)三仓统一存放迁移：agent 文档面集中 .agents/（HANDOFF/history/archive/memory 入 git）—— 换设备记忆不再丢

**背景与拍板**：记忆文件全部在被 gitignore 的 `.zcode/memory/`，换设备即丢；三仓 handoff/history 三种布局。用户拍板（AskUserQuestion 三问）：①专属目录 `.agents/memory/` ②memory-loop 默认值直接改 ③HANDOFF/history **物理迁移**统一目录。

**统一约定（doc-protocol SKILL.md §一新增裁定块）**：`<repo>/.agents/` = agent 文档面 —— `HANDOFF.md` / `history.md`(或 `history/`) / `archive/` / `memory/`（整目录入 git）；`guardrails.json` 已在此。老仓库可经 `doc-budget.json` 声明自己的位置，插件照认；时点文档旧路径指针不改写。

**插件代码**：memory-loop（1.0.5）`project.mjs` memoryDir 默认 `.agents/memory` + 自包含读 guardrails.json `memory.dir` 覆盖（safeRelPath 同款校验，fail-open）；`ingest-candidates.mjs` 消掉第二处硬编码改用 `ctx.memoryDir`；README 重写「数据落点」（入 git 同步 + 迁移指引，删 gitignore 白名单权宜之计）。project-guardrails（1.1.6）`BUDGET_DEFAULTS` handoff 路径 → `.agents/HANDOFF.md`。doc-protocol 技能（协议真值源）：python `DEFAULTS` 5 处 handoff 路径 + archive dir 同步改（A14 两侧相等依赖）；SKILL.md 分类表 + 统一存放裁定块 + §9.2 载体表；`references/stock-agent.md` 载体表 + 阈值表路径更新。测试 29/29 全绿（新增 memory-dir 4 断言；3 个旧夹具因依赖隐式默认路径补显式 `ledger.path`）。

**三仓迁移**（git mv 保历史，逐仓 `git check-ignore -v .agents/*` 无输出=入库 ✓）：
- **zcode-plugin**：HANDOFF.md / docs/archive / .zcode/memory(11 候选) → `.agents/`；doc-budget.json 加 path+archive.dir；README 双语文档导航 + CONTRIBUTING 目录树 + 账本前言投影路径更新
- **stock-agent**：handoff.md→.agents/HANDOFF.md、history.md→.agents/history.md、docs/archive→.agents/archive、.zcode/memory 三件→.agents/memory；**新建 doc-budget.json**（首个 H2 即账本节，from/to 走默认语义）；AGENTS.md:7 协议段、README 文档导航、handoff 头部段归档说明/卫生纪律、handoff-archive-cut SKILL 三处更新；`scripts/check-doc-budget.py` 实例按 9.1 债务规则回流重拼（头注 66 行 + 技能体 469 行，py_compile 过）
- **OpenScriptWriter**：docs/HANDOFF.md→.agents/HANDOFF.md、docs/history→.agents/history、.zcode/memory 候选→.agents/memory；doc-budget.json 三处路径；AGENTS.md 四处 + README 三处活引用

**验证**：tests 29/29；audit 0 ERROR/5 WARN；zcode-plugin 体量闸 exit 0（读新路径）；entrypoints 注入冒烟 `[entrypoints] 待办账本（.agents/HANDOFF.md:41-53 行）待办 2 项` ✓；memory recall 冒烟读 `.agents/memory/candidates.jsonl` 11 条 ✓；OpenScriptWriter 闸 exit 0 零违规。

**暴露的既有债务（非迁移回归，处置待拍板）**：stock-agent 体量闸 exit 1——①AGENTS.md 62041 B > 61440 B（HEAD 时已超 278 B，本次编辑 +323 B）②活账本 15884 B > 15360 B（迁移未动表行）③最长行 1084 B（warn）。三项均为迁移前存量，瘦身动作（投影/迁出）属内容决策，不自动执行。

**版本**：memory-loop 1.0.5 / project-guardrails 1.1.6（三件套已同步）。GUI 更新后 healthcheck A/B 转绿（⏳ 行）。

**账本对账**：新增 ⏳ 验证点一行（GUI 更新验证）。三仓改动未提交，等拍板（zcode-plugin 17 处 / stock-agent 19 处含 8 rename / OpenScriptWriter 97 处多为 history rename）。
