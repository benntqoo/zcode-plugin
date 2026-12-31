# HANDOFF — zcode-plugin 市场

> **先读**：规则 → 根 `AGENTS.md`；里程碑 → `.agents/history.md`；文档协议 → 用户级 `doc-protocol` 技能。
> 本文件只有两部分：**待办账本**（未完成项，唯一账本）+ **按日期追加的日志段**（新段加在文件末尾）。
> 早期主题式章节（一～十九）已归档到 `.agents/archive/handoff-topic-sections-2026-10.md`。

## 待办账本

> 唯一账本（doc-protocol §四）：只放未完成项，完成即投影到 `.agents/archive/handoff-ledger-<YYYY-MM>.md`
> 并删除本表行；新日志段（`## YYYY-MM-DD(第N段)…`）追加在**文件末尾**，不插本表之前。
> 账本区由根 `doc-budget.json` 圈定（`^## 待办账本` → 首个日期段标题），体量闸与开场注入同源。

| 状态 | 事项 | 来源段 | 下一步 / 触发线 / 验证日期 | 备注 |
|---|---|---|---|---|
| 🔴 待办 | Mimosa 提交门禁的收尾姿态（技术侧已查清并调好，见第 49 段）：提示能缩小不能根除 —— callgraph 动态派发是结构性缺口 | 49 | 用户二选一：保留缩码后的提示（默认），或设 `MIMOSA_NO_GIT_GATE=1` 关门禁 | 策略文件已调好、误报清零；诊断与策略语义见技能 `mimosa-gate-diagnostics` |
| 🔴 待办 | 体检加一面看远端 CI 最近一次结果：`main` 的 CI 红了一夜没人发现，本地体检与定时任务都不看远端 | 46 | 用 `gh run list --json`（GitHub 的 API 通）；`--ci` 模式、没有 `gh` 或连不上时跳过 | 第 46 段 |
| 🔴 待办 | 验证子 agent 路由在新会话生效：让它审一次最近提交，看是否并行派 `standards-reviewer` + `spec-reviewer` 而不是自己动手 | 48 | 不奏效就查：全局 AGENTS.md 是否注入、清单行的 description 是否已换成触发式 | 三层修复见第 48 段；第 50 段已将路由片段落至 `~/.zcode/AGENTS.md` |
| 🔴 待办 | A4/S8：评估加 `.gitattributes`（`* text=auto eol=lf`）或体检 B/F 面按 LF 归一化比对，消除 Windows CRLF 伪红 | 50 | 另立任务评估并由 owner 拍板取舍 | 同消 `subagents.test.mjs:43` 恒红 |
| 🔴 待办 | A5：评估体检 F/D 面对「自研技能仓内有源、本机未装」报可见失败或 warning（而非静默跳过），并查 `doc-protocol` 缺失根因 | 50 | 另立小任务评估；重开触发线 = 任一自研技能安装态消失 | 第 50 段已重装恢复 |
| 🟡 挂起 | S4：`jtstudio-code-review` description 后 4 个短语触发词落在 250 字元清单窗口外，决定是否前移 | 50 | 触发=拥有者拍板（核心词均在窗口内、自动触发正常；不动也可） | 见审查报告 `ZCODE_REVIEW_261230_plugin_update.md` S4 |
| ⏳ 验证点 | Phase 1 Antigravity 新会话实机验收（SessionStart injectSteps 注入＋阴性对照＋memory-add 写 inbox） | 51 | 2026-12-31 R1-R10 修后开新 Antigravity 会话逐项实测 | 见 `docs/review/ZCODE_REVIEW_261231_phase1_installer.md` §3.9 |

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
[docs/upstream/impeccable-detector-issue-draft-2026-11-14.md](../docs/upstream/impeccable-detector-issue-draft-2026-11-14.md)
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


## 2026-11-28(第28段)交接文档按协议三分 + 修复 /memory-loop 命令失效 —— HANDOFF 收口为账本+日志段，AGENTS.md/history.md 建立

**触发**：用户查看 HANDOFF 与 candidates.jsonl 的内容与格式，提出交接文档应聚焦「跨会话待办」、完成项进 history、深查走 git。核对实物后确认协议本身不用改，是本仓 HANDOFF 没按协议长。

**发现一（现役 bug）**：上一轮迁移把钩子的记忆目录改到 `.agents/memory/`，但 `/memory-loop` **命令文件**仍读写 `.zcode/memory/` —— 钩子写进去的候选命令一条也读不到，蒸馏静默失效，且安装态 1.0.5 正带着这个问题。根因是路径同时存在于钩子代码与命令 markdown 两处。

**发现二（本仓文档面欠账）**：HANDOFF 1096 行里约 770 行是 10 月上旬的主题式章节（一～十九），与后半的日期段两套写法并存；含 5 条删除线死行的「四、待办」是平行账本；文件头陈述的插件数量与版本号均已过期。

**修复（插件）**：`memory-loop/hooks/lib/project.mjs` 增加 CLI 入口（`status` / `commit`），路径、`memory.dir` 覆盖、游标文件名只在钩子模块定义；`commands/memory-loop.md` 重写为只调该 CLI，不再出现任何写死路径。`commands/guardrails.md` 三处过时（含「完成行成对 `~~`」的旧语义）同步修正。测试 +5（34/34），含「命令与钩子解析出同一目录」的不变量。版本 ml **1.0.6** / pg **1.1.7**。

**本仓文档三分**（用户三项拍板：规则按现行代码重写 / 运维事实只留现行入口 / 第 20～27 段原位保留）：
- **规则 → 根 `AGENTS.md`（新建）**：只收「不读会做错事」的。旧文中已被推翻的表述按现行代码写——`findProjectRoot` 现为三标记（含 `.agents`）、记忆目录现为 `.agents/memory`、完成行现为整行单个 `~~`、candidates 现为入 git。
- **里程碑 → `.agents/history.md`（新建）**：7 条战役级结论，提交锚点逐个 `git log` 核实存在。
- **叙事 → `.agents/archive/handoff-topic-sections-2026-10.md`**：一～十九节 + 旧文件头逐字归档。

**迁移方法与验证**：一次性脚本（`_probe/migrate-handoff.mjs`，用后即删）内嵌守恒断言，先 `DRY=1` 干跑再落盘；另写独立验证脚本拿备份原件对账，10/10 通过——原件每行都有归宿、仅 2 行设计内的导航文字被改写、第 20～27 段与账本表逐字不变。

**迁移中拦下的真实故障**：`doc-budget.json` 的账本区 `to` 原为 `^## 一、`，「一、」节归档后该正则再也匹配不到，账本区会一路吃到文件尾（实测 770 行）。干跑预览暴露后改为省略 `to` 走默认日期段正则。**配置变更与归档必须同一笔落地**——单独先改配置会立刻红（实测复现）。

**结果**：HANDOFF **1096 → 306 行**（86576 → 33310 B）；账本区 14 行 3 活跃 0 死行；python 闸 exit 0 零 violation 零 warning；开场注入正确列出 3 项待办。账本并回旧文里唯一仍有效的待办（原生 Project Memory 二选一），原 ⏳ 行（ml 1.0.5 / pg 1.1.6）因激活口径已达标而移出活表。（更正于 11-29：当时只删了活表行，**没有**往冷层追加投影；行于 11-29 补录，见第 29 段。）

**关于 candidates.jsonl 格式**：字段 `{ts, session_id, cwd, signals, summary, ingestedAt}` 合理，不改。`summary` 是上游钩子机械截取的回复开头而非事实条目，信噪比很低（stock-agent 274 条候选蒸馏出 3 条新事实）——这是上游钩子的产出特性，靠蒸馏步骤人工筛，不在本仓范围。

**账本对账**：新增 🟡 1 行（原生 Project Memory 二选一，并回归档）+ ⏳ 1 行（ml 1.0.6 / pg 1.1.7 GUI 更新验证）；原 ⏳（1.0.5/1.1.6）移出活表，冷层投影行 11-29 补录。


## 2026-11-29(第29段)归档目录改名落地，并清偿 11-28 迁移的六处遗留 —— 体检扩到八面

**起因**：用户裁定 OpenScriptWriter 的 `.agents/history/` 名字用错（装的是归档物，不是里程碑史），要求全改并提交。动手后沿藤摸瓜，查出 11-28 统一存放迁移留下的六处遗留——全部出自上一轮我自己的操作：

1. **技能分发源与安装态分叉**：协议修订只落在安装态 `~/.agents/skills/doc-protocol/`，仓库源 `skills/doc-protocol/` 停在 10-16。照 README 重装会把默认路径退回旧值。
2. **python 默认路径漏改三处**：交接文档路径在 `DEFAULTS` 里写了四处，11-28 的批量替换匹配串带着 documents 那一处的缩进，只命中了它；`ledger` / `addenda` / `segmentHeader` 仍指向根目录 `handoff.md`。路径上没有文件时这三项检查静默跳过而闸报绿——补记、段头两检从 11-28 起实际没在跑。当时的输出里写着 `"exists": false`，我只看了 violations。
3. **协议正文两处漏改 + 一个错误口径**：§四 / §五 的归档路径仍是 `docs/archive/`；分类表把 `history/` 目录写成里程碑史的合法形态（为迁就 OpenScriptWriter 的 `docs/history/` 开的口子，正是这次撞名的来源）。
4. **5 处真·相对链接指空**：本仓 2 处、OpenScriptWriter 3 处。前两轮扫描只找路径「记号」，没查 Markdown 链接目标（按文件所在目录解析）。
5. **钩子回归套件自 11-28 起是红的**：`plugins/project-guardrails/test/entrypoints.test.sh` 的夹具停在根目录 `handoff.md`，10 条直接红；A14（钩子与 python 数值一致）5 条里 4 条空对空假绿，B5 空转。它没接进任何例行检查，还写死了机器路径。另更正一个旧说法：这套测试一直在本仓插件目录里，不在 stock-agent。
6. **stock-agent 的派生实例带着第 2 条的缺陷**，且头注的派生版本与 sha256 停在 10-16、缺编码声明行与一个 import——它从来不是「技能版 + 头注」的严格副本。

**处置**：

- **技能**（`d901bc5`）：三处默认值补齐；新增 `enabled: false`（`addenda` / `segmentHeader` / `archive` 可显式关闭）；人读摘要新增 `[未检]` / `[已关闭]` 行；SKILL.md 改口径（里程碑史为单文件、不建 `history/` 目录、归档路径、9.3「分发源与安装态逐字节一致」）；evidence 追加 E9 复发记录与 E16、E17。仓库源与安装态四个文件 sha256 一致。
- **OpenScriptWriter**：`c9e7baa` 断链修复（补 11-28 的漏）+ `9e82a39` 目录改名 `.agents/archive/`——92 个文件 rename、36 处引用、`.gitignore` 与三个 `.rs` 文件注释里的路径、归档说明、`doc-budget.json`（`archive.dir` 与两检显式关闭）。注释改动过了 `cargo check --all-targets`；三文件 rustfmt 差异数与 HEAD 相同。未新建里程碑史文件：该仓的决策档案 `docs/14-decision-log.md` 已承担此职责。
- **stock-agent**（`cdbb016d`）：实例重新派生（567 行 = 技能版 559 + 头注 8，去掉头注逐字节相同）+ 第 452 段。闸 exit 0；补记检查恢复后 107 段零越限；段头检查恢复后多 1 条既有警告（跨日段头写作日期区间，迁移前已在）。
- **插件修复**（`4ca191d`）：见第 28 段，本段落库。
- **守卫**（`d901bc5`，每条对应上面的一次故障，均做过变异检验）：`tests/skill-parity.test.mjs`（对带 bug 的旧版跑必红）；bash 套件修复到 42/42 并去掉机器路径、测试不写遥测；`scripts/check-md-links.mjs`；体检新增 F 技能分发源↔安装态、G 回归测试、H 文档链接，D 面的 `[未检]` 判失败；CI 接入 bash 套件；`AGENTS.md` 补三条规则。

**验证**：`node --test` 39 条、bash 套件 42 条、审计 0 ERROR、体量闸 exit 0、`healthcheck --ci` PASS。本机 healthcheck 仅 A、B 两面因 ml 1.0.6 / pg 1.1.7 待 GUI 更新而红（预期）。

**更正**：第 28 段曾称原 ⏳ 行（1.0.5/1.1.6）「已投影」，实际当时只删了活表行、没往冷层追加；行已于本段补录，并如实注明当时只核实了激活口径。

**遗留（入账本）**：`doc-budget.json` 的派生节路径不跟随交接文档——仓库只声明 `documents[].path` 时，账本 / 补记 / 段头检查与钩子的零配置注入都不会跟过去。目前三个仓都没踩到（都显式声明或用默认），暂以 README 说明兜底。

**账本对账**：新增 🔴 1 行（派生节路径继承）；⏳（ml 1.0.6 / pg 1.1.7）保留；补录 11-28 ⏳ 的冷层投影行。

**补记1（记忆候选调研，同日）**：用户要求对照 mem0、Supermemory 等项目，确认 `candidates.jsonl` 真实存放的数据格式与内容有没有问题。只读审计 + 查官方文档 / 源码 / 论文，未改任何代码。

- **实测**（三仓共 511 条、约 490 KB，0 坏行）：`summary` 是回复前 400 字符压平后的开头——zcode-plugin 11 条、OpenScriptWriter 69 条、stock-agent 431 条里，被截在半句的分别占 100% / 95% / 93%。产出比：stock-agent 274 条候选蒸出 3 条事实，另两仓从未蒸馏。去重在实践中有效（无重复、无指纹碰撞）。两处疑似密钥样式经字符结构核对是误报（一处是接口文档示例网址，一处是解释性文字）。
- **字段与生命周期**：无 schema 版本；`cwd` 是机器相关的绝对路径；`session_id` 跨设备无意义；没有来源（提交号 / 文件）；只增不减（全局源 582 条，其中约 70 条属于没有消费方的项目）；开场每次全量读一遍候选文件。
- **对照结论**：成熟项目存的都是**提取出的事实**（由模型或 agent 自己写），原文只作可追溯的来源单独保存（Zep 的 episodes、Supermemory 的 chunks），没有一家存「回复开头」。mem0 新版改成只追加 + 检索时排序，并在文档里明说「原样存入会产生重复」——那正是候选文件现在的模式。Letta Code 的 MemFS 把长期记忆放进属于 agent 的 git 仓库（根目录文件常驻上下文、子目录按需加载），与本项目「记忆随 git 同步」方向一致。官方 MCP 记忆服务同样是 JSONL 文件，但每次整文件原子重写、带锁、有上限。
- **判断**：蒸馏层（MEMORY.md）方向没问题；候选层是薄弱环节——抓什么（回复开头）、怎么抓（关键词命中）、怎么收尾（从不清理）三处都要改，且不该在公开仓里入库。
- **本机现存的 agentmemory**（`~/.agentmemory/standalone.json`，129 条）自 10-11 起未再更新，无一条被修订过，28 条开头是进度 / 断点字样——机器本地、不同步，实际已停用。

**账本对账**：新增 🔴 2 行（公开仓原始候选入库、候选格式重做）。

**补记2（记忆候选改制落地，同日）**：用户就补记 1 的判断拍了三项——原始候选不提交，但换环境不能影响开发，若会则区分公开 / 私有仓；候选改为 agent 自己写事实；存量候选蒸馏。

- **换环境的评估**：旧设计下不提交没有影响——候选是回复片段，新环境少一份低信噪比的原料而已。改制后反过来：候选本身就是事实，不入 git 就等于「某台机器上写了、还没蒸馏的事实」换机即丢，而且只能在那台机器上蒸。所以确有影响，按仓库可见性分流：**公开仓**（本仓）收件箱与旧版产物都不入库，只提交蒸馏后的 `MEMORY.md`；**私有仓**（stock-agent、OpenScriptWriter）`.agents/memory/` 整目录入库。
- **memory-loop 1.1.0**：取消自动抓取——Stop 钩子的 ingest 连文件一起删除，用户级上游钩子 `~/.zcode/hooks/stop-memory.js` 置 `DISABLED`（文件保留，可回滚）。`/memory-add` 把一条事实写进 `.agents/memory/inbox/<sha256 前 16 位>.json`，一条一个文件（跨设备无合并冲突），字段 `type` / `fact` / `evidence` / `files` / `ts`；同 id 重复提交只补缺失的 evidence 与 files，不覆盖。`/memory-loop`：`status` → `pending` → 逐条判 → 写 `MEMORY.md` → `clear-inbox`。开场注入 = `MEMORY.md` + 待蒸馏条数 + 一行「收尾时写事实」的提示。两条命令原先留 `<本插件根>` 占位，等于让模型去猜缓存目录（可能挑到旧版本），改为从安装注册表 `installed_plugins.json` 取激活版本路径。测试 45 条，逮到两个真 bug（重复提交覆盖原记录、清空后目录没删）。
- **存量蒸馏**（三仓未蒸馏的候选逐条读完，候选项再对文档核实）：stock-agent 157 → 4 条事实（含 2 条指针）+ 1 条用户偏好；OpenScriptWriter 69 → `MEMORY.md` 建档；本仓 11 → 0 条，全是回复开头。旧 `candidates.jsonl` / `state.json` 三仓出库。
- **过渡期防护**：安装态还是 ml 1.0.6，旧 Stop 钩子会继续往三仓生成旧版文件——两个私有仓的 `.gitignore` 补上这两个文件名，避免被 `git add -A` 带进库。
- **顺手修的**：链接检查扫到 stock-agent 退役墓碑 `REFACTOR_PROGRESS.md` 的三条去向链接指空（两条是 11-28 迁移造成的，一条自 09-11 起即失效），已改指新位置；同仓 `docs/architecture/` 内 47 条跨子目录链接指空属既有债务，已入该仓账本。
- **验证**：tests 45 / bash 套件 42 / 审计 0 ERROR / `healthcheck --ci` PASS；三仓体量闸 exit 0（stock-agent `AGENTS.md` 贴上限）；链接：本仓 43 个全通、OpenScriptWriter 75 个全通。本机 healthcheck 的 A、B 两面因 ml 1.1.0 待 GUI 更新而红（预期）。
- **遗留**：
  1. **提交历史里的原始候选**。本仓 11 条在未推送的 `2e32ca5` 里，一推就进公开仓历史；stock-agent 431 条在未推送的 `88ff58e0` 里（私有远端）；OpenScriptWriter 69 条已随 `01b649d` 推送（私有远端）。现在抹掉还来得及——改写未推送的本地提交（本仓 4 个、stock-agent 2 个），文档里的提交锚点要跟着换。内容经审计无密钥值、无用户目录路径，是否改写待拍板。
  2. GUI 更新到 ml 1.1.0 之前，`/memory-add` 命令不存在（⏳ 行）。
  3. ZCode 自带的项目记忆 `~/.zcode/cli/memories/` 仍是机器本地，不在这次范围内。

**账本对账**：🔴 2 行落冷层；⏳ 行改为 ml 1.1.0，pg 1.1.7 的达成单独投影一行。三仓改动未提交，等拍板。

**补记3（GUI 更新验证与提交，同日稍晚）**：用户在 GUI 更新插件后要求提交本仓与 stock-agent。

- **ml 1.1.0 验收**：healthcheck 八面全绿（A 面激活 1.1.0，B 面安装缓存与仓库源逐字节一致）。用安装态副本在临时项目里跑通全链：`add` → `pending` 列出 → SessionStart 注入「收件箱有 1 条待蒸馏」与收尾提示 → `clear-inbox` 清空。开场那一项是直接调用安装态钩子脚本验证的（与 SessionStart 同一代码路径），本会话开场已带新版提示行。⏳ 行落冷层。
- **旧版文件没有被重新生成**：三仓 `.agents/memory/` 下都只剩 `MEMORY.md`（本仓连它也还没有），没有 `candidates.jsonl` / `state.json` 残留。
- **提交**：`b74ab1d` 改制本体、`b81a909` Mimosa 技能、本文所在的书账一笔；stock-agent `f0e8f8e7`；OpenScriptWriter 的改动仍在工作区（用户未点名）。均未推送。
- **未了**：补记 2 遗留第 1 项（未推送提交历史里的原始候选）用户未表态，未做改写，入账本 🟡；提交仍未推送，要抹还来得及。
- Mimosa 提交门照例报 taste-skill 上游 `build.js:1366` 的既有中危——已裁定项，与本次改动无关。

**账本对账**：⏳ 行落冷层；新增 🟡 1 行（未推送提交历史里的原始候选）。

## 2026-11-29(第30段)README 对齐代码现状 —— 根 README 一处会误导使用的示例错误，两个插件 README 落后代码

**起因**：用户要求更新 README，保持与最新代码状态一致。逐份对照代码核实（钩子配置、命令文件、守卫模块、CI 工作流），不只看措辞。

**会误导使用的错误（根 README 双语）**：project-guardrails 的示例把规则字段写成 `"decision"`，代码只认 `action`（`guard.mjs` 的 `loadGuardrails`：其它值一律忽略）——照抄示例，规则静默失效。已改，并加了一句提醒。

**根 README 其余过时处**：

- 体检「七面」→ 八面（缺文档链接一面）；CI 只写了「每周一」，实际每次 push / PR 也跑，跑的是单测 + 钩子回归套件 + CI 模式体检。
- 安装步骤写「其余四个插件不需要往 AGENTS.md 写任何说明」，与 memory-loop 现在的做法矛盾（三个仓的 AGENTS.md 都有「收尾写事实」一行）——改成「唯一可选项」。
- 命令与配置：`/guardrails` 的三种用法、`memory.dir`、项目根的三个标记、账本载体的默认位置。
- 文档导航表补 `AGENTS.md` 与 `.agents/history.md`；贡献节的版本规则改成四处。

**插件 README**：

- project-guardrails（1.1.7 → 1.1.8）：默认载体还写着根目录 `handoff.md`（11-28 起是 `.agents/HANDOFF.md`）；死行判定还写着「成对 `~~` + 只查前两格」（11-15 起与 Python 同语义）；「已知限制」称「没在真实会话里跑过」——开场索引其实一直在跑，如实改写成「哪部分验证过、哪部分没有」；体量示例换成本仓的真实输出；补 `memory.dir` 与遥测两节。
- skill-forge（1.1.6 → 1.1.7）：README 里的仓库路径、用户目录、一次性备份文件名都是作者本机的，公开仓的文档不该带这些，改成通用写法；项目根标记补 `.agents`；「与 memory 的分工」指向 memory-loop。
- memory-loop / impeccable / taste-skill 的 README 核对后没改。

**顺带**：CONTRIBUTING 的目录树补 `scripts/`、`tests/`、CI、项目技能与 `doc-budget.json`，版本规则改四处，SessionStart 的 source 补 `resume`（官方 guide 列四种）；`skills/README.md` 补「安全钩子拦 `cp` 时用重放同步」与 description 的 1024 上限。

**协议技能**（分发源与安装态同步，`diff` 无输出）：统一存放裁定里的「整目录入 git」加了例外——公开仓的候选收件箱不入库（第 29 段的拍板），`evidence.md` 追加 E18。

**没动的**：impeccable / taste-skill 的 re-vendor runbook 写「三处版本号对齐」，漏了根 README 的两张表。已入账本 🟡，下次 re-vendor 一并修。

**验证**：tests 45 / bash 套件 42 / 审计 0 ERROR / `healthcheck --ci` PASS / 相对链接 48 个全通 / 技能分发源 = 安装态。本机 healthcheck 的 A、B 两面各红两条（pg 1.1.8、sf 1.1.7 待 GUI 更新），预期。

**账本对账**：新增 ⏳ 1 行（pg 1.1.8 / sf 1.1.7 的 GUI 更新验证）与 🟡 1 行（两份 runbook 的版本处数）。改动未提交。

## 2026-11-30(第31段)未推送历史里的原始候选已抹除 —— 7 个本地提交改写后推送

**用户拍板**：`939ab76` 起的未推送提交历史里带着 11 条原始候选，抹除后再推送。

**做法**：不需要强推——推送前 fetch 核实远端 `origin/main` 仍停在 `f1c0326`，那 7 个提交从未上过远端，本地重建后就是普通快进。从旧到新逐个重建提交：

- 树 = 原树去掉 `.agents/memory/candidates.jsonl`（它只存在于前 4 个提交）；
- 作者、提交者、时间戳原样；
- 提交说明与仓库文档里对这 7 个提交的引用，换成重建到那一步已知的新哈希（文档只动本文件、`history.md`、`AGENTS.md`；冷层账本是追加型，没动）。

一次性脚本先干跑、校验通过再落盘。旧链留在本地分支 `backup/pre-scrub-20261130`，不进远端。

**新旧哈希对照**：

| 旧 | 新 |
|---|---|
| `939ab76` | `2e32ca5` |
| `b6726a4` | `4ca191d` |
| `742c070` | `d901bc5` |
| `40369df` | `b11823d` |
| `bb25d30` | `b74ab1d` |
| `aad1930` | `b81a909` |
| `66148f7` | `bf1e970` |

**校验**：新历史里候选文件零出现；拿原文件 11 条记录的 28 个原文片段（回复开头与会话号）在每个提交里全文搜索，零命中——同一搜索在旧链上命中 4 个提交，正是含该文件的那 4 个；每个新提交与原提交的差异只有候选文件与锚点行（锚点行遮掉哈希后逐行相同）；三份文档与全部提交说明里旧哈希零残留；新旧链顶端的树只差锚点行；工作区的未提交改动前后一致。

**读旧说明与旧日志时注意**：改写前的文字里，凡以「历史里带着候选文件」为前提的陈述，说的都是改写前的事实——提交说明 `b74ab1d`（「原始候选还随…进了本仓的 git」「已入库的 candidates.jsonl 出库」）与 `bf1e970`（「账本新增 🟡：未推送的提交历史里仍带原始候选」）、第 29 段补记 2 的遗留第 1 项、冷层账本 11-29 那行的「未了」。这些文字按原样保留，本段是它们的后记。

**范围外**：stock-agent 未推送的 `88ff58e0` 起同样带原始候选（私有远端），用户未点名，没动。

**方法沉淀**：项目技能 `.zcode/skills/history-scrub-unpushed/`（动手前的三项核实、逐个重建的做法、带对照组的校验、书账单独提交、踩过的四个坑）。

**后续（同日）**：stock-agent 由用户选择直接推送，不做抹除——推送前只读扫描了那 431 条：无密钥、无私网地址、无个人信息，几处命中都是误报（解释某个 token 是什么的文字、政府网站链接里的哈希、本机预览地址）。本地备份分支 `backup/pre-scrub-20261130` 也由用户删除。

**账本对账**：🟡「未推送的提交历史里仍带原始候选」落冷层。

## 2026-11-30(第32段)设计插件收敛 —— impeccable 升 4.12.0 + 钩子预过滤，taste-skill 移出市场

**起因**：用户问两个设计插件是否臃肿、Google 的 modern-web-guidance 能否替代。评估结论（数字为本轮实测）：
taste-skill 占本仓跟踪字节的 93%，重量来自离线素材库与必读手册，在本仓删不动；impeccable 克制
（入口 12.8 KB，按需加载）；modern-web-guidance 是「Web 平台实现」维度而不是审美，且 description 写着
MANDATORY、每次调用要联网——不装成 skill，需要时用它的 CLI。两个审美插件的规则互相抵触（图标、明暗、
胶囊按钮各一条），同一次建站只能加载一个。用户三项全选，以下为落地记录。

**做了什么**：

- **impeccable 4.9.1 → 4.12.0**：上游 tag `skill-v4.12.0`（commit `e8bb443`）。21 个文件有改动、新增
  `reference/degraded/motion-reviewer.md`、无删除；`NOTICE.md` 同步，`LICENSE` 未变；仍排除 Codex 专用的
  `agents/`。启动器只加了反斜杠路径解析、下载报错与暂存文件清理，钩子协议不变（`resolve_harness` 的
  fallback 仍是 `claude`，hook 仍只提醒不拦截）。检测器规则数两版相同（`detect --list-rules`）。
- **引擎 0.1.24 → 0.1.32**（skill 的 `scripts/VERSION` 钉死）：经 Release Assets API 取发布件
  （`gh release download`），放入 `~/.impeccable/bin/0.1.32/`；sha256 与发布值、与 skill 内
  `engine-checksums.txt` 三方一致，启动器首跑校验并打 `.verified` 戳。旧 0.1.24 留给尚未更新的安装态。
- **钩子预过滤**：`hooks/lib/hook-core.mjs` 承载决策，入口 `design-hook.mjs` 只负责接线。否认表只收
  引擎永远不扫的类型（文档 / 数据 / 非界面源码 / 二进制），其余一律启动引擎；取路径的字段与顺序同
  引擎的 `resolveTargetFiles`。`tests/impeccable-hook.test.mjs` 留了与上游 `ALLOWED_EXTS` 的对照。
- **taste-skill 移出**：删 `plugins/taste-skill/`（删前核实 1636 个跟踪文件无本地改动、无未跟踪文件）、
  `marketplace.json` 条目、根 README 双语的小节与 License、`AGENTS.md` 的 vendored 规则。
- **顺带的订正**（都是与代码不符的旧说法）：impeccable 插件 README 的 re-vendor runbook「三处版本号」
  改成四处并改为按 tag 取件；钩子退出码语义（旧文写「任何失败退出 0」，代码是如实传导）；「上游支持
  19 个工具」改为不落数字。`scripts/healthcheck.mjs` 的 B 面容得下「已安装但市场里已移除」。

**验证证据**：

- 上游文件逐字节：仓库里的 65 个（skill 63 个 + `LICENSE` + `NOTICE.md`）`git hash-object --no-filters`
  与上游树的 sha 全等。
- `node --test tests/*.test.mjs` 58 条全过（新增 13 条）；`entrypoints.test.sh` 42 条全过；
  `healthcheck --ci` PASS；本机 healthcheck 的 C–H 全绿，3 条硬失败都是 GUI 操作前的预期信号（账本 ⏳）。
- 预过滤实测（仓库源的 wrapper，各 3 次）：非界面文件 167 → 95 ms；界面文件照常进引擎并出 findings。
- 插件校验器只剩已记录的上游误报（live-browser.js 自带的 TODO）；相对链接全部可达；新文件没有被忽略。

**踩到的坑**（做法已进技能，这里只留事实）：

- 否认表首版把 `.split(' ')` 接在拼接表达式末尾——它只作用于最后一个字面量，结果成了一组单个字符，
  等于什么都不拦。单测 3 条红、实测耗时没降，两路同时抓到。
- 本机 `github.com` 直连超时 / 连接重置（`git clone`、WebFetch 都不通），`api.github.com`、`codeload`、
  发布 CDN、npm 可达——上游产物因此走 Git Data API 逐个取 blob。
- Mimosa 把只读的 `sed -n <源码文件>` 当成写源码，同一条命令里的其它源码路径一起连坐。
- 体检 B 面对着「已装未卸」的插件直接 `scandir` 抛 ENOENT，C–H 全没跑——移除插件必踩，已修。
- 账本原「taste-skill 轨二」行指向的夹具目录 `D:\Code\taste-skill-test\` 已不存在。

**方法沉淀**：`.zcode/skills/upstream-skill-port/`（量常驻成本、API 取件、预过滤用否认表、移除插件的
动作清单）、`.zcode/skills/mimosa-guarded-edits/`（`sed -n` 误拦）。里程碑结论蒸馏进 `history.md`。

**账本对账**：「taste-skill 轨二」「re-vendor runbook 三处版本号」两行投影冷层并删除（前者因插件移出
而失效，后者已修）；新增 ⏳ 1 行（impeccable 4.12.0 的 GUI 更新 + taste-skill 卸载）。

**提交**：本段写入时用户没有要求提交，全部改动留在工作区；此前的 4 笔未推送提交是上一段遗留，以 git 实查为准。

**补记1（同日，GUI 更新与卸载完成）**：用户在 GUI 里更新了 impeccable、卸载了 taste-skill。实查：
`installed_plugins.json` 激活 impeccable 4.12.0 = manifest = marketplace，taste-skill 已不在列表；
healthcheck 八面全绿（退出码 0）；安装态的 wrapper 对非界面文件约 95 ms、对界面文件走引擎
（`engine-probe` 返回 0.1.32）。账本 ⏳ 投影冷层后删除。

原想留一项「预过滤在真实会话里生效」的验证点，实测找不到可用的观测标记，没有入表（验证不了的
验证点是伪待办）：ZCode 日志只逐次记录 PreToolUse 钩子（`hook.run.allowed`），PostToolUse 不记录；
引擎被唤醒也不留逐次痕迹（`hook-claims` 是进程级的临时文件，会被清理——让引擎直接处理一次 `.md`
编辑，前后文件数不变）。支持它会生效的依据有三条：CONTRIBUTING 记的信封「snake_case 与 camelCase
双写」；`tool_input` 就是工具入参，而 Edit / Write 的入参名是 `file_path`；第 22 段的 GUI 实测里
引擎从真实信封取到过路径，wrapper 读的是同一个字段。要在真实会话里观测，得给这个钩子加遥测，
那会带出「只改适配层怎么 bump 版本」的问题——没做，等用户定。

同轮核对文档：根 README 双语的测试说明补上预过滤一项；CONTRIBUTING 新增「移除一个插件」一节。

定时体检任务（automation-61893339）的提示词改了两处：第 ④ 条原先写死了「等更新的是 memory-loop、
project-guardrails」（2026-11-19 的状态），改为按账本 ⏳ 验证点判断；第 ③ 条列入「体检中途崩溃」与
「B 面报已安装但市场里已移除」。调度没动（每 2 天 09:00）。实查上次运行是 11-27，下次 12-01。

ZCode 保留的旧缓存（`cache/…/impeccable/4.9.1`）与旧引擎 `~/.impeccable/bin/0.1.24` 不再被引用，没有删。

**补记2（同日，按用户要求提交）**：落在新分支 `feat/design-plugins-converge`——会话当时在 `main` 上，
分支去向用户没有选，按默认先开分支；`main` 仍停在 `06e5220`，并入只需快进。三笔：
`081767d` feat(impeccable)，4.12.0 + 钩子预过滤，根 README 双语与 `marketplace.json` 只含与 impeccable
相关的改动；`a127787` chore(plugins)，taste-skill 移出市场，含 healthcheck 的 B 面、`AGENTS.md`、
CONTRIBUTING；书账与两个技能随本补记在第三笔里，并带上此前未提交的账本投影
（pg 1.1.8 / sf 1.1.7 的 GUI 更新验证）。提交前体检全绿（单测 58、钩子套件 42、CI 模式 PASS）。
提交时没有推送（用户只要求提交）。

## 2026-11-30(第33段)正式使用前的深度审查 —— 六项修复落地，四个插件全部 bump，待 GUI 更新

**起因**：用户要求深度 review 插件能否在环境中正式使用。结论是可以用、无阻塞项，同时列出 9 条 Minor；
用户指定修 m2 → m1 → m6 → m3/m5 → m4，并追加两项拍板（见下）。审查侧的实证：四个插件的安装态与仓库源
逐字节一致，本会话 7 个钩子全部注册；vendored 的 63 个文件按 blob SHA 与上游 `e8bb443` 相等；引擎 0.1.32 的
sha256 与钉住值一致；近 3 天日志里 project-guardrails 的 PreToolUse 跑了 2628 次、零失败。

**做了什么**：

- **m2 审计误报**：`scripts/audit-plugins.mjs` 的 SessionStart source 白名单漏了 `resume`（官方 guide 列了四种），
  每次体检凭空多 3 条 WARN。补上后是 `0 ERROR / 1 WARN`。
- **m1 启动路径的说法与事实不符**：三处文档写 Windows「走 Git Bash 的 `sh`」。实测钩子进程继承的是桌面应用的
  持久 PATH（本机没有 `sh.exe`），impeccable 实际靠 `cmd.exe` 回退在跑；在 Git Bash 里手跑，验证的是另一条
  分支。根 README 双语、插件 README、wrapper 注释、runbook 第 7 步全部改对。
- **m6 入口兜底**：五个入口脚本（guardrails 两个、memory-loop 一个、skill-forge 两个）包上顶层 try/catch，
  库函数意外抛错时退化为放行，不再以 exit 1 丢掉当次输出。
- **m3 / m5 账本索引**：`⏳` 行的日期认 `YYYY-MM-DD`（原先只认 `MM-DD`，`2026-11-01` 还会先撞上非法的
  `26-11` 而被判成无日期）；`from` 写成正则时，终止层级改从命中的标题行取（原先退化成任意标题即止，
  挂在 `###` 下的账本行一条都注入不了）。
- **m4 分叉如实化**：`ledger.to` 为空时钩子止于同级标题、Python 闸读到文件末尾。没有改任何一侧的语义，
  只把注释里不成立的「与 Python 一致」改对，并加守卫测试钉住这个分叉。

**两项拍板**（用户，本段）：

- **impeccable 只动适配层时版本进 patch 位**：4.12.0 → 4.12.1。原约定「插件版本号 = 上游版本号」与根
  AGENTS.md「插件目录内任何改动都 bump」相抵。新口径写进插件 README「来源与版本」和 `upstream-skill-port`
  三.2：跟随上游，只动适配层时进 patch 位，上游日后出到同名 patch 版时插件再进一位。
- **skill-forge 的两个入口一并包上**（1.1.7 → 1.1.8），四个插件的入口从此同构。

**验证证据**：

- `node --test tests/*.test.mjs` 74 条全过（新增 16 条）；`entrypoints.test.sh` 42 条全过；`healthcheck --ci`
  PASS；本机 healthcheck 的 8 处硬失败全是 GUI 更新前的预期信号（账本 🔴）。
- 兜底测试带变异证据（`tests/hook-fail-open.test.mjs`）：五个入口临时还原到 HEAD 后，对照组 5 条仍过，
  故障组 5 条全部以 exit 1 变红；恢复后全过。故障用 `--import` 预载补丁注入，并断言「故障确实被触发」，
  防夹具没走到时空对空假绿。
- `stop-skill-nudge.js` 新增的目录校验另测四种情形（绝对路径 / 相对路径 / 含 `..` / 未给）；去掉 `..`
  检查的变异会让它变红。
- 第 32 段留下的两个问题在此结清。**真实会话的观测标记找到了**：用 Write 写一个带渐变文字的探针 CSS，
  工具结果里出现引擎的 `PostToolUse:Write hook additional context`（报 `gradient-text`），项目的
  `.impeccable/hook.cache.json` 同时多出本会话的条目——预过滤与钩子在真实会话里生效得到验证。
  「只改适配层怎么 bump」见上面的拍板。

**踩到的坑**（做法已进技能，这里只留事实）：

- 钩子进程的 PATH 不等于 Bash 工具的 PATH（`upstream-skill-port` 五节首条）。
- Mimosa 拦下对 `stop-skill-nudge.js` 的整文件 Write，被标的是没改过的旧代码；改成带显式校验的写法后
  通过（`mimosa-guarded-edits`）。
- 给内置模块打补丁要做在默认导出上：`import()` 返回的命名空间是只读的，赋值不生效。

**没修、没验证**：m7–m9 入账本；`context[]` 注入与 `rules[]` 的 deny/ask 仍只有单元测试覆盖（插件 README
的已知限制里已记）。

**同轮同步的文档**：根 README 双语（安装要求、测试说明、插件表）、三个插件的 README、CONTRIBUTING 的
钩子规矩、两个项目技能。

**账本对账**：无完成项。新增 🔴 2 行（四个插件的 GUI 更新、审查遗留 m7–m9）、🟡 2 行（否认表的前提待证实、
`ledger.to` 为空的语义待定）。

**提交**：本段写入时用户没有要求提交；第 34 段验收通过后用户要求提交，改动分三笔——代码与配套文档
`a81ce02`、技能 `fd4f775`、书账另起一笔。

**补记1（同日，上游 issue 有回应）**：用户给出 #1470 的链接，账本 🟡「impeccable 上游 issue 跟进」的触发线
（上游回复）已满足。实查：issue 仍 open、标 `needs triage`、零评论；2026-11-27 上游把它指派给
`abdulwahabone`，对方开了 PR [#1687](https://github.com/pbakaus/impeccable/pull/1687) 并于当日并入 `next`
（+5 行，只动 `docs/CLI-CONTRACT.md`，写明文件扫描与 URL 扫描对 overused-font / 渐变对比度 / nested-cards
三条规则的读法不同；不含检测逻辑改动；PR 正文写 `Fixes #1470`）。默认分支是 `main`，`next` 领先它 44 个
提交——issue 要等 `next` 落到 `main` 才会自动关闭，不需要我们动手。那份文档是上游仓库根目录的文件，
不在本插件 vendor 的 `.agents/skills/impeccable/` 里，所以插件没有改动：现在没有，`next` 落地后也没有。

**口径更正（第 22 段「上游反馈线索」）**：三条请求（补文档）上游都办了，但对方在 `next` 构建（引擎 0.1.31）
上复跑后订正了我们两处推断——

- ① overused-font：「声明 / 渲染双口径」成立（文件扫描看声明，URL 扫描看实际渲染），但第 22 段拿到的
  「浏览器端不报」另有原因：URL 扫描要求至少 20 个采样文本元素，当时的夹具只有约 1 个，先被这条下限
  压掉了，不能当作双口径的证据。
- ② low-contrast：「同一文件两次检测 2.1→1.5:1」不是采样点随文本长度漂移——文件扫描取渐变最差端点，
  数值不随文案变；2.1:1 来自当时的旧引擎 0.1.24。会随几何变化的是 URL 扫描（文本框内取 15 点报最差）。
- ③ nested-cards：判据与第 22 段的观察一致——内层需要有边框或阴影，只有圆角加半透明底不算；padding 和
  实底都不是判据。静态引擎只在完整页面上跑这条。

**账本对账**：🟡「impeccable 上游 issue 跟进」投影冷层后删除——上游没有要求我们回复或拆分。

**补记2（同日，用户拍板）**：不在上游 issue 下留言；按用户要求在 impeccable 插件 README「设计钩子」一节
加一行指针，指向 PR #1687 并点明编辑钩子走的是文件扫描口径。4.12.1 当时还没装，这行并进 4.12.1，不再进位。

## 2026-11-30(第34段)四个插件 GUI 更新后的验收 —— 全部生效，账本行结清

**起因**：用户在 GUI 里更新了四个插件（sf 1.1.8 / ml 1.1.1 / pg 1.1.9 / impeccable 4.12.1），要求测试验证。
账本 🔴 行的验证线是「healthcheck 八面全绿 + 新会话顶部仍见三段钩子注入」，两条都满足；本轮在此之外
补了安装态直调和真实会话探针。验收法沉淀在 `.zcode/skills/plugin-update-acceptance/SKILL.md`。

**验证证据**（四层）：

- **体检**：`node scripts/healthcheck.mjs` 八面全绿。A 面四个插件 manifest = marketplace = 激活；
  B 面安装缓存与仓库源逐字节一致；C 面 0 ERROR / 1 WARN。
- **ZCode 日志**（`~/.zcode/cli/log/zcode-2026-11-30.jsonl`，按激活清单的 `updatedAt` 切开）：插件解析
  事件发生在更新之后（hookCount 14、diagnosticCount 0）；`hook.session_start_context.resolved` 为 `written`；
  本会话开头逐条数过一次，project-guardrails 的 PreToolUse 放行条数与发出的工具调用数一一对应；
  没有 `hook.run.failed`。
- **安装态直调**（入口取自激活 `installPath`，遥测关闭；三个不入库的一次性脚本，共 68 条断言全过）：
  五入口的对照组都走到目标代码，故障组全部 exit 0、空输出，标记文件证明异常确实被触发；
  `stop-skill-nudge` 状态目录四情形；guardrails 的 ask / deny / 不命中 / 跨工具 / `context[]` 注入 / 坏配置放行；
  账本索引的两处修复（ISO 日期、`from` 正则的终止层级），外加一条区分性用例——去年的 ISO 日期按它自己的
  年份算过期天数，旧实现会把它判成无日期；impeccable 的两条启动分支（`sh` 主路径、`cmd.exe` 回退）
  都由引擎报出 `gradient-text`。
- **真实会话探针**：
  - guardrails 的 **deny**：临时规则 + 哨兵命令，工具结果是 `[guardrails] <理由>`、命令没有执行；
    删规则后哨兵放行，工作区无残留。第 33 段「`rules[]` 命中只有单元测试覆盖」从此对 deny 不再成立。
  - impeccable 的 **PostToolUse**：Write 带渐变文字的探针 CSS，工具结果里出现引擎的
    `PostToolUse:Write hook additional context`（报 `gradient-text`）。引擎给出的命令里带着
    `impeccable\4.12.1\…\impeccable.cmd`——版本（4.12.1 安装态）和分支（`.cmd` = `cmd.exe` 回退）一并得证。
    `.impeccable/hook.cache.json` 多出本会话的条目。
  - 持久 PATH 复核：注册表 User + Machine 共 29 个有效目录，没有任何 `sh` 启动器（第 33 段 m1 的结论成立）。

**环境事实**（做法已进技能，这里只留事实）：

- ZCode 的 `zcode-*.jsonl` **不记 deny，也不记 PostToolUse 钩子的运行**。被拒的那次调用只有其它钩子的放行行、
  没有 `tool.call.started`；impeccable 回了话也没有 PostToolUse 行。用日志核验钩子时，「零失败」只覆盖放行与
  失败两类事件。日志落盘有约一分钟的延迟。
- Mimosa 会把 heredoc 喂给解释器的内联脚本当成「用 Bash 写源码」——正文里带源码文件名就连坐
  （形态已补进 `mimosa-guarded-edits`）。

**没验证**：Stop 钩子与 compact 重注入在真实会话里没有触发条件，`context[]` 注入要带规则文件开新会话，
`ask` 会打断用户——这四样只有直调覆盖。`project-guardrails` README「已知限制」里对应的措辞已过时一半，
并入账本的「审查遗留」行，留到下次动该插件时一起改（要 bump）。

**范围外发现**（不是本仓事项，未入表，已告知用户）：官方插件 jev-decisions 的 MCP server 当天每个会话都
起不来——`npx -y @jkudish/jev-mcp@0.10.0` 报缓存目录 `%LOCALAPPDATA%\npm-cache\_npx\fa1b8922fa7a57b7`
缺 `package.json`（目录里只有 `node_modules`）。与本仓四个插件无关。

**账本对账**：🔴「四个插件在 GUI 里更新并开新会话」投影冷层后删除。「审查遗留三条小项」改为四条，
并入上面那条 README 措辞。无新增行。

**提交**：本段写入时用户没有要求提交；随后用户要求提交，改动分三笔——代码与配套文档 `a81ce02`、
技能 `fd4f775`、书账（本文件与冷层投影）另起一笔。

**补记1（同日，用户要求修复）**：jev-decisions 的 MCP server 已修好。根因与上面「范围外发现」里写的不同，
以这里为准——不是单个条目「损坏」，是两份 npm 共用一个 npx 缓存：`D:\Env\nodejs` 自带 10.9.2，
`AppData\Roaming\npm` 是 11.8.0，两者的 `_npx/<hash>` 是同一个目录。ZCode 启动 MCP 时解析到后一份
（npm debug 日志首行可证），它在「包已在缓存树里、无需安装」之后仍去读条目顶层的 `package.json` 打
`_npx` 标记，而旧布局条目没有这个文件，于是 ENOENT，且不自愈（`libnpmexec/lib/index.js` 的
`PackageJson.load`）。按天统计，日志保留的七天里 jev 每个会话都失败、从未成功。

- **修法**：删 `_npx/fa1b8922fa7a57b7` 这一个条目，用 `AppData\Roaming\npm\npx.cmd`（ZCode 实际调用的那份）
  预热并做 MCP 握手。首次 4.1 s（触发重装），二次 1.0 s——二次走的才是原先崩的「已安装」路径。两次都拿到
  `jev-mcp 0.10.0`、11 个 `jev_*` 工具。重建的条目落在同一个 hash 目录，带顶层 `package.json` 与 bin shim。
- **没做的**：ZCode 在会话创建时连接 MCP，当前会话不会重连。「ZCode 里连上了」要下一个新会话才算数，入账本 ⏳。
- **使用前提**：`TYPESAFE_API_KEY` 没有配置（`config.json` 与插件数据目录里都没有，只看了键在不在）。
  server 启动不依赖它，但调用工具时需要——按 jev-mcp 的 README，缺 key 是在调用时报告（未实测）。
- **同病的旧条目**：`_npx` 下还有 28 个条目没有顶层 `package.json`，没动；清不清由用户定。
- 排查法沉淀在 `.zcode/skills/npx-mcp-startup-failure/SKILL.md`。

**账本对账**：新增 ⏳「新会话里 jev-decisions 的 MCP 连上」。

## 2026-11-30(第35段)doc-budget.json 的派生节跟随交接文档 —— 三项「未检」的假绿修掉，pg 1.1.10 待 GUI 更新

**起因**：用户要求先提交，再修账本里第 29 段留下的那条——仓库只声明 `documents[].path` 时，账本 / 补记 / 段头
三检与钩子的零配置注入都不跟到交接文档的新位置。三个仓目前都没踩到（都显式声明或用默认位置）。

**根因与修法**：三节的默认 `path` 各写死一份交接文档路径（与 `documents` 同值，共四处）。仓库覆盖 `documents[]`
是整列表替换，没人动另外三节，它们仍指向默认位置——文件不在就 `exists: false` 静默跳过。改成**只写一处 + 哨兵**：
交接文档路径只在 `documents` 的 handoff 条目里；三节 `path` 缺省 `None`（钩子侧 `null`）= 跟随交接文档，显式写字符串
才另指文件；解析放在合并之后、消费之前（`run()` 开头、`loadBudgetConfig` 末尾），且不改入参。不用「合并后等于默认值
就改成跟随」，是因为合并后的配置分不清默认值和用户显式写的同一个值，两者在该不该跟随上正好相反。
附带修掉一个缺陷：`path` 写成 `null` 时 Python 闸原本直接崩。设计依据追加为 doc-protocol 的 evidence E19。

**验证证据**（同一个验证脚本修前修后各跑一遍，六个用例；脚本不入库）：

- **只声明 `documents` 的 handoff 路径**（第 29 段的用例 D）：修前三节全「未检」、exit 0、钩子不注入——夹具里
  明明有 1 个死行、补记超限、1 个坏段头；修后三节都落在 `docs/HANDOFF.md` 上，报出 `ledger.completed_rows`、
  `addenda.per_segment` 与段头警告，exit 1；钩子注入 `docs/HANDOFF.md:3-9 行`，死行数两侧同为 1。
- **显式 `ledger.path`**：账本仍读显式指定的那一本（死行 0，没被跟随覆盖），补记 / 段头跟着交接文档走。
- **`path: null` 与只给 `ledger.maxBytes`**：修前分别是崩溃与三项未检，修后与第一例相同。
- **无配置文件、`documents` 里没有 handoff 条目**：行为不变（前者照常，后者回退默认位置）。
- **回归**：`node --test` 79 条、bash 套件 50 条（新增 A20 一组）全过；技能分发源与安装态四个文件逐字节一致。
- **变异检验**：把提交前的脚本与钩子导出到临时目录，用**新**测试跑——4 条红（跟随行为 3 条、默认值形态 1 条）。
  没红的 2 条是反方向的守卫（显式值不被覆盖、没有 handoff 条目时回退默认），对旧代码绿是对的。
  这套「修前基线 + 三类用例 + 变异检验」的做法沉淀在 `.zcode/skills/regression-proof/SKILL.md`。

**同步改动**：pg 版本号四处到 1.1.10；doc-protocol 的 SKILL.md（体量闸加「派生节跟随交接文档」）与 evidence（E19）
两侧同轮；插件 README 的零配置一节、根 README 双语的零配置一句、`AGENTS.md` 的 `BUDGET_DEFAULTS` 条目
（「写了四处」不再成立，换成「只写一处、三节保持哨兵」）。插件 README「已知限制」里「`rules[]` 命中未在真实会话
验证」顺带改对（`deny` 已在第 34 段验过），正好在本笔 bump 的范围内，审查遗留小项由四条回到三条。

**stock-agent**：技能真源改了，派生实例按规则向下重派生——`scripts/check-doc-budget.py` 用 Edit 重放五处、
更新头注的派生版本与 sha256，与技能版的差异只有 8 行头注。该仓 `doc-budget.json` 显式写着同一路径，闸的输出
重派生前后逐字节相同（exit 0，两条既有 warning，四节都已检）。那边的书账是该仓的第四百六十段。

**没验证**：真实会话里的注入。三个仓的交接文档都在默认位置，注入内容与旧版本没有差别，无从观测；「跟随」
只有直调覆盖（验证脚本与两套回归）。GUI 更新后用安装态钩子对一个交接文档放在 `docs/` 的夹具直调，入账本当验证线。

**踩到的坑**（只留事实）：

- 写测试夹具时发现：覆盖 `documents` 是整列表替换，只写 `id` / `path` 会把阈值一起丢掉（体量块随之不再报行数）。
  这与本次修复直接相关——挪交接文档位置的人正好会这么写。已在 doc-protocol 的体量闸说明与插件 README 里注明；
  合并逻辑本身没改（改它是另一项行为变更）。
- 导出旧版做变异检验时，命令文本里带 `.py` 路径又接了管道，被 Mimosa 连坐；改成按目录导出（已补进
  `mimosa-guarded-edits`）。

**账本对账**：🔴「doc-budget.json 派生节路径不跟随交接文档」投影冷层后删除；「审查遗留四条小项」回到三条；
新增 🔴「project-guardrails 1.1.10 在 GUI 里更新并验证」。

**提交**：本段写入时修复的改动都还在工作区；随后用户要求提交 —— 代码与配套文档 `348cf89`、技能 `f3cd777`，
书账另起一笔。

**补记1（同日，用户点名）**：审查遗留的三条小项（第 33 段的 m7–m9）做完。

- **Node 版本要求**：根 README 双语的安装要求补上 **Node ≥ 22.7**。依据是 `CONTRIBUTING` 那句话背后的原因 ——
  skill-forge 的两个钩子是 `.js` 文件却用 ESM 语法、目录里没有 `package.json`，要靠 Node 22.7 起默认开启的模块语法
  探测才能跑（[22.7.0 发布说明](https://nodejs.org/en/blog/release/v22.7.0)）。实测坐实：加
  `--no-experimental-detect-module` 后 `session-skill-rules.js` 以 exit 1 失败（Failed to load the ES module…
  use the .mjs extension），另两个插件的 `.mjs` 钩子照常。仓库自己的代码没用到更新版本才有的 API。
  根治办法（把那两个钩子改成 `.mjs`）没做。
- **ignore 命令换写**：impeccable 插件 README「设计钩子」加一段。引擎在 Windows 上给的命令是 PowerShell 语法
  （`& '…\impeccable.cmd' …`），照抄在 Git Bash 是 `syntax error near unexpected token '&'`、在 cmd 是 `此时不应有 &`。
  结论：**去掉开头的 `& `，其余原样**。临时目录里实测带值与文件级两种命令 × cmd / PowerShell / Git Bash（反斜杠
  路径原样、改正斜杠、换 sh 启动器、加 `sh ` 前缀）都能写入，配置除时间戳外逐字段相同。过程中纠正了自己两处：
  ① `gradient-text` 没有可提取的值，要用 `"*" --file`，我起初把缓存里的标识当成了值；② 我一开始也以为 Git Bash 里
  必须改正斜杠（`upstream-skill-port` 当初也是这么记的），实测不成立 —— 技能那句话已订正。
- **「约 85 ms」**：换成实测分布，CONTRIBUTING 与 project-guardrails README 两处。数据取自 ZCode 日志里宿主侧的
  `durationMs`（当天八百多次真实调用：中位数约 100 ms、九成在 140 ms 以内、最慢约 270 ms），CONTRIBUTING 附一行
  复核命令（已照文档原样跑通）。旧数字是 10 月的单次手测，只相当于现在的最快档。
- **版本**：impeccable 只动了插件 README，按口径进 patch 位：4.12.1 → 4.12.2，四处一起动。project-guardrails 的
  README 改动并入尚未发布的 1.1.10。

**账本对账**：🔴「审查遗留三条小项」投影冷层后删除；「1.1.10 的 GUI 更新」一行并入 impeccable 4.12.2。

**补记2（同日，用户拍板）**：账本里挂着的「ZCode 原生 Project Memory 与 memory-loop 二选一」有了决定 ——
**不二选一，两套并存，先并用观察**。理由（用户原话的意思）：还不确定 ZCode 原生那套具体起什么作用，
目前也没有额外的 token 开销。

- **落账**：原 🟡 行据此结清、投影冷层；另立一行 🟡 观察点，写明重评触发线。
- **当场核实到的三点**（只读）：
  1. 原生那套在本机是开着的，而且早就在用 —— 本仓的记忆目录 10-09 建立，已有四个文件。
  2. 「没有额外开销」不严格成立，只是很小：它把 `MEMORY.md` 索引每个会话注入系统提醒，当前约 3.7 KB；
     大头是第一条索引，那一行本身塞了一大段叙述。
  3. **它会自动蒸馏会话内容**。四个文件的修改时间都是今天 15:11（上一轮回答刚结束），内容正是本会话的
     工作 —— 提交哈希、技能名、几条发现都在里面；而本会话我没有调用过任何写入。也就是说原生这套不需要
     agent 做什么，自己在后台把会话记录提炼成机器本地的记忆。
- **现状是不对称的**：memory-loop 在本仓从没蒸馏过（`MEMORY.md` 不存在，七条候选在收件箱），每个会话只注入
  两行提示；真正跨会话生效的长期记忆目前全在原生那套里。要「看看」两套各自的效果，得先把 memory-loop
  蒸馏一次，否则它没有可比的产出。
- **对收尾动作的影响**：两套并存意味着两边各按各的规则写。项目规则要求的 `/memory-add` 照写；原生那套按它
  自己的规则（适用且持久才写）该写就写。此前我一直刻意只写 memory-loop 一边，为的是避免同一事实记两处，
  从这次起不再刻意回避。

**账本对账**：🟡「ZCode 原生 Project Memory 与 memory-loop 二选一」投影冷层后删除；新增 🟡「记忆机制两套并存，观察后再定是否收敛」。

**补记3（同日稍晚）**：用户在 GUI 里把 project-guardrails 更新到 1.1.10、impeccable 更新到 4.12.2（15:18）。

- **体检八面全绿**：A 面两个插件 manifest = marketplace = 激活，B 面安装缓存与仓库源逐字节一致。
- **用安装态钩子验证「派生节跟随」**（不是仓库源）：对一个交接文档放在 `docs/`、`doc-budget.json` 只声明
  `documents` 的夹具直调，激活的 1.1.10 注入了 `待办账本（docs/HANDOFF.md:3-9 行）待办 2 项` 与体量块；拿缓存里
  还在的 1.1.9 对同一夹具跑，是空输出。修前修后的差别在真实安装态上成立。
- **还没做的**：更新之后没有开过新会话（日志里没有新的会话创建与插件解析事件）。按 README 的说法，本会话的钩子
  配置是启动时快照的，不会热加载。账本那一行据此改成 ⏳，只留「更新后的第一个新会话里正常生效」。两个插件这次的
  改动在默认路径下与旧版行为相同，新会话里看不出差别，能核对的只有开场注入在场、插件解析事件晚于更新且 0 诊断。

**账本对账**：🔴「1.1.10 与 4.12.2 在 GUI 里更新并验证」改为 ⏳，只留新会话一项。

## 2026-11-30(第36段)账本残留项清理 —— 两条验证点结清，否认表的前提证伪并修掉，`ledger.to` 定了语义

**起因**：用户要求把账本里的残留事项处理完。进场时活表 5 行：1 条观察点、2 条挂起、2 条验证点。本会话正好是
第 35 段等的那个「更新后的第一个新会话」，两条验证点当场就能验。

**两条验证点（结清）**：

- **pg 1.1.10 与 impeccable 4.12.2 生效**：插件解析事件发生在两个插件更新之后（日志 07:56Z，更新 07:18Z），
  `hookCount 14`、`diagnosticCount 0`，开场账本注入在场。另用 Write 写了一个带渐变文字的探针 CSS（`_probe/` 下
  自建的子目录），工具结果里出现引擎的 `PostToolUse:Write hook additional context`，报 `gradient-text`；引擎给出的
  命令路径是 `…\impeccable\4.12.2\…\impeccable.cmd`——跑的是哪个版本、走的哪条分支一并得证。那条 finding 是有意的
  夹具：没修、没写 ignore，探针已删。
- **jev-decisions 的 MCP 连上**：当天日志里 15 次连接尝试，唯一一条 `mcp.server.connected`
  （`plugin:jev-decisions:jev`）就在本会话；MCP 启动汇总的工具数由 168 变成 179，多出的是 11 个 `jev_*`。
  `TYPESAFE_API_KEY` 仍没配置，工具本身没调用过。

**否认表的前提——不成立，是漏扫（结清）**：第 32 段给 impeccable 的编辑钩子加预过滤时，把文档、数据、非界面源码
列成「引擎永远不扫」，依据是「没有界面配置会声明这些类型」这句推断。用引擎 0.1.32 造夹具实测，结论相反：

| 夹具 | `detect` | `hook` 动词 |
|---|---|---|
| `.md`，项目没声明 | 不扫 | 不扫 |
| `.html` / `.css`（内置类型） | 扫 | 报 `gradient-text`、`low-contrast` |
| `.md`，项目在 `detector.extensions` 里声明过 | 扫 | **报同样的 findings** |
| `.txt`，声明过 | 扫 | **报同样的 findings** |

引擎原话是 `Design hook scanned a-declared.md`。也就是 `hook` 动词和 `detect` 一样读项目配置，声明过的扩展名照扫；
而 wrapper 把名单上的类型直接放行、不唤醒引擎——这类文件在 4.12.0 到 4.12.2 里一次也没被扫过。实测到的引擎语义
（记在 `tests/impeccable-declared-ext.test.mjs` 文件头）：配置取离文件**最近**的一份 `.impeccable/config.json` /
`config.local.json`，从文件所在目录向上找，与信封里的 `cwd` 无关；`local` 单独存在也生效，祖先的不合并；声明的 `ext`
按文件名**结尾**匹配，大小写不敏感、带不带点都行；空 `ext` 与非字符串 `ext` 被忽略；相对路径按信封的 `cwd` 解析。

- **修法**：名单上的类型放行前，先从被编辑文件所在目录向上读这两份配置，声明过就照常唤醒引擎。取的是超集
  （引擎只认最近一份，wrapper 把沿途所有祖先都算上）——顶多多启动一次、由引擎自己跳过，不会漏。`NEVER_SCANNED`
  改名 `SKIPPED_BY_DEFAULT`，`engineCanScan` 拆成 `skippedByDefault` 与 `declaredByProject`。只动适配层。
- **验证**：
  - 新测试 `tests/impeccable-declared-ext.test.mjs` 只导入修复前也有的两个公共入口。对修复前的代码跑：10 条红，
    绿的那 1 条是守卫（没声明就不启动，旧代码本来就对）。对修复后的代码：11 条全绿，其中一条与真实引擎对账
    （同一夹具，引擎对声明过的 `.md` 有输出、对没声明的没有，wrapper 的结论与之一致）。
  - 另做两组细节变异：去掉大小写折叠红 2 条，去掉向上查找红 3 条。
  - 端到端（仓库源的 wrapper，Git Bash 里手跑）：声明过的 `.md` 现在唤醒引擎并报 2 个 issue（修前是空输出、
    exit 0）；没声明的 `.md` 仍然约 0.1 s 直接放行，预过滤的收益没丢。
- **版本**：impeccable 进到 4.12.3（只动适配层，patch 位）。

**`ledger.to` 为空的语义——用户拍板以钩子为准（结清）**：第 33 段 m4 留下的分叉（钩子止于下一个同级标题，Python 闸
读到文件末尾）给了三个选项，用户选了以钩子为准。

- **修法**：Python 真源的 `_ledger_region` 改成——没配 `to` 时止于 `start` 之后第一个同级或更高级的标题，层级取自
  `from` 自身（字面量看 `#` 数，正则看命中行）。`### 子分组` 之下的表格行仍算账本，下一个 `## ` 之后的日志段不算。
- **先写测试、后改实现，留了修前实录**：node 那条守卫改成一致性断言；bash 套件加了 A21（7 条，对仓库源脚本跑
  ——node 那套对账的是安装态脚本，CI 上没有安装态会 skip）。改 Python 之前：node 红（安装态旧脚本报「2 行已完成行」），
  A21 / A21b / A21c 红（仓库源旧脚本：死行 2、区间 19 行、339 B；钩子是 1 死行、217 B）。改完：bash 57 条、node 18 条
  全过。期间我自己写错了两处断言，都是测试当场指出来的：拿「数据行数」当断言（Python 对多张表的夹具会把后续表头
  也算进去），以及把期望行数数错了。改成只比钩子体量块真正给出的两项（区间字节、死行），区间位置用 Python 自己的
  `region.lines` 钉，期望值由夹具数组给出。
- **同步**：技能分发源与安装态整树逐字节一致（`.py` 用 Edit 重放，`diff` 兜底）；stock-agent 的派生实例重派生
  （= 技能版 + 8 行头注，头注 sha256 已更新），那边的闸输出 stdout / stderr 前后逐字节相同，书账是该仓第四百六十一段；
  pg 的 README「已知限制」与钩子注释改对，进到 1.1.11；协议正文补一段、evidence 追加 E20。
- 三个仓都不走这条路径（`to` 缺省，用默认的日期段正则）：本仓与 stock-agent 实查；OpenScriptWriter 的配置文件
  没在仓库根找到，这一处**没复核**。

**补进账本的四项**：三项是正文里写了「没做 / 待定」却一直没入表的（doc-protocol：只在正文里写过的待办等于丢失）
——skill-forge 两个钩子的 `.mjs` 根治（第 35 段补记1）、`documents` 整列表替换（第 35 段）、入口兜底后意外异常不留痕
（第 33 段 m6 的副作用）。第四项是这次对齐时**新发现、没动**的：`from` / `to` 写成非法正则时两侧不同——实测 `from` 为
`## 待办账本(未闭合`：钩子回退成字面量前缀匹配、照常注入；Python 闸 `re.PatternError` 直接崩，exit 1、没有 JSON
报告。崩溃可见，不是假绿。四项都带触发线挂着。

**顺带订正的旧说法**（项目技能 `upstream-skill-port` 五节首条）：那里曾记「手跑 `impeccable hook` 对全新临时项目的
对照组 `.css` 也静默（原因未定位）」——这次没有复现：直调引擎、经 skill 的 sh 启动器都有输出。「项目外的真实 Write
不回上下文」这一条复现了两次（本会话往 `%TEMP%` 写 `.css` / `.html`，工具结果都没有附加上下文），结论不变：探针必须在项目内。

**踩到的坑**（做法已进技能）：

- Mimosa 拦下一条 `mkdir … && cp … && cp a.md x.py && …`，**整条命令不执行**（同一条里的 `mkdir` 也没跑）。
  `.py` 目标走 Write；`mimosa-guarded-edits` 已有这条形态，补了「整条不执行」与「`.mjs` 目标不拦」。
- Bash 工具里 `node -e` 的命令文本反斜杠少一层（`"\\"` 被吃成空，正则里的 `\` 同理）。换成 `path.join`、
  `v.includes(path.sep)` 这类不带反斜杠的写法。
- 引擎在 `%TEMP%` 下手跑时，缓存落在 `%TEMP%\.impeccable\hook.cache.json`（引擎认的项目根是 Temp），不在夹具目录里。

**没验证 / 没做**：

- 4.12.3 与 1.1.11 都还没进安装态，要用户在 GUI 更新后开新会话（账本 ⏳）。修复在真实会话里的效果——项目声明过
  `.md` 时编辑它能唤醒引擎——现在只有直调与单测覆盖。
- stock-agent 的两个文件没有提交（含上一轮重派生留下的）；本仓的提交见补记1 末尾。
- `_npx` 下 28 个旧布局条目、ZCode 留着的旧版缓存与旧引擎（`impeccable/4.9.1`、引擎 0.1.24，以及后来被替下的
  `4.12.1` / `4.12.2` 与 pg `1.1.9` / `1.1.10`）都没动，等用户定。

**账本对账**：⏳ 两条与 🟡 两条投影冷层后删除；新增 ⏳ 1 行（4.12.3 与 1.1.11 的 GUI 更新验证）、🟡 4 行
（`.mjs` 根治、`documents` 合并、兜底后的可见性、非法正则两侧不同）。记忆机制观察点保留。

**补记1（同日，用户在 GUI 更新后要求先提交、再做四条挂起）**：impeccable 4.12.3 与 pg 1.1.11 已更新。

- **安装态**：体检八面全绿（A 面两插件三方一致，B 面逐字节一致）。本会话是恢复的会话，重新解析过插件（0 诊断）；
  用进程轮询抓到 PostToolUse 钩子的命令行，确实指向 `impeccable\4.12.3\hooks\design-hook.mjs`。
- **真实会话探针，第一次没过**：按上面写进技能的做法，把声明 `.md` 的 `.impeccable/config.json` 放在被忽略目录的
  子目录里，再写带低对比度文字的 `.md`——工具结果里没有附加上下文，复现三次。
- **原因（口径更正，以这里为准）**：上面写的引擎语义「配置取离文件最近的一份，从文件所在目录向上找，与信封里的
  `cwd` 无关」**不成立**。读上游 `crates/hook`（`resolve_cache_cwd` / `read_config`，引擎 0.1.32）并用引擎自带的
  审计日志（`IMPECCABLE_HOOK_LOG`）对过：信封 `cwd` 下有 `.git` / `package.json` / `.impeccable` 之一，它就是项目根；
  否则取文件之上第一个带这三者之一的目录；都没有才用 `cwd`。**配置只读项目根那一份**，项目根之外的文件直接跳过。
  ZCode 的信封 `cwd` 是工作区根 ⇒ 只有根目录的声明算数。上一轮的夹具把 `cwd` 摆到了文件所在目录，所以量出
  「与 `cwd` 无关」。wrapper 的超集不受影响（项目根要么是 `cwd`——此时文件在它之下——要么是文件的某个祖先），
  行为不用改；改掉的是代码注释、插件 README、两份技能和测试文件头里写错的规则。订正之后进到 4.12.4（只动注释与文档）。
- **定位过程**（做法进了项目技能 `plugin-update-acceptance`）：先排除「恢复的会话还在跑旧版」——轮询抓到的命令行
  是 4.12.3；带命令行的 CIM 轮询约 200 ms 一次，连对照组的引擎进程都抓不到，改用按进程名查的快速轮询（约 10 ms 一轮），
  三次 Write 对应三个引擎进程 ⇒ wrapper 放行了，是引擎自己跳过；再换 `cwd` 做对照，最后读源码加审计日志定准。
  中间先后猜过「恢复的会话没刷新钩子命令」和「ZCode 注入的 `CLAUDE_PROJECT_DIR` 改了引擎的项目根」，都被实验否定
  （引擎只读 `CURSOR_PROJECT_DIR`）。
- **真实会话探针，按正确做法通过**：声明放在仓库根的 `.impeccable/config.json`（临时），写 `_probe/` 下的 `.md` →
  工具结果出现引擎附加上下文，报 `low-contrast`（修复前这类编辑直接放行）；删掉根目录声明再写一个 → 没有附加上下文。
  finding 是有意的夹具，没修、没写 ignore；根目录声明与探针都已删。
- pg 1.1.11 这次只改了注释与 README，行为不变：开场注入在场、安装缓存逐字节一致，即结清。

**账本对账**：⏳「4.12.3 与 1.1.11 的 GUI 更新并验证」投影冷层后删除。

**提交**：本段改动分三笔——代码与配套文档 `6f8f3f6`、技能 `ea867c1`、书账另起一笔。没有推送。

## 2026-11-30(第37段)四条挂起项做完 —— `.mjs`、兜底留痕、`documents` 按 id 合并、非法正则两侧一致

**起因**：用户要求把账本里挂起的四条做掉。四条都涉及「两份实现必须一致」或插件目录改动，每条都先写测试、留修前基线。

**逐项**：

- **`from` / `to` 写成非法正则时两侧一致**：闸改成与钩子一样回退成字面量前缀匹配，并记一条 warning
  （`ledger.from_not_regex` / `ledger.to_not_regex`）。修前闸 `re.compile` 直接抛错、exit 1、没有任何 JSON 报告。
- **skill-forge 的钩子脚本改成 `.mjs`**：不止两个入口 —— `lib/io.js`、`lib/project.js` 同样是 ESM 语法的 `.js`，一共四个；
  连同 `hooks.json`、插件 README、三份测试里的路径一起改。新增 `tests/esm-suffix.test.mjs` 守三件事：`hooks/` 下不留 `.js`、
  `hooks.json` 登记的脚本都存在且是 `.mjs`、入口在关掉模块语法探测时照常启动。修前三条全红
  （`Cannot use import statement outside a module`）。根 README 不再要求 Node ≥ 22.7。
- **入口兜底后留痕**：三份 io 库各加 `emitFailOpen(err)` —— 同样是空输出 + exit 0，遥测里记成 `fail_open` 并带错误摘要
  （`名字: 消息 at 文件名:行:列`，不带目录路径、不超过 300 字符）。顶层 `catch` 原先调 `emitPass()` 的入口一共**六个**：
  第 33 段说的五个之外，账本索引 `session-entrypoints.mjs` 也一直带着兜底，一并改了。体检 E 面看到 `fail_open` 会单独打一行 ⚠️；
  顺手修了「最近非常规事件」取的其实是文件开头几条。
- **`doc-budget.json` 的 `documents` 按 `id` 合并**：此前整列表替换，仓库只写 `id` / `path` 挪交接文档位置时，
  `maxLines` / `maxBytes` / `required` 全丢 —— 体量检查和「缺席 = 红」被静默关掉、闸 exit 0。现在清单里带 `id` 的条目与
  默认里同 `id` 的条目做字段合并（默认为底、仓库覆盖），没写的 `id` 仍不检查。钩子 `mergeDocuments` 与闸 `_merge_documents` 同语义。

**验证**：

- `node --test` 108 条、钩子套件 70 条、相对链接全部可达 —— 是在 CI 的环境变量下跑的（原因见下面第二个坑）。
- 变异检验（用 HEAD 版代码跑新测试）：非法正则用例红在 `Traceback … re.PatternError`；`.mjs` 守卫三条全红；
  兜底留痕红在「遥测记成了 pass」；`documents` 合并红在「上限是 undefined」。每组的守卫用例对旧代码绿，是对的。
- 技能分发源与安装态整树逐字节一致；stock-agent 的派生实例重派生两次（= 技能版 + 8 行头注，sha256 已更新），
  那边闸的 stdout 前后逐字节相同，书账是该仓第四百六十一段的补记 1、2。该仓的 `documents` 本来就写全了阈值。

**踩到的坑**（做法已进技能）：

- **夹具里混进了别的违规来源**，一天三次：闸的夹具只写 `ledger`，交接文档还在默认位置，`handoff.missing` 让 exit 变 1，
  把「非法正则时崩不崩」盖住；交接文档里没有章节标题，账本区从头算，账本节的超限混进 exit code；
  断言了钩子那侧根本不消费的 `required`。改成断言违规清单本身、期望值由夹具的数组给出（`regression-proof` 2b）。
- **直接跑绿 ≠ 体检里绿**：体检 G 面和 CI 都带着 `PLUGIN_TELEMETRY=off` 起单测，新加的遥测断言在体检里红了 12 条，
  直接跑却是全绿。测试里显式打开，并用 CI 的环境变量再跑一遍（`regression-proof` 2c）。
- `git mv` 源码文件被 Mimosa 当成「用 Bash 写源码」拦下；改成 Write 新文件 + `git rm` 旧文件，git 照样识别成改名。
- bash 里拼 JSON 模板，花括号多一个少一个错了两次；把生成的文件打出来看才发现。

**发现、没动**：写 `"documents": []` 时两侧不同 —— 钩子回退默认清单，闸什么都不检查。做合并时发现，入账本。

**没验证 / 没做**：

- 四个插件的新版本都还没进安装态（账本 ⏳）。兜底留痕在真实会话里没有触发条件（要钩子内部真的出错），只有直调覆盖。
- 提交见补记2 末尾。
- OpenScriptWriter 在这台机器上没找到仓库目录，那一侧没复核。

**账本对账**：🟡 四行投影冷层后删除；新增 ⏳ 1 行（四个插件的 GUI 更新验证）、🟡 1 行（空数组两侧不同）。

**补记1（同日，用户给出路径）**：OpenScriptWriter 在 `D:\Code\SideProject\OpenScriptWriter` —— 上面写的「没找到目录、没复核」补上。

- 该仓工作区干净，没有闸的派生实例，不需要重派生。它的 `documents` 把阈值写全了；`ledger` 的 `from` / `to` 是匹配不到的
  **合法**正则（圈空区间的写法），`to` 非空 —— 今天动的三处（`to` 为空的语义、非法正则的回退、`documents` 合并）都碰不到它。
- 实测：用今天的起点版本（`f5b3f37` 里的技能脚本）和当前版本（安装态 = 仓库源）各跑一遍它的闸，stdout、stderr 逐字节相同：
  exit 0，零违规零警告。
- 顺带看到的（既有状态，不是今天引入的）：配置注释说账本「用空区间」，实际圈不出来 —— `from` / `to` 都匹配不到时，
  两侧都退化成**全文**区间（闸报账本区 249 行 / 45 行数据），靠该仓同时放宽的阈值兜住；开场注入里因此有一句
  「活账本 117 KB(5 死行)」，那 5 行是别的表格里的行。协议文本里「用 `from` / `to` 圈定空区间」的说法与实现不符，入账本。
  该仓本身没动。

**账本对账**：新增 🟡 1 行（`from` / `to` 圈不出空区间）。

**补记2（同日，用户要求处理空区间）**：补记1 查出协议那句「用 `from` / `to` 圈定空区间」从来没成立过，这里把它做实。

- **规则**（两侧同语义）：显式写的 `from` 一行都没命中 ⇒ 账本区为**空区间**；体量块不再列「活账本」这一项。其中 `to` 也
  一行都不命中，视为**明确声明**，不提示；只有 `from` 不命中（`to` 命中、或没写）也按空区间处理，但闸记一条 warning
  （`ledger.from_not_found`）—— 那多半是写错了，不留痕等于让拼错的正则静默关掉账本检查。`from` 缺省不受影响；
  表格块「显式 `from` 没命中 → 从文件头读」的既有行为也不受影响（它走 `sliceRegion` 的另一个调用方）。
- **为什么是改实现而不是改协议文本**：让协议的说法成立，比让协议迁就实现省事；而「写错 `from`」的典型形态是 `from` 拼错、
  `to` 正常或没写 —— 正好落在留 warning 的那一格。
- **验证**：先写测试留基线（体量块把全文列成「活账本 103 B」、闸报账本区 10 行）；修后 `node --test` 111 条、钩子套件
  79 条全过，含三条守卫（`from` 缺省不变、`from` 命中不变、表格块不变）。技能分发源与安装态逐字节一致；stock-agent 的
  实例重派生（该仓 `from` 缺省，闸输出逐字节相同），书账是该仓第四百六十一段的补记 3。
- **OpenScriptWriter**：一个字没改。它的闸现在是 exit 0、零违规、**零 warning**、账本区 0 行（`from` / `to` 都没命中 =
  明确声明）；用仓库源的钩子直调，开场注入只剩「HANDOFF 249 行/117 KB · AGENTS 15 KB」，那句「活账本 … (5 死行)」没了 ——
  这一条要等 pg 1.1.12 进安装态，才在真实会话里生效。
- **踩到的坑**：bash 里拼 JSON 模板花括号又多了一个、三处 `chk` 的引号少了一对、套件的 `set_rules` 写的是共享夹具根
  （不是当前夹具，还会改写后面 B 组用的那份）—— 都是夹具问题，测试当场指出。

**账本对账**：🟡「`from` / `to` 圈不出空区间」投影冷层后删除。

**提交**：本段改动分三笔——代码与配套文档 `2e3ea59`、技能 `e61e377`、书账另起一笔。stock-agent 的两个文件
（含第 36 段留下的那部分）提交为该仓的 `61da5645`。都没有推送。OpenScriptWriter 没有改动。

**补记3（同日，收尾时查出）**：`tests/entrypoints.test.mjs` 往临时目录漏夹具文件夹。

- **现象**：临时目录里攒了 95 个 `guardrails-ep-*`，全是今天的。测试一直是全绿的，没人报。
- **定位**：给 `mkdtempSync` / `rmSync` 打补丁的探针实测 —— 每跑一次建 33 个、漏 5 个，全部来自本段新加的
  `documents` 合并那三条用例（忘了 `try / finally`）；老用例清理得很干净。95 = 5 × 今天跑的 19 次。
- **修法**：三条用例补上 `finally`；`tmpRepo` 再记下建过的目录，进程退出时同步兜底清一遍。
- **兜底独立有效的证据**：去掉全部 22 处 `finally` 清理、只留兜底 → 退出后磁盘 0 残留；兜底也去掉 → 残留 32。
- 95 个残留已清；临时目录里别的前缀（`osw-*` 之类）不是本会话建的，没动。做法进了 `regression-proof` 2d。
- **提交**：测试 `634e1e8`、技能 `3d2c18a`，书账随同一笔。

## 2026-11-30(第38段)四个插件 GUI 更新后的验收 —— 三个通过，pg 装进去的是旧快照，已再 bump 到 1.1.13

**起因**：用户在 GUI 里更新了四个插件（impeccable 4.12.4 / skill-forge 1.1.9 / memory-loop 1.1.2 /
project-guardrails 1.1.12），要求测试。按 `plugin-update-acceptance` 的四层验收。

**结论**：impeccable、skill-forge、memory-loop 四层全过。project-guardrails 的版本号对上了，安装缓存却缺
`2e3ea59` 的最后一轮改动 —— 恰恰是账本行要的那一处（OpenScriptWriter 开场不再列「活账本」）。

**验证证据**：

- **体检**：A 面四个插件 manifest = marketplace = 激活。B 面 memory-loop / skill-forge / impeccable 与仓库源
  逐字节一致；project-guardrails 三处不同（`hooks/lib/entrypoints.mjs`、`README.md`、`test/entrypoints.test.sh`，
  仓库 → 缓存只有删除行）。C 面 0 ERROR / 1 WARN，D、F、G、H 绿，E 面没有 `fail_open`。
- **ZCode 日志**（按激活清单的 `updatedAt` 11:41Z 切开）：其后三次 `bootstrap.app.startup.plugins.completed`
  都是 `diagnosticCount 0`、`hookCount 14`；本会话 `hook.session_start_context.resolved` 为 `written`。
  `hook.run.allowed` 按 `context.source` 分钩子计数：project-guardrails 的 PreToolUse 行数与本会话
  `tool.call.started` 逐条相等，只在 Bash / Write 上触发的钩子各与对应工具的调用数相等。没有 `hook.run.failed`。
  开场注入里账本索引与 memory-loop 的收件箱提示都在。
- **安装态直调**（入口取自激活 `installPath`；两个脚本共 34 条断言，32 过）：六入口的对照组 + 故障组全过
  （故障组遥测记 `fail_open`、带错误摘要）；guard 的 deny / ask / 不命中 / 跨工具 / `context[]` / 坏配置全过；
  impeccable 的 `sh` 主路径、持久 PATH 下 `sh` 为 ENOENT 时的 `cmd.exe` 回退、`.json` 预过滤全过。
  **红的两条**是同一份夹具在安装态一侧：bash 套件 A24 的夹具（显式 `ledger.from` 一行都不命中），安装态仍输出
  「活账本 103 B」，仓库源不列；OpenScriptWriter 只读直调，安装态是「HANDOFF 249 行/117 KB · AGENTS 15 KB ·
  活账本 117 KB(5 死行)」，仓库源没有「活账本」一项。
- **真实会话探针**：
  - guardrails 的 **deny**：临时规则 + 哨兵命令，工具结果是 `[guardrails] <理由>`、命令没有执行；删规则后哨兵放行。
  - impeccable 的 **PostToolUse**：渐变文字的探针 CSS，工具结果里出现 `gradient-text`；消息里的命令路径带
    `impeccable\4.12.4\…\impeccable.cmd` —— 版本与分支一并得证。
  - impeccable 的**项目声明扩展名**：根目录 `.impeccable/config.json` 声明 `.md` 后，被忽略目录下的 `.md` 报
    `low-contrast`；删掉声明后同内容的 `.md` 不再有附加上下文。
  - 规则文件、声明文件两份 `.json` 写入时都没有附加上下文。探针目录与两份临时文件测完已删，工作区干净。

**根因**（安装缓存为什么是旧的）：

- 缓存里三个文件的 mtime 是 18:41 / 18:44 / 18:46，仓库工作树是 19:13 / 19:21 / 19:23；`plugin.json` 两边都是
  18:47。版本号 18:47 就写成了 1.1.12，之后三个文件又各改了一轮，19:28 提交为 `2e3ea59`，没有再 bump。
- 缓存的三个文件**不匹配任何一个提交** —— 是工作树在 18:47～19:13 之间的中间态。
- 本地市场的流转是「工作树 → `~/.zcode/cli/plugins/marketplaces/zcode-plugin/` → 安装缓存」两次**保留 mtime** 的
  拷贝。镜像目录的 `.git` 是拷来的（reflog 与 COMMIT_EDITMSG 的时间和主仓逐条相同），不是走 git 协议的克隆 ——
  装进去的是工作树现状，含未提交的改动。
- 插件缓存写于 19:41:26，镜像目录 19:41:59 才刷到 `f03fe72`：**先装后刷**。GUI 拷的是上一份镜像，它拍到的是
  「版本号已是 1.1.12、三个文件还是旧的」的工作树；版本号相同，不再重拷。这个窗口里只有一次会话启动
  （19:08:42），时间上吻合 —— 但刷新动作在 `zcode-*.jsonl` 里没有事件，触发者这一步是推断。

**处理**：project-guardrails 再 bump 到 1.1.13（四处一起动，`git check-ignore` 无输出，审计 0 ERROR）。
要在 GUI 里刷新市场再更新，更新后以体检 B 面为准。判法补进了验收技能，「版本号最后动、验收看 B 面」进了 AGENTS.md。

**发现、没动**（入账本）：验收夹具带出一条插件缺陷 —— README 的示例规则 `Write` + `\.env$` + `ask` 对真实的写入
永不命中。`matchText` 把 `file_path` 与内容字段用换行拼接后整体匹配，`$` 只锚在最后一段的末尾，而真实的 Write
总带 `content`。受控对照：同一条规则、同一个路径，带 `content` 输出为空，去掉 `content` 才得到
`permissionDecision: ask`。修法两种（只改示例 / 改成逐字段匹配），等用户定。

**没验证**：skill-forge 的 Stop 钩子与 compact 重注入在真实会话里没有触发条件，`context[]` 注入要带规则文件开新会话，
`ask` 会打断用户 —— 只有直调覆盖。pg 1.1.13 的安装态要等 GUI 更新（账本 ⏳）。四个一次性脚本没入库，留在
`%TEMP%\plugin-accept-hNfKzB\`（临时目录，随时可能没了；重验时把写死的版本常量改掉再跑）。

**提交**：本段写入时用户没有要求提交，改动都留在工作区。

**补记1（同日，用户在 GUI 里更新 pg 1.1.13 并重启 ZCode，在恢复的原会话里复测）**：pg 1.1.13 已进安装态，复测通过。

- **体检**：八面全绿 —— A 面 manifest = marketplace = 激活 1.1.13；B 面四个插件与仓库源逐字节一致（上一轮 pg 的 4 处差异全部消失）。
- **直调**：脚本里写死的版本常量改成 1.1.13 后重跑，27 条全过。上一轮红的两条转绿：A24 夹具安装态输出「HANDOFF 10 行/103 B」，
  OpenScriptWriter 只读直调输出「HANDOFF 249 行/117 KB · AGENTS 15 KB」，两边都不再有「活账本」一项。impeccable 两条分支 7 条照旧全过。
- **日志**（按 pg 的 `updatedAt` 12:05Z 切开；只更新了 pg，其余三个的没变）：重启后两次插件解析均 0 诊断；本会话走 resume，
  有一整套 `bootstrap.app.startup.*`，`session_start_context` 为 `written`；放行行与工具调用逐条相等，没有 `hook.run.failed`。
  重启瞬间有一串 `mcp.*` 的 warn（`mcp.startup.failed: Session runtime closed`、四个官方 MCP 的请求被 abort），
  同一窗口里这些 server 都有 `mcp.server.connected` —— 换运行时的瞬态，jev 也连上了。
- **真实会话**：恢复的会话里 deny 探针照旧 —— 哨兵被拒，删规则后放行，工作区无残留；开场注入重新出现，读到的已是四行的新账本。
- **还差一眼**：在 OpenScriptWriter 开一个新会话看开场体量块。直调已证，真实会话要用户开 —— 账本那一行据此收窄。
- **范围外发现**（不是本仓事项，未入表）：用户级钩子 `~/.zcode/hooks/session-context.js` 把 `git status --porcelain` 的整段输出
  `.trim()`，第一行若是「 M」（未暂存），前导空格被吃掉、成了「M 」。开场注入因此报「1 已暂存 · 6 未暂存」，实际暂存区是空的、
  `.git/index` 自上次提交起没动过。计数逻辑没错，错在取输出的那一行，改成 `.trimEnd()` 即可。没动 —— 不在本仓，来源不明。

**账本对账**：⏳「pg 1.1.13 更新并验证」收窄为「OpenScriptWriter 新会话开场看一眼」。

**补记2（同日，用户要求顺手修）**：`~/.zcode/hooks/session-context.js` 已修 —— 取 git 输出的那一行由整段 `.trim()` 改成
`.trimEnd()`，并加注释说明 porcelain 行首的空格不能动。

- **改之前查过的**：`~/.zcode/hooks/` 不是 git 仓库，`D:\Code` 与 `~/.zcode` 下没有它的源文件 —— 只此一份，就地改不产生分叉。
  `git()` 一共四个调用点（`rev-parse`、`branch`、`log`、`status --porcelain`），都只依赖去掉尾部换行。本仓代码不解析 porcelain，
  没有同一种写法。
- **基线与复验**（直调钩子，四个场景）：真实工作树（首行是「 M」）修前报「1 已暂存 · 6 未暂存」，修后「7 未暂存」；
  夹具「未暂存排首行 + 已暂存 + 未跟踪」修前报「2 已暂存 · 1 未跟踪」，修后「1 已暂存 · 1 未暂存 · 1 未跟踪」；
  两条守卫（已暂存排首行、干净树）修前修后一致。整段注入里的分支与最近提交没被带坏。
- **校验脚本自己先红过两条**：守卫用例的期望值写错（漏了行前缀；干净树时钩子本就不输出「工作区」行）。修前先跑一遍基线
  才暴露 —— 改的是校验脚本，不是钩子。做法补进了 `regression-proof` 第 1 节。
- **顺带看到、没动**：工作树干净时钩子不输出「工作区」行 —— 代码里「干净」那个分支在 `if (statusPorcelain)` 里面，走不到。
- 真实会话里的效果要下一次新开或恢复会话才看得到。

**补记3（同日，用户在 OpenScriptWriter 开了新会话）**：账本最后一眼验过，四个插件的 GUI 更新验证收口。

- **怎么验的**：用户在该仓新建会话，让那边的 agent 原样贴出开场注入里的体量行；本会话用 `ReadSession` 读它的回答
  （钩子的附加上下文不在 messages 里，只能这样取）。
- **证据**：贴出的原文是「`[entrypoints] 体量：HANDOFF 249 行/117 KB · AGENTS 15 KB`」，与安装态钩子此刻的直调输出
  逐字相同，没有「活账本」；日志里该会话（`sess_14fd7c9a…`，20:44:34 新建）的开场钩子 20:44:42 `written`。
  旧快照下同一行是「… · 活账本 117 KB(5 死行)」。
- **顺带查明**：根因里说的「窗口内唯一一次会话启动（19:08:42）」是该仓一次会话的恢复，不是新建 —— 推断不变。
  ZCode 项目列表里 OpenScriptWriter 的标题是「拾字」，按仓库名搜项目搜不到。

**账本对账**：⏳「OpenScriptWriter 会话开场看一眼」投影冷层后删除，四个插件的 GUI 更新验证至此结清。

## 2026-11-30(第39段)guard 规则改成逐字段匹配 —— README 的示例规则不再是死规则，pg 1.1.14 待 GUI 更新

**起因**：第 38 段验收时带出一条插件缺陷（用户拍板：改实现，不改示例）。动手前先把第 38 段的改动提交成三笔 ——
`5ac58ea` 代码与配套文档、`75e67d2` 技能、`4da374a` 书账；本段的改动另算。

**做了什么**：`matchText`（各字段用换行拼成一整段）换成 `matchFields`（一个字段一项），`evaluate` 对每个字段各试一次、
任一字段命中即命中。锚点因此落在每个字段自己的开头结尾，`\.env$` 对带 `content` 的写入成立。20000 字符的上限改成
**总量**上限，按 KEYS 顺序取、取满为止，不因字段变多而放大。横跨两个字段的模式不再命中，文档里写明了。
`evaluate` 也接受单个字符串（算一个字段），只有一个字段的调用方不必包数组。

**验证**：

- **基线**：行为回归先写、跑在还没改的代码上 —— 4 红 6 绿。红的是三条正向（README 示例规则带 content、不排最前的
  字段被 `^` 命中、`evaluate` 逐字段）和一条行为变化（横跨两个字段的模式不再命中）；六条守卫全绿。
- **修后**：行为回归 10 条 + API 细节 5 条全过；全套 `node --test` 122 条，直接跑与 `PLUGIN_TELEMETRY=off CI=1` 下
  各一遍；钩子套件 79 条。临时目录零残留。
- **变异检验**（工作区版本拷到临时目录，各去掉一个实现点）：退回拼接 → 三条正向与行为变化红、守卫全绿；
  `some` 换 `every` → 正向与三条守卫红，另有 `evaluate(g, "Bash", [])` 该为 `null` 的断言把它抓住（空列表上 `every` 恒真）；
  预算不扣减 → 只有「总量上限」红；去掉整 JSON 兜底 → 未知键兜底的两条红。每个实现点都有用例把守。
- **没验**：安装态。体检 A、B 两面对 pg 是红的 —— 1.1.14 还没进安装态，是预期信号（账本 ⏳）。

**做法上的两件事**：

- **行为回归单独成文件**（`tests/guard-per-field.test.mjs`，只导入修复前就有的入口 `evaluate` 并直调钩子入口）：
  改过导出名之后，拿旧代码跑时红的才是行为，不是导入那一行。给 `evaluate` 传字段列表，旧代码把它转成字符串，
  照样红在点子上。纯函数级的细节留在 `tests/guard.test.mjs`。
- **顺序走反了一次**：先 bump 到 1.1.14、之后才改插件目录里的 README 和命令文档 —— 正是 AGENTS.md 今天新加的
  「版本号最后动」要防的形态。查镜像：镜像目录里的 `plugin.json` 还是 1.1.13、目录 mtime 停在 20:05:36，
  那两分钟没有新快照，半成品不存在。自查法补进了验收技能。

**文档**：插件 README「匹配的文本」与已知限制各一处、`commands/guardrails.md` 一处；根 README 双语的版本表、
`marketplace.json`、`plugin.json` 一起到 1.1.14。验收技能里「`ask` 夹具别用 `$` 锚定」那条被这次修复推翻，
改写成一条区分性用例（1.1.13 及以前不命中、1.1.14 起命中）。

**账本对账**：🔴「README 示例规则永不命中」投影冷层后删除；新增 ⏳ 1 行（pg 1.1.14 的 GUI 更新验证）。

**提交**：本段写入时用户没有要求提交，改动都留在工作区。

**补记1（同日，用户要求先提交；随后在 GUI 里更新 pg 1.1.14 并重启 ZCode，验收）**：验收通过。

- **提交**：本段的改动提交成三笔 —— `e5e2b56` 代码、文档、bump 与测试（含新文件 `tests/guard-per-field.test.mjs`）、
  `2878edd` 技能、`4d23e6e` 书账。提交前检查全过。
- **体检**：八面全绿 —— A 面 pg 三方 1.1.14，B 面四个插件与仓库源逐字节一致。
- **直调**：脚本里写死的版本常量改成 1.1.14 后重跑，29 条全过。上一轮对 1.1.13 安装态留的基线是 27 过 2 败，
  红的正是这次修的两条：README 示例规则带 `content` 的写入得到 `ask`，横跨两个字段的模式不再命中。
- **日志**（按 pg 的 `updatedAt` 13:15Z 切开；只更新了 pg）：重启后两次插件解析均 0 诊断，本会话 `session_start_context`
  为 `written`，放行行与工具调用逐条相等，没有 `hook.run.failed`。重启瞬间七个 wind server 的请求被 abort，
  同一窗口里都连上了 —— 瞬态。
- **真实会话探针**：`ask` 会弹确认，改用同形态的 deny 规则 —— `Write` + `\.zq9probe$`，写一个带内容的探针文件。
  旧语义下 `content` 排在最后、规则够不着；实测工具结果是 `[guardrails] <理由>`，文件没有生成。删掉规则再写同一个文件，
  放行 —— 拒绝来自规则本身。探针目录与规则文件测完已删，工作区干净。
- **顺带**：开场的仓库状态这回是「13 未暂存 · 1 未跟踪」，没有再冒出「已暂存」—— 第 38 段补记2 修的
  `session-context.js` 在真实会话里生效。
- Mimosa 在 `git commit` 前报「没拿到完整扫描结论，按兼容策略放行」（两次提交都有），已告知用户，没有据此下任何安全结论。

**账本对账**：⏳「pg 1.1.14 更新并验证」投影冷层后删除。

## 2026-11-30(第40段)验收脚本入库 —— 一次性脚本整理成 scripts/accept-plugin-update.mjs

**起因**：用户要求把这几天留在临时目录里的一次性验收脚本整理成常驻脚本（今天重写了三轮）。

**做了什么**：

- **`scripts/accept-plugin-update.mjs`**（写法对齐 `healthcheck.mjs`，只在本地跑、不进 CI）：
  A 激活清单 / B 日志对账 / C 安装态行为回归 / D impeccable 两条启动分支与预过滤 / `--workspace` 看某个仓的开场上下文
  （只报不判）；另有 `--since`、`--session`、`--log`、`--manifest`。
- **夹具不再移植**：仓库里「按路径取入口再 spawn」的两份测试（兜底、guard 逐字段），入口路径改经
  `tests/support/plugin-file.mjs` 的 `pluginFile(import.meta.url, …)`；带 `ACCEPT_INSTALLED=1` 就指到激活清单里的
  `installPath`。C 面靠这个调用形式发现这些测试，带着变量原样重跑 —— 同一份夹具跑在安装缓存上。
- **日志对账的判据**抽成纯函数，`tests/acceptance.test.mjs` 用合成记录守三条：按**已完成的调用**比、按调用 id 比
  （刚开始的调用的放行行会抵消数量差）；不挑工具的钩子一行都没有时单列一条；deny 不留行，多出来的行只计数。

**验证**：

- 单测 133 条（新增 11 条），直接跑与 `PLUGIN_TELEMETRY=off CI=1` 下各一遍全过；钩子套件 79 条；体检八面全绿。
- **脚本本体 PASS**：A 四个插件；B 本会话每次已完成的调用各钩子放行行齐全、七个被 abort 的 MCP server 后来都连上；
  C 23 条跑在安装缓存上全过；D 两条分支与预过滤全过。`--workspace` 打出 OpenScriptWriter 的
  「HANDOFF 249 行/117 KB · AGENTS 15 KB」。
- **反向检验**（`--manifest` 指向假清单，pg 换成一个「退回拼接」的**完整**拷贝）：只有 C 面红，
  红的恰好是 guard 的三条（README 示例规则、`^` 锚、跨字段不再命中），其余 20 条绿，A、B、D 不受牵连，退出码 1。
- 边界：更新之后没有记录 → B 面标「跳过」、不算失败；清单里缺一个插件 → A 面红、后面几面不跑。

**踩到的坑**（做法已进技能）：

- 反向检验的夹具第一版不干净：只拷了 `hooks/`、目录又叫 `pg-copy`，遥测里的插件名跟着目录名变，兜底测试六条陪着红；
  又靠改 `HOME` 造假环境，把引擎缓存一起挪走，D 面也红。九条红里只有三条是真的。改成完整的插件目录、给脚本开
  `--manifest`，才只剩该红的那三条。
- C 面靠「`pluginFile(import.meta.url` 这串字面量」发现测试；我自己的单测在用例标题和注释里照抄了它，差点被算进去。

**文档**：根 README 双语的命令块与单测覆盖说明；AGENTS.md 两处（B 面绿了再跑验收脚本；spawn 入口的测试用 `pluginFile`）；
验收技能整份改写成指向常驻脚本；`regression-proof` 2b 补一条。

**收尾**：临时目录里的六个一次性脚本已删。

**补记1（同日，用户要求先提交、再蒸馏收件箱）**：

- **提交**：本段的改动提交成三笔 —— `d531ee9` 脚本、测试、AGENTS.md 与根 README；`161fb63` 技能；`885da58` 书账
  （第 39 段补记1 与第 40 段）。
- **首次蒸馏**：照 `plugins/memory-loop/commands/memory-loop.md` 的步骤，路径用**安装态** CLI 的 `status` 输出
  （与钩子解析到同一个目录）。读 11 条候选：并入 7 条、归并成 5 行；丢弃 4 条 —— ZCode 日志能证明什么（两条，
  早的一条已被晚的推翻）、两份 npm 共用缓存、MCP 连没连上的查法，都已写在技能 `plugin-update-acceptance` /
  `npx-mcp-startup-failure` 里，技能描述每轮注入、会自动触发。拿不准的三处到仓库核实过：相关仓库与派生实例仍在；
  覆盖它们的技能确实写了；串联 git 步骤那条坑没被 `history-scrub-unpushed` 覆盖。
- **产物**：`.agents/memory/MEMORY.md` 首次建立。收件箱清空。注入实测（安装态 `recall-memory`）：无截断，
  不再提示待蒸馏。
- **顺带确认的约束**：注入截到 4000 字符（`MEMORY_LOOP_MAX_CHARS`，插件 README 有写）。命令文档说的「~200 行内」
  比它宽得多 —— 真正要守的是字符数。
- **没做**：`MEMORY.md` 是新文件，还没提交 —— 用户要求的是「先提交、再蒸馏」。

**账本对账**：🟡「记忆机制两套并存」的备注更新（本仓已蒸馏）；无增减。

**补记2（同日，结束会话前的文档对账）**：用户要求确认文档都已同步。逐处对着代码查，不是凭印象：

- **四处版本号**：四个插件在 manifest、`marketplace.json`、根 README 双语四处一致。核对脚本头两版各报过一次
  假阴性（引号、反引号拼错），第三版才对 —— 「全 0」先怀疑核对脚本。
- **旧标识符**：`matchText` 只剩日志与测试注释里的「改名前叫什么」，文档里没有残留。
- **缺口一：「改完必须开新会话」出现在八处**，而今天的实证是回到原会话再发一条消息（走恢复）也会重新加载
  钩子配置。不在插件目录下的当场改了：根 README 双语的安装第 3 步、CONTRIBUTING 的三处（生效机制表、排查顺序、
  「装好了 ≠ 生效了」）。四个插件 README 的同一说法没改 —— 改了 B 面就红、要四个一起 bump，入账本。
- **缺口二：CONTRIBUTING 没提新脚本**：仓库结构里补上 `scripts/accept-plugin-update.mjs` 与 `tests/support/`；
  更新流程的第 5 步改成「体检 + 验收脚本」，bump 那一段补上「最后动」与市场缓存的来由。
- **里程碑史**加了一条（第 38–40 段的长期边界）。

**账本对账**：🟡「pg README 一句过时」扩成「四个插件 README 的『必须开新会话』」；无增减。

**补记3（同日，用户拍板记忆机制）**：只用 memory-loop，ZCode 原生 Project Memory 由用户关掉 —— 推翻当天早些时候的
「先并用」。理由是 memory-loop 开销小、入 git、换设备带着走。

- **关闭前的迁移**：原生记忆是机器本地的，一关就没。把它的全文与仓库文档对了一遍：决策流水里的决定在 HANDOFF、
  `AGENTS.md`、技能里都有；真正只存在于原生的有七条 —— 提交惯例（`main` 上直接提交、分三笔、单行主题不加尾注）、
  「文档与代码同步」的偏好、几个本机的坑（`rm` / `mv` 的 shim 会挂、别对 `~/.zcode` 全盘 find、别碰 `$TEMP/zcode-bash-*`）、
  用户级钩子只此一份、相关仓库的补充（哪些是私有仓、OpenScriptWriter 的提交纪律、它在 ZCode 里叫「拾字」）、
  本地定时体检、以及这次的决定本身。
- **走的是 memory-loop 自己的流程**：七条经安装态 CLI 写成候选，再蒸馏进 `MEMORY.md`（「两套并存」那行换成新决定），
  清空收件箱。现在 2271 字符；安装态钩子直调实测注入 2445 字符，无截断。
- **踩到的坑**：第一条写入命令被 Mimosa 整条拦下 —— 事实正文里列了几个 `.js` 文件名，它把「带源码文件名的写入」
  当成绕过扫描（`mimosa-guarded-edits` 记过的形态）。改成正文用 Write 落临时文件、CLI 从标准输入读，命令行里不出现源码文件名。
- **ZCode 配置里没有管原生记忆的开关**（`~/.zcode/cli/config.json` 里只有一个与它无关的 agentmemory MCP），
  应该在桌面应用的设置里，由用户关。
- 原生记忆里「两边各按各的规则写」那条已当场改成新决定，免得关之前被旧说法带偏。

**账本对账**：🟡「记忆机制两套并存」投影冷层后删除；新增 ⏳ 1 行（关闭后新会话核实）。

**账本对账**：无增减。

**提交**：本段写入时用户没有要求提交，改动都留在工作区。

## 2026-11-30(第41段)`documents` 空数组的语义定为「等于没写」—— 闸与钩子对齐，账本挂起项结清

**起因**：账本里挂着一条「`doc-budget.json` 写 `"documents": []` 时两侧不同」，等用户定「写空数组是什么意思」。
用户说不清楚这条是什么意思 —— 它是做 `documents` 合并时 agent 自己发现、自己入账的边角情况，不该挂着等人拍板。这里定掉。

**问题**：`documents` 清单写明体量闸要查哪几份文档。写成空数组时，钩子（`loadBudgetConfig`）当成「没写」、
照默认清单注入；闸（`_merge_documents`）照字面理解、清单空就什么都不查，然后报绿 —— 什么都没查的假绿。
三个仓都没这么写，所以是潜在的坑，不是在发生的问题。

**口径**：空数组（以及不是数组）= 没写这个键。两侧都按默认清单，闸另记一条 warning（`documents.empty` /
`documents.not_list`）。一个空清单关不掉检查；要少查一份，把它从清单里删掉。配置里压根没有 `documents` 键时
同样用默认清单但不提示。只改了闸这一侧（钩子本来如此）—— **不需要 bump 插件**。

**验证**：

- **基线**：测试先写、跑在旧脚本上 —— 钩子那条绿，闸那条红（`report.documents` 为空，确实什么都没查）。
  夹具里放一份超限的 `AGENTS.md` 当阳性对照：空数组若真能关掉检查，闸就报绿。
- **修后**：闸那条转绿（超限照常报红、warning 一条不多不少）；全套 `node --test` 135 条，直接跑与 CI 的环境变量下
  各一遍；钩子套件 79 条。新测试在 `tests/entrypoints.test.mjs`（根下的测试，不在插件目录里）。
- **不波及**：旧脚本与新脚本在 zcode-plugin、stock-agent、OpenScriptWriter 三个仓上的 stdout / stderr / 退出码
  逐字节相同 —— 正常配置下不多出任何提示。

**回流与重派生**（真源是技能 `assets/`，AGENTS.md「几处必须保持一致的东西」）：

- 技能分发源 `skills/doc-protocol/` 三份文件用 Edit 改：`assets/check-doc-budget.py`（`_merge_documents` 改为返回
  「配置 + warnings」，空 / 非数组回退默认清单）、`SKILL.md` 第七节补一段、`references/evidence.md` 在 E21 下面续。
- 安装态 `~/.agents/skills/doc-protocol/` 同轮用 Edit 重放同样的修改，整棵树 `diff -rq` 无差异（体检 F 面）。
- stock-agent 的派生实例 `scripts/check-doc-budget.py` 重放两处、头注 sha256 更新；去掉 8 行头注后与技能版
  逐字节相同，该仓闸的输出不变。书账是那个仓的第四百六十二段。两个文件在那边未提交。
- OpenScriptWriter 没有派生实例，只需新旧脚本各跑一遍比输出 —— 相同。

**账本对账**：🟡「`documents` 写空数组两侧不同」投影冷层后删除。

**提交**：本段写入时用户没有要求提交，改动都留在工作区（本仓与 stock-agent 各有未提交的文件）。

## 2026-11-30(第42段)评估 mattpocock/skills —— 可提炼；宜「先规范、少量 vendor，子 agent 最后」

**起因**：用户要分析上游 mattpocock/skills（MIT）能不能提炼开发规范，或做成子 agent 植入 ZCode。

**做了什么**：整包取到仓库外（commit `adadb05`，v1.3.2 之后未发版的主干；27 条已发布 + 9 条 in-progress + 4 条 misc），
规则源亲自读，各 skill 正文与文档集分四路并行读。ZCode 侧的加载器、清单预算记账、子 agent 可用性从程序包读出，并发探针实证。
沉淀两处：新技能 `.zcode/skills/zcode-host-internals/`（宿主内部机制 + 从程序包核实的做法）；
`upstream-skill-port` 补整包取法、被忽略字段的语义损失、清单成本指针。

**结论**（对照表在当时的会话里，这里留够下一次直接动手的部分）：

- **两层规范都值得提炼**。工程层是一条主流程 grill → to-spec → to-tickets → implement / implement-spec → code-review → retro，
  加四个底层词汇（tdd、codebase-design、diagnosing-bugs、domain-modeling）；写作层是 writing-for-agents 的
  「上下文指针 / 信息层级 / 完成判据 / 先导词 / 剪枝」，以及「只能人调 vs 模型可调」的二分。
- **整包 vendor 不划算**：27 条里 16 条是只能人调的编排型，靠 `disable-model-invocation` 实现，ZCode 忽略该字段 ——
  照搬会让它们变成模型可自动触发，还每条占清单预算。对应物是**命令**（零预算）。
- **子 agent 形式只适合能 AFK 的角色**（Standards 评审、Spec 评审、调研、自包含的实现票）。命名子 agent 的真正价值是
  **工具表成了硬约束**：上游 code-review、research 都出过递归扇出，作者拒绝在正文里加守卫（该宿主管）。
  当前宿主下调不到插件自带的 agent，只能落在 `.zcode/agents/`（未实测）。
- 与现有东西的重叠：`code-quality-review` ↔ `code-review`（缺 Spec 轴）；`regression-proof` ↔ `tdd` / `diagnosing-bugs`；
  skill-forge ↔ `writing-for-agents`（缺调用模式二分与拆分判据）。

**验证证据**：

- 取件：203 个文件 = 树里 204 个 blob − 1 个符号链接（Windows 无建链权限时 tar 回退拷贝失败，无害）。
- 子 agent 探针：`Agent type 'visual-judge' not found`、`'pdf:visual-judge' not found`，可用类型只有 `general-purpose, Explore`。
- 清单成本按代码里的记账公式、用真实文件实算：当前 38 条约 1.43 万字符 / 预算 2 万；只进 11 条模型可调的约 1.81 万；
  27 条全进约 2.27 万，越线后整份降级成只有名字；16 条只能人调的做成命令则 +0。
- 未实测：用户级 `~/.zcode/cli/agents/` 是否被加载；`model` / `thoughtLevel` 写法；自定义 agent 能否用 Skill 工具。

**账本动作**：+1 🟡「移植路线待用户拍板」。

**提交**：本段写入时用户没有要求提交，改动都留在工作区。

## 2026-12-01(第43段)mattpocock/skills 移植落地 —— skill-forge 加形态判定与清单用量，vendor 11 条，子 agent 手册

**起因**：第 42 段的评估结论由用户拍板成三件事：可优化的先做；子 agent 做成一份让用户手工建全局 agent 的文档；skill 只做模型可调的 11 条。

**执行前核实**（规划模式下宿主连子 agent 的 `node` / `gh` 也拦，三项留到执行开头）：

- 上游：标签 `v1.3.2`（commit `d1478fc`）与主干 `adadb05` 在这 11 个目录上只差 `domain-modeling` 的两个格式文件。按标签取。
- 用户级子 agent 目录是 `~/.zcode/agents/`，不是第 42 段和新技能里写的 `~/.zcode/cli/agents/`（那是运行输出目录）。
  读桌面应用主进程的 `resolveUserSubagentRoot` 才发现，探针复测确认：放对位置后新会话能派发，放错位置静默找不到。
- 会话的 model-io 记录每条只存对话尾部或增量，宿主日志也没有清单相关的记录 —— 清单用量只能按公式估算。

**做了什么**：

- **skill-forge**：`/skill-forge` 加「定形态」一步与五条写作要求，可产出命令；`/skill-audit` 加「清单用量」与「形态复查」两项；
  新增 `scripts/skill-budget.mjs`（按宿主的记账公式估算，应用自带的内置插件按上限报，并拿启动日志的 `skillRootCount` 自检）；
  Stop 钩子的抑制正则认命令路径，提示文案给出命令落点。
- **子 agent**：四个一次性探针会话实测后写成 `docs/operations/global-subagents.md` —— 用户级与项目级目录都加载、
  定义不热加载、`tools` 白名单生效、子 agent 能调 Skill 工具、插件自带的 agent 仍调不到。四个角色的完整定义在手册里。
- **vendor**：`plugins/mattpocock-skills/`，24 个文件逐个对上游 blob id；`VENDORED.sha256` 守零改动。
  根 README 双语、`marketplace.json`、`CONTRIBUTING.md`、`AGENTS.md` 的 vendored 条款、两个项目技能同步。
- **订正**：`zcode-host-internals` 升 1.0.1（目录、已实测的前言键、设置页字段、读 asar 的做法）。

**验证证据**：

- 全套 `node --test` 149 条（原 135 + 14），直接跑与体检环境（`PLUGIN_TELEMETRY=off CI=1`）各一遍全过；钩子套件 79 条。
- 变异检验：Stop 钩子的新测试在旧钩子上 2 红 2 绿（「命令路径放行」「文案含命令落点」红，两条守卫绿）；对新代码做三个变异
  （正则改回、去掉文案行、放回同名遮蔽的 bug），各有对应用例变红；vendored 测试对改了一字节的拷贝变红。
- 预算脚本用本会话的真实清单校准：上限 15,888，扣掉自检指出的 5 条未启用内置 skill 后与真值差 1 个字符。
- 审计 0 ERROR；体检 `--ci` 通过；相对链接 52 个可达；改动路径 `git check-ignore` 全部无输出；临时目录零残留。

**测试抓到的真问题**（都已修）：命令行 `--app-dir` 被存成带连字符的键而静默失效；后加进来的内置 skill 被同名遮蔽逻辑误删。

**账本动作**：🟡「移植路线待拍板」投影冷层后删除；「四个插件 README」一行收窄为三个（skill-forge 的已订正）；
+1 ⏳「GUI 更新安装后验证」、+1 🔴「手工建四个全局子 agent」、+1 🔴「是否调高 metadataBudget」。

**提交**：本段写入时用户没有要求提交，改动都留在工作区。

**补记1（同日，用户提出后改道）**：用户问 `mattpocock-skills` 该怎么装，认为它是给 Claude Code 的、ZCode 里很多调不了，
提出跟 `doc-protocol` 一样把可移植的放进 `skills/`。先实测再改：把 11 条临时放进项目级 `.agents/skills/`，宿主当场全部
列进当前会话的 skill 清单，`tdd` 经 Skill 工具加载成功、旁支文件路径正确 —— 「调不了」不成立，11 条都是不绑定 agent 的
标准 skill 目录，插件对纯 skill 只是多一层包装。

- **改了什么**：11 条移到 `skills/<名>/`；插件 `plugins/mattpocock-skills/` 与市场条目撤掉（不留两条通道）；
  来源说明、`LICENSE`、`VENDORED.sha256` 移到 `docs/upstream/mattpocock-skills/`，搬动后 24 个文件的哈希逐一复核未变。
  守卫测试改查仓库源（不再经 `pluginFile`），相对链接的检查收紧为只能指向同一个 skill 目录。根 README 双语、
  `CONTRIBUTING.md`、`AGENTS.md`、`skills/README.md`、子 agent 手册、三个项目技能同步。
- **代价**：失去插件的命名空间。`tdd`、`pr`、`research` 这些通用名装到用户级会遮蔽项目里的同名 skill —— 写进了来源说明
  与 `skills/README.md`。
- **装法**（给用户）：`cp -r skills/<名> ~/.agents/skills/<名>`，或拷进某个项目的 `.agents/skills/`；装完开新会话。
- **验证**：`node --test` 149 条（两种环境）；审计 0 ERROR；体检 `--ci` 通过；本机体检全绿 —— 用户已在 GUI 把 skill-forge
  更新到 1.2.0，A 面四方相等、B 面缓存逐字节一致、F 面对未安装的 11 条自动跳过。`accept-plugin-update.mjs` 通过，
  C 面把两个新测试跑在了安装缓存上（33 条）。验收脚本的日志对账因更新后没有新会话启动而跳过。
- **账本动作**：⏳「GUI 更新安装后验证」收窄为「新会话里跑 `/skill-audit`」；🔴「metadataBudget」一行改成按 `skills/` 的装法。

**补记2（同日，用户按手册建好四个之后的核对）**：用户贴出「新建子智能体」表单截图，问「可用工具」「后台运行」是否和手册不一样。
先读用户保存的四个文件，再直接派这四个 agent 各自自述工具表与上下文（不调工具），最后读表单代码对照。

- **手册错在三处，已改**：
  1. 表单字段表多列了五项。权限模式、最大轮数、禁用工具、技能、后台运行只在界面文案表里有词条，表单代码没有引用 ——
     按字节定位键名、数文案表区间之外的出现次数，五个键都是 0 次。真实表单只有七项。
  2. 工具一栏与界面的勾选清单对不上。清单固定九项，没有 `Skill`；文件里已有、不在清单里的工具名，界面保存时原样保留
     （`vnr` / `ynr` 两个函数）；「自定义」下全部不勾，保存出来等于「默认所有权限」。
  3. 后台运行不是 agent 的属性，是派发时决定的。`background` 键宿主会解析，但宿主核心与桌面应用里都没找到读它的地方。
  `zcode-host-internals` 里同样的错误一并订正（1.0.3），并补上「文案表里有词条 ≠ 表单里有控件」的核法。
- **四个 agent 的实测**（自述）：两个评审是 Bash、Read，AGENTS.md 已注入，没有 Skill；`researcher` 多了 Edit；
  `implementer` 用的是「默认所有权限」，拿到全部 MCP 工具的定义，有 Skill、没有 Agent。
  同一个三行问题的用量：`implementer` 约 5.6 万 token，其余三个约 6 千。
- **模型**：四个文件都固定成了同一个模型加最高推理档位，是用户在下拉里选的。「继承默认」保存时不写模型行。
- **留给用户的两个可选调整**：`implementer` 改成自定义工具并在文件里加 `Skill`；`researcher` 去掉 `Edit`。已入账本。
- **验证**：本轮只有文档改动（手册、技能）；相对链接与体量闸复核通过。

**补记3（同日，`Skill` 在界面上加不了）**：用户反馈「`Skill` 我在 GUI 上无法操作」—— 属实，勾选清单里没有它，只能在文件里给。

- **改动（仓库外）**：`~/.zcode/agents/implementer.md` 由 agent 直接编辑，在前言加了 `tools:`（Read、Edit、Write、Bash、Skill），
  用的是界面自己的竖排写法。`researcher.md` 的 `Edit` 是用户先在界面上去掉的（文件 00:36 改过）。
- **验证**：本会话里再派 `implementer`，拿到的仍是旧定义（全部工具）—— 运行中的会话不重读定义文件。另开一次性会话派发，
  自述工具为 Bash、Edit、Read、Skill、Write 加宿主给的协调工具，恰好是清单里的五个。探针会话已归档。
- **未做**：11 条 skill 还没装进任何技能根，`implementer` 提示词里要加载的 `tdd` 目前找不到。装法在 `skills/README.md`，并入活表那一行。
- **手册与技能**：「分两步」的说法改成「`Skill` 只能在文件里给，界面上做不了」。
- **账本动作**：🔴「可选：收窄两个子 agent 的工具表」投影冷层后删除。

## 2026-12-01(第44段)11 条 skill 装进用户级技能根 —— 逐字节一致、可加载；清单用量到 85%

**起因**：用户把 `skills/` 下那 11 条装到了 `~/.zcode/skills/`（连同 `doc-protocol` 也拷了一份过去），要求核对是否装对。

**核对**：

- 发现：宿主当场把 11 条列进了当前会话的 skill 清单，路径都在 `~/.zcode/skills/<名>/`，描述解析正常。
- 文件：11 个目录共 23 个文件，与仓库 `skills/` 逐字节一致（`diff -rq` 无输出；体检 F 面全部「分发源 = 安装态」）。
- 加载：用 Skill 工具加载 `domain-modeling`，正文完整，基目录解析到 `~/.zcode/skills/domain-modeling`，两个旁支文件的相对路径正确。
- 遮蔽：stock-agent（20 条）与 OpenScriptWriter（7 条）的项目级 skill 里没有与这 11 个名字相同的，不会被用户级遮蔽。

**两个发现**：

- `doc-protocol` 现在两处各一份（`~/.zcode/skills/` 新拷、`~/.agents/skills/` 原有），内容相同，ZCode 里 `.zcode` 那份生效。入账本。
- 清单用量：11 条只占 2,672 字符（用户级路径短）。实际总量约 17,007 / 20,000（85%），余约 3 千字符；
  脚本报的上限是 18,570（93%），其中含宿主没加载的 4 条应用自带 skill。是否调高预算入账本，等用户定。

**账本动作**：「装 skill 并量用量」一行收窄为「是否调高 metadataBudget」；+1 🔴「删除重复的 doc-protocol」。

**提交**：本段写入时用户没有要求提交，改动都留在工作区。

**补记1（同日，技能统一到 `~/.agents/skills`；子智能体改成文件分发）**：用户把 `~/.zcode/skills/` 清空，技能全部统一到
`~/.agents/skills/`，并要求子智能体照 `skills/` 的样子做成目录、一个 agent 一个文件，方便移植，也顺便解决
「`Skill` 在界面上加不了」。

- **技能核对**：`~/.zcode/skills/` 已是空目录；11 条与 `doc-protocol` 在 `~/.agents/skills/` 下与仓库逐字节一致；两处之间无重复。
  🔴「删除重复的 doc-protocol」随之结清。
- **新建 `subagents/`**：四个定义文件（前言 + 系统提示词）。正文从手册原来的定义块里程序化提取，不手抄；前言重写 ——
  `tools` 用设置页自己的竖排写法，`implementer` 里写进 `Skill`；不写 `model` / `thoughtLevel`（分发源不钉模型）；
  写明 `injectAgentsMd: true`。手册里的四个定义块删掉，只留指向；另写 `subagents/README.md`。
- **体检 F 面扩展**：加「`subagents/<名>.md` ↔ `~/.zcode/agents/<名>.md`」比对。模型与推理档位两行视作本机设置不比；
  前言结束线后的空行、换行符、文件末尾空白也不比；其余差一个字报红并指出行号。为此给 `scripts/healthcheck.mjs` 的主流程
  加了「被直接运行才执行」的判断，比对函数才能被测试导入。
- **测试** `tests/subagents.test.mjs`（6 条）：分发源规格（名字与文件名一致、描述必填、工具是列表且不含 `Agent`、评审角色只读、
  不钉模型）+ 比对的归一化。三个变异（去掉末尾换行归一化、不去模型行、不去结束线后的空行）各有对应用例变红。
  写测试时抓到一个真 bug：没有结尾换行的文件与有的文件归一化后不相等，手写的源文件会和界面保存的文件永远比不一致。
- **安装态同步**：本机四个安装态按分发源重铺，保留用户在界面上选的模型与推理档位。实质变化只有 `researcher` 去掉
  `Grep`、`Glob`（子 agent 本来也拿不到这两个）。
- **验证**：新会话里派四个 agent 各自自述工具，与分发源逐一吻合；本机体检 F 面子智能体四条全绿；
  `node --test` 155 条（原 149 + 6）两种环境全过；审计 0 ERROR；体检 `--ci` 通过。
  ⚠️ 本机体检第一次跑报 1 处硬失败，当时的输出只截了 F 面、没留下失败行，原因没查到；随后连跑三次都通过。
  那次与探针会话的四个子 agent 并发，负载是未经验证的猜测。
- **文档**：根 README 双语加「子智能体（手动安装）」一节；`CONTRIBUTING.md` 加目录树与「新增一个子智能体」；
  `AGENTS.md` 加分发源与安装态一致的规则；项目技能 `zcode-host-internals` 升 1.0.5。
- **账本动作**：🔴「删除重复的 doc-protocol」投影冷层后删除。

**提交**：补记写入时用户没有要求提交，改动都留在工作区。

**补记2（同日，手册并入 `subagents/README.md`）**：用户问 `docs/operations/` 是否该删 —— 该删。补记1 建 `subagents/README.md` 时，
「怎么装、设置页怎么改、分发源与安装态」在两份文档里各写了一遍。

- **合并**：手册里独有的三样（验收步骤、排错表、升级后的探针）并进 `subagents/README.md`，它是这个主题唯一的一份说明；
  删除 `docs/operations/`（未入 git，里面只有那一个文件），`docs/` 回到原来的四个目录。
- **跟着改的引用**：根 README 双语各两处、`docs/upstream/mattpocock-skills/README.md` 一处、项目技能 `zcode-host-internals`（1.0.6）、
  `CONTRIBUTING.md` 目录树里去掉 `operations`。
- **改引用时写错一处相对路径**：上游来源说明在 `docs/upstream/` 的下一层，回仓库根要上三级，写成了两级。链接检查抓到，已修。
- **新约定**：`subagents/` 里除 `README.md` 外每个 `.md` 都是一个子智能体（体检与测试按此认定），别的文档不放进去。
- **验证**：相对链接全部可达；体量闸通过；体检 `--ci` 通过；`tests/subagents.test.mjs` 6 条全过。

**提交**：补记2 写入时用户没有要求提交，改动都留在工作区。

**补记3（同日，提交）**：用户说提交。按约定分三笔，直接提交在 `main`，未推送：

- `e6e195c` —— 代码与配套文档（48 个文件）：skill-forge 的两个命令、Stop 钩子、预算脚本与版本 1.2.0；11 条 vendored skill 与来源说明；
  `subagents/` 分发源；体检 F 面的子智能体比对；四个新测试文件；根 README 双语、`CONTRIBUTING.md`、`AGENTS.md`。
- `4acdef4` —— 项目技能：`zcode-host-internals` 新增，`upstream-skill-port` 与 `plugin-update-acceptance` 更新。
- 本笔 —— 书账。

提交前订正了来源说明里的一句错话：我写过「上游把两个 `.sh` 标为可执行，Windows 上提交记为普通文件」，
查上游 git 树，它们本来就是普通文件（100644），可执行位只是整包下载时解压工具给的。仓库里的模式与上游一致。

提交前检查：`node --test` 155 条、钩子套件 79 条、本机体检八面全过，改动路径 `git check-ignore` 全部无输出。
⚠️ Mimosa 在每次 `git commit` 前都提示扫描结论不完整（`python_ast`、`library_source` 不可用，`callgraph` 只有部分），
按兼容策略放行。完整审计没有做，已入账本。

## 2026-12-01(第45段)skills.metadataBudget 核实并调到 30000 —— 只能手改用户级配置，探针实证生效

**起因**：账本挂着「要不要调高 `skills.metadataBudget`」。用户翻了设置，没找到这一项，不确定它是不是真的能改。

**核实**（读 `zcode.cjs` 0.18.0 与 `app.asar`，按可读名定位；事实已写进项目技能 `zcode-host-internals` 第二节，这里只留结论）：

- 键是真的：登记名 `skills.metadataBudget`，建会话时取用，拼清单时拿它和清单总长比。
- **只能手改** `~/.zcode/cli/config.json`：设置页没有这个控件（asar 里这个名字只出现在诊断包的脱敏函数里），
  没有环境变量，命令行覆盖项里没有；项目级 `zcode.json` / `.zcode/config.json` 里写了被静默丢弃。
- **值必须是裸的正数**。写成字符串、0 或负数，`loadFileConfig` 把整份用户级配置置空 —— 新会话里 hooks、MCP、
  插件启用状态全部回落到默认值，日志之外没有提示。
- **开新会话就生效**：`createZCodeApp` 是每个根会话调一次的工厂，每次从磁盘重读配置。
- **不会被 GUI 冲掉**：宿主核心写这个文件的九处都是先展开原对象、只改 `plugins` / `ui` 段；桌面应用写技能启停
  先展开已有的 `skills` 对象。
- 预算是阈值不是注入量：清单没超限时，调高它每轮注入的字符数一个不变。

**做了什么**：用户三选一，拍板「调到 30000，带探针」。

- 备份到 `~/.zcode/cli/config.json.bak-20261201-metadataBudget`，在 `skills` 段里插入一行（文本级插入，其余字节不动）。
- **探针一**：写成 100，用 CreateSession 在本工作区另开一个会话，让它不调工具、逐字抄清单的前三行，再回答
  「各行有没有描述」「有没有开场注入」。结果：每行只剩名字和路径，开场注入还在 —— 预算生效，整份配置没被拒。
- **探针二**：写成 30000，同样再问一次。结果：清单带回完整描述，开场注入还在。两次落盘后都回读到期望的数字，
  `skills` 以外的部分与备份相同。两个探针会话已归档。
- 估算脚本本来就按 `config.json` 里的值报数（`tests/skill-budget.test.mjs` 守着），改完再跑是 18,585 / 30,000。
  我先说了它「写死 20000」，读源码才发现说错 —— 没有改代码。
- 「值写错的后果」「GUI 不会冲掉」两条只读到代码，没有拿坏值实测。

**口径**：上一段记的「余约 3 千字符」以缺省 20000 为分母；分母现在是 30000，余约 1.1 万字符（按脚本的上限口径）。

**账本动作**：🔴「决定要不要调高 metadataBudget」投影冷层后删除；+1 🔴「`/skill-audit` 第 3 条出路补写法」。

**提交**：本段写入时用户没有要求提交，改动都留在工作区。

## 2026-12-01(第46段)README 对账与 CI 转绿修复 —— 根 README 等六份文档的过时说法已改，CI 的红是测试夹具依赖了临时目录的位置

**起因**：用户问 README 有没有同步到最新状态、能不能正式投入使用。

**核对范围**：根 README 中英文、CONTRIBUTING、四个插件 README、`skills/README.md`、`subagents/README.md`、
`docs/upstream/mattpocock-skills/README.md`；对着 `hooks.json`、命令目录、钩子源码、子智能体前言、安装记录、CI 工作流逐条核。

**对得上的**：四个插件的版本在插件清单、市场文件、两份 README、安装记录五处一致；钩子的事件与 matcher、命令清单、
子智能体工具表、memory-loop 与 entrypoints 的默认值、impeccable 的 24 个动词（数了 vendored 的命令表）与引擎版本，都与代码一致。

**改掉的过时说法**（都不在插件目录下，不需要 bump）：

- 根 README 中英文：`doc-budget.json` 的派生三节（账本 / 补记 / 段头）「也要同指一处，否则那两项检查不跑」是 11-30 之前的
  旧行为；现在默认跟随交接文档（`resolveDerivedPaths`），与 `AGENTS.md`、插件 README 说的正相反。改成只改 `documents` 一处。
- `skills/README.md`、CONTRIBUTING、mattpocock 来源说明：「装完开新会话或 `/clear` 才生效」—— 与同一份文档下文 12-01 的实测
  （当场可见）自相矛盾。
- 子智能体的拷贝命令 `cp subagents/*.md` 会把 README.md 一起拷进 `~/.zcode/agents/`（没有前言，宿主静默丢弃，只是多一份副本）；
  根 README 中英文与 `subagents/README.md` 改成列出四个文件。
- mattpocock 来源说明：「11 条合计四千字符量级，预算缺省两万」还是做成插件时的数；去掉数字，指向 `/skill-audit` 与 `metadataBudget`。
- 根 README 的测试覆盖注释补上工具规则那两个测试文件。

**GitHub CI 在 HEAD 上是红的**（`gh run list`：`63134f7` 那次 push 起就红着，此前没人看远端）：

- 失败的是 `tests/skill-budget.test.mjs`「没有配置与日志时用缺省预算…」。夹具拿临时目录当工作区，指望向上撞到 home 的 `.zcode`；
  Windows 的临时目录在用户目录之下所以本机绿，CI 的 `/tmp` 不在，那条备注就不出现。插件逻辑没错，是夹具依赖了平台。
- 修法：夹具自建带 `.zcode` 标记的假 home，经子进程的 `HOME` / `USERPROFILE` 指过去，走命令行入口取 `--json`；
  多断言一条「落在用户目录里的那条只算一次」。
- 证据：修前把 `TEMP` / `TMP` 指到用户目录之外，本机复现 1 红；修后两种位置各 6 绿。两个变异（判定恒假 / 恒真）分别 1 红 / 2 红，
  源文件还原后与改前逐字节相同。CI 的四步（语法检查、单测 155 条、钩子套件 79 条、`--ci` 体检）在 `CI=1 PLUGIN_TELEMETRY=off`
  下本机全过。⚠️ GitHub 上转绿要推送之后才看得到，本段写入时还没推。

**真实会话探针**（各开一个新会话，问完归档）：

- **`context[]` 注入**：临时放一份只带 `context` 的 `.agents/guardrails.json`（不带规则，不影响工具调用），新会话的开场出现了
  `[guardrails] 本项目约定（…/.agents/guardrails.json）:` 块。插件 README 里「`context[]` 没在真实会话里验证」从此不成立，
  只剩 `ask` 没验。临时文件已删，`git status` 无残留。
- **`/skill-audit`**：命令已注册，新会话一上来就按 1.2.0 的「检查项 0 清单用量」行事，随后卡在权限确认（新会话默认是 build 模式，
  要跑脚本得用户批准），没跑完。命令文档里的代码段照抄跑通：从安装记录取路径，输出「清单用量」一段，安装缓存与仓库源一致。
- **开场注入**：本会话就是在关掉原生 Project Memory 之后开的 —— 开场只有用户级钩子的三段注入，没有原生记忆那一块；
  当天几次用到 `MEMORY.md` 里的环境条目（GitHub 走 `gh api`、Bash 输出的编码、删文件走 node）。

**沉淀**：`regression-proof` 升 1.3.4 ——「本机绿 ≠ CI 绿」、夹具做法与复现法、推送后看一眼远端。

**没做的**：插件目录下那几处过时说法没动（动了就要 bump，见账本）；Mimosa 完整审计没跑；`ask` 没在真实会话里试。

**账本动作**：⏳「关掉原生 Project Memory 后看开场」投影冷层后删除；⏳「skill-forge 1.2.0 真实会话验证」收窄为「批准待确认的那个会话」；
🟡「三个插件 README 过时」补进 pg 的两条新说法；上一段新加的 🔴 并入新的 🟡「skill-forge 两处文档」；+1 🔴「体检加一面看远端 CI」。

**提交**：本段写入时用户没有要求提交，改动都留在工作区。

**补记1（同日，用户三项都选了「现在做」）**：分三笔提交并推送、四个插件一起 bump 订正、现在跑 Mimosa。

- **插件目录下的订正**（`a89a4ba`，只有文档与命令说明；版本号最后动，四处一致）：memory-loop / project-guardrails / impeccable
  三个 README 的「装完开新会话」改成「开新会话，或回到原会话再发一条消息」；pg README 的「`context[]` 未在真实会话验证」
  「`resume` 未单独实测」按实测改写；skill-forge README「确认文件就位」补 `scripts/`，`/skill-audit` 第 3 条出路补上
  「只能在用户级手改、裸正数、新会话生效」。版本：skill-forge 1.2.1、memory-loop 1.1.3、project-guardrails 1.1.15、impeccable 4.12.5。
  改后回归 155 条、钩子套件 79 条、`--ci` 体检、链接、体量闸全过；全量体检只剩 A、B 两面红（安装态落后，GUI 更新前属预期）。
- **Mimosa 深度扫描跑了两次**（带不带重点文件各一次，结果相同）：0 findings，依赖扫描不适用（仓库没有包清单）。但工具自评
  `runStatus: inconclusive`、`completeness: partial` —— 只选了 9 个文件（仓库有约 49 个代码文件），威胁建模与发现两阶段 partial，
  调用图部分不完整；提交时它的钩子仍提示 `python_ast`、`library_source` 不可用。它的契约写明 partial 阶段不得作全项目安全声明。
  - 不带重点文件那次：`scan-2026-12-01T01-13-49.825Z-61479ed927bc`，seal `sha256:fe427ba5…9d406`。
  - 带重点文件那次（给了 10 个上游脚本，实选 9 个）：`scan-2026-12-01T01-13-11.641Z-9a333d5082f2`，seal `sha256:0fc883e4…33d4`。
  - 产物在 `~/.mimosa/security-scans/project-eb188408037d48602e85a4ac/`。先跑的是带重点文件的那次，看到只选 9 个才怀疑范围被收窄，
    重跑不带重点文件的那次覆盖一模一样 —— 9 是工具对这一个仓库的选取结果，与重点文件无关。
- **提交**：`a89a4ba` —— 代码与配套文档（17 个文件：测试夹具、根 README 等六份文档、四个插件的文档与版本号、市场清单）；
  `f36b953` —— 项目技能（`regression-proof` 1.3.4、`zcode-host-internals` 1.0.7）；本笔 —— 书账。提交后推送，CI 结果以 `gh run list` 为准。
- **账本动作**：🟡「三个插件 README 过时」与 🟡「skill-forge 两处文档」投影冷层后删除；⏳「skill-forge 1.2.0 真实会话验证」改写成
  「四个插件 GUI 更新后生效」；🔴「Mimosa 完整审计」改写成「它的完整审计达不成，等定口径」。
- **没做的**：GUI 更新与验收要用户动手；`ask` 规则仍未在真实会话验证。

**补记2（同日，用户批准后 `/skill-audit` 在真实会话里跑完）**：跑的是安装态 1.2.0 的命令文本，在另一个会话里；
这里只记读它的结论之后的核实与修正。

- **验证点成立**：「清单用量」一段出数（18,585 / 30,000，62%）；项目级 7 条全部被宿主加载、无同名遮蔽、没有会被丢弃的。
  那个会话拿自己的真实清单对账：脚本 53 条里 4 条当次没注入，扣掉后约 1.70 万字符。
- **它报的问题，对着宿主源码（`NodeSkillAdapter`）逐条分了对错**：
  - 对：`/skill-audit` 的同名检查只列 `~/.zcode/skills/`，而用户级技能都在 `~/.agents/skills/` —— 空对空；
    规格检查用 `wc -c` 数字节而不是字符、只看首行；自检一句把插件根数当成条目数；
    估算脚本的注释「宿主不去引号」说反了（`parseScalar` 剥成对引号）。
  - 错：说 4 条技能的顶层 `license` 不合规 —— 宿主认的顶层键是五个，`license` 在内。错因是命令文档的表格漏了它。
- **修了什么**（skill-forge bump 到 1.2.2，趁 GUI 还没更新并进同一个版本）：
  - `skill-budget.mjs`：取 `name` / `description` / `when_to_use` 时按宿主剥成对引号（新导出 `hostScalar`），真实库上的估算
    从 18,585 变成 18,581；加 `--lint`（新导出 `lintSkill` / `lintReport` / `HOST_KEYS` / `DESCRIPTION_MAX`），按宿主规格
    逐条报字符数、顶层键、会不会被丢弃；自检一句改成「多出的是没启用的插件根，根数不等于条目数」。
  - `skill-audit.md`：四个技能根列全；规格表补上 `license`、写明多余键的真实后果；片段换成 `--lint`；
    描述质量一项写明截断规则。
  - 文档同步：skill-forge README、根 README 中英文的测试覆盖注释、`zcode-host-internals` 1.0.8（引号、五个键、四个根，
    更正校准那句）、`upstream-skill-port`（允许集补 `license`）。
- **证据**：`tests/skill-budget.test.mjs` 加三条（引号处理、清单行按剥引号后的值算、规格体检与排序），全套 158 条两种环境全过；
  五个变异（不剥引号 / 允许集去掉 license / 上限改成 2000 / 排序反了 / 去掉缺 description 的检查）分别红 3、2、2、1、1 条。
  真实库 `--lint`：53 条里 52 合规、1 条带提醒（用户级 `andrej-karpathy-perspective` 多一个顶层键 `type`，不是本仓的）、0 条会被丢弃。
- **没动的，等用户定**（那个会话按只读约定没改，这里也不替它定）：
  1. 子 agent 的事实，`zcode-host-internals` 第三节与 `subagents/README.md` 各写一遍，技能里还写着 README 是「唯一的一份说明」。
  2. impeccable 适配那次事故的叙述，`regression-proof` / `upstream-skill-port` / `plugin-update-acceptance` 各带一份；
     环境坑（Bash 吃反斜杠写了三处、`/tmp` 路径两处且解法不同、`~/.zcode` 别全盘 find 两处）按分工该进 memory。
  3. `history-scrub-unpushed` 是改写 git 历史的多步流程，建议改成命令。
  4. 5 条技能的描述被 250 截断，口语触发词丢了（同一个模板：触发句 + 「内容=」正文目录）。
- **账本动作**：⏳「四个插件 GUI 更新后生效」收窄（`/skill-audit` 出数一项已成立）；+2 🔴（收敛项、描述重写）。
- **提交**：补记写入时用户还没有就这一批说提交，改动留在工作区。

**补记3（同日，用户四项都选了推荐做法）**：描述一次改完、重叠现在收敛、`history-scrub-unpushed` 改成命令、做完一起提交并推送。

- **`history-scrub-unpushed` 改成项目级命令**：正文原样搬进 `.zcode/commands/history-scrub-unpushed.md`，把「先判断值不值得抹」
  提到最前，加一句「只由人触发」；技能目录删除。`.gitignore` 给 `.zcode/commands/` 放行（`.zcode/*` 原先把它吃掉）。
  宿主 CLI 实测能发现：`zcode commands list --json --cwd <仓库>` 列出 `project zcode history-scrub-unpushed`。
- **重叠收敛，两轮**。第一轮按审计报的六对定归属（每件事只留一个家，别处放指针）：
  - 子 agent 的写法、安装、设置页、排错归 `subagents/README.md`，技能里独有的几条事实并了进去（安装位的来历、前言里
    其余的键、插件 agent 调不到的线索）；`zcode-host-internals` 第三节只留三个探针和指针。
  - impeccable 那次量错引擎语义的经过归 `upstream-skill-port` 三.5，方法（夹具照真实信封摆、先读源码、真实会话复核）归
    `regression-proof` 3b；验收工具的夹具坑、遥测测试环境归 `regression-proof` 2b / 2c；钩子进程的 PATH 事实归
    `upstream-skill-port` 第五节；MCP 连接的日志证据归 `npx-mcp-startup-failure`（新开一节）。
  - 环境坑：Bash 吃反斜杠、`/tmp` 路径只在 `zcode-host-internals` 第一节记一处，另写进 memory-loop 收件箱两条候选
    （待蒸馏 5 条）；GitHub 哪些域名可达、`~/.zcode` 别全盘 find 指向项目记忆（那里已有）。
  - `context[]` 注入今天验证过了：从「真实会话里验不到的」挪进探针清单。

  第二轮来自独立复查（另开一个只读会话，按 `/skill-audit` 的检查项 3、4 读完六份技能与 README，跑了约 25 分钟）：
  - 它核出**丢事实 0 处**（跨文件指针 25 处、文内约 25 处逐个核到目标行）；描述 6 条均以触发条件开头，合计 136–207 字符；
    指针 3 处标签或措辞与目标不符；重叠还剩 26 处（5 处它认为可留）。
  - 按它的表又收了二十来处「半句复述」，3 处指针的措辞改准。
  - 它抓到一处**两份技能说法相反**的事实：PATH 里 Machine 与 User 谁在前。实测（PowerShell 读注册表的两段）：
    `D:\Env\nodejs` 在 Machine、`npm` 在 User，Bash 工具里的生效顺序也是 nodejs 在前；而 11-30 的日志显示 ZCode 启动 MCP
    用的是 `Roaming\npm` 那份。两处都改成如实陈述 —— 现象有日志为证，机制标为未查明，别按注册表顺序推断。
  - 它列为范围外的几处没动：`skill-audit` 命令文档与技能各写一遍规则（命令随插件分发，必须自包含）；CONTRIBUTING 对
    `subagents/README.md` 的摘要；impeccable README 对 PATH 的说明。
  - 第二轮改完没有再做独立复查，新增的指针对着目标自己核了一遍。
- **描述重写 5 条**（触发句挪到首句，去掉「内容=」目录）：拼接后的长度 207、181、136、198、172 字符，均未截断；
  `plugin-update-acceptance` 不再写死四个插件名。整份清单估算从 18,581 降到 17,938（60%）。
- **做法**：几十处小改动用一个仓库外的一次性补丁工具改 —— 每处给「原文 → 新文」，原文必须恰好出现一次，否则整份不落盘。
  实际拦下一次（记错了原文的断行）。整节替换走按标题定位的行级替换。
- **证据**：回归 158 条两种环境全过；钩子套件 79 条；`--ci` 体检、链接、体量闸全过；规格体检 52 条 0 条会被丢弃；
  改动路径 `git check-ignore` 无输出。
- **账本动作**：🔴「收敛项」与 🔴「描述重写」投影冷层后删除。
- **提交**：`8fe3e12` —— 代码与配套文档（10 个文件：估算脚本与测试、命令文档、版本号、根 README、CONTRIBUTING、`.gitignore`）；
  `48771bb` —— 技能（六份技能与 `subagents/README.md`；`history-scrub-unpushed` 从 skill 到命令，git 认成了改名）；本笔 —— 书账。

## 2026-12-01(第47段)四个插件 GUI 更新后的验收 —— 四层全过，四条真实会话探针成立

**起因**：用户在 GUI 更新四个插件并重启 ZCode，要求验收。装的是 skill-forge 1.2.2 / memory-loop 1.1.3 /
project-guardrails 1.1.15 / impeccable 4.12.5（激活清单的更新时刻 02:38Z）。照项目技能 `plugin-update-acceptance` 的四层走。

- **① 体检**：版本三方对账四个插件全相等；安装缓存与仓库源逐字节一致；八面全绿。
- **② 日志**（验收脚本 B 面，自更新时刻起 603 条）：插件解析两次都是 `completed`、诊断数 0（钩子 14 个）；本会话开场上下文
  已写入；`hook.run.failed` 0 条；每次已完成的工具调用都留下了各钩子的放行行；重启瞬间被中断的 7 个 MCP 后来都连上了。
- **③ 安装态行为**（C / D 面）：按路径启动入口的测试带着 `ACCEPT_INSTALLED=1` 在安装缓存上跑，36 条全过；impeccable 两条
  启动分支（Git Bash 的 PATH 走 `sh`，持久 PATH 走 `cmd.exe` 回退）引擎都报出 `gradient-text`，没被声明的 `.json` 不唤醒引擎。
- **④ 真实会话探针**（都在本会话里放，测完即收）：
  - guardrails 的 deny：规则在时哨兵命令被拒，工具结果是规则里的理由；删规则后放行；无残留。写规则文件那次没带出
    impeccable 的附加上下文（`.json` 被预过滤拦住）。
  - `context[]` 注入：另开会话，开场出现 `[guardrails] 本项目约定（…/.agents/guardrails.json）:` 与探针那一行。
  - impeccable 的 PostToolUse：渐变文字的 CSS 报 `gradient-text`，消息里的命令带着安装目录的 4.12.5 与 `impeccable.cmd`。
  - 项目声明过的扩展名：根目录放一份把 `.md` 声明进去的配置后，低对比度的 `.md` 报 `low-contrast`；删掉配置再写同样的文件，
    没有附加上下文。`hook.cache.json` 多出了本次探针的条目。
- **skill-forge 1.2.2 在新会话里**：安装态的命令文档带着第 46 段的订正（只能手改、裸正数、`--lint`、`license`、四个技能根）；
  照命令文档的检查项 0、2 用安装态的脚本跑（没走斜杠命令本身）：估算 17,938 / 30,000（60%），`--lint` 52 条里 0 条会被丢弃。
- **验不到的**（如实标注）：Stop 钩子、compact 重注入、`ask` 规则，只有直调覆盖；别的仓才看得到的效果（pg 对
  OpenScriptWriter 的开场体量块）没试 —— 未经同意不在别的项目里开新会话。
- **技能复检**：`plugin-update-acceptance` 1.6.1 —— 「项目声明过的扩展名」第 4 步说根目录配置「没被 git 忽略」，在本仓不成立
  （`.impeccable/` 被忽略），改成两种情况都写明，并提醒别拿 `git status` 干净当「已删」的证据。

**账本动作**：⏳「四个插件 GUI 更新后生效」投影冷层后删除。

**提交**：本段写入时用户还没有说提交，改动留在工作区。

**补记1（同日，用户说提交并更新相关文档）**：按约定分两笔，直接提交在 `main`，未推送：

- `09afd86` —— 项目技能（验收技能的那处订正）。
- 本笔 —— 书账：本段、账本投影、里程碑史（12-01 下半日的长期结论；并把里程碑史里两处「还没有提交」的过时指针
  换成提交范围）。

## 2026-12-03(第48段)子 agent 装了不被派发的根因与三层修复 — 宿主没有分配器；路由母本入库、description 改触发式、全局部署副本逐字对齐

**做了什么**：

- **根因**（读 zcode.cjs + 探针 + 派发记录）：宿主没有「按任务分配」这一步 —— 执行入口 `subagent_type ?? general-purpose`
  静默回落不报错；主模型选人只看清单行 `- <名>: <description> (Tools: …)`，系统提示词不在其中。本机 384 条派发记录里，
  四个自定义定义的 10 次全是 12-01 装完当天的验收探针。机制事实归档在项目技能 `zcode-host-internals` 三节
  （派发记录在 `~/.zcode/cli/agents/` 下的 `metadata.json`，类型字段是 `profileId`）。
- **修复三件**：① 新增 `subagents/AGENTS.md` 路由片段母本（场景 → 类型点名），README 新增「路由片段怎么用」一节，
  体检 F 面与 `subagents.test` 豁免该文件（它不是子智能体定义）；② `standards/spec/researcher` 三个 definition 的
  description 改触发式并同步安装态（`implementer` 保持 —— 按设计由人开票指派）；③ 用户全局 AGENTS.md 部署母本正文，
  脚本验证逐字一致。顺带：`check-md-links` 默认集补 `subagents/` —— 原默认集（根 `*.md`、`.agents/`、`docs/`）
  从未查过这个目录。
- 插件不配路由的理由（已对用户说明）：钩子自动触发、命令人调、技能自带 description；真正缺点名的只有子 agent 这层。

**验证证据**：158 测试全过；体检 F 面 4 定义全绿；链接检查 77 条（+8，恰为 subagents 目录的 8 条）全可达；
母本正文 == 全局部署副本 = true；`git check-ignore` 无输出；体量闸 exit 0（28 段，段头 0 畸形）。

**账本动作**：+1 行 🔴（路由实效的新会话验证）。

**提交**：`46a374e` fix(scripts) · `3754afa` docs(skills) · 本段 docs(handoff)。改动生效都要开新会话
（agent 定义会话启动时读、AGENTS.md 会话级注入）。

## 2026-12-03(第49段)Mimosa 提交门禁提示的根因与调优 — 密封插件只能行为观察；策略文件已调好误报清零；提示结构性无法根除，姿态待用户拍板

**起因**：用户要求修复「git commit 前 Mimosa 持续提示扫描结论不完整」（第 44 段补记3 遗留、账本挂着的那条）。

**诊断**（按 diagnosing-bugs 纪律；反馈回路 = 直调 git-gate veneer 喂合成 payload，2 秒一跑）：

- 插件 1.0.4 是密封分发（AES-GCM 密文 + veneer），读代码不可行；全部结论来自行为观察。
- 门禁每次 commit 前**现跑**审计（290 文件、五阶段、约 1 秒），与密封深扫无关 —— 藏走
  `~/.mimosa/security-scans` 提示一字不变。
- 消息选择逻辑：findings>0 → 报 findings + ask；findings=0 → 回落 INCONCLUSIVE 缺口清单（open 模式
  fail-open 放行）。
- 三缺口 ↔ doctor 一一对应：PyCG 未配置、Semgrep 进程不可用、JS 动态派发 callgraph（**结构性**；
  审计自己的 sealed coverage 五阶段全 completed 也留着这条）。垫真 python3、PATH 垫 pycg、
  `MIMOSA_HOOK_STATUS=quiet` / `GIT_GATE_MODE` 均无效；`FAILURE_MODE=strict` 会 deny 提交。
- `RegExp.exec()` 被误报为「Shell 执行策略违反」—— vendored 脚本三处全中。

**做了什么**：

- `mimosa policy init` 生成 `.mimosa/security-policy.json`（gitignored，换机器要重建），按本仓事实调优：
  `http:` + localhost 放行、`forbidShell` / `blockPrivateNetworks=false`（本仓脚本合法起 shell 连本地
  服务）。误报 17→0、真 findings 会拦 —— 门禁从「永远 INCONCLUSIVE 噪声」变成 graded 语义。
- Semgrep 托管运行时**安装失败**（2026-12-03）：CLI 内部 pip 对 PyPI 的下载 ETIMEDOUT（本机到 PyPI 约
  1 MB/min，Semgrep 全量拉不完）；`~/.zcode/mimosa-runtime` 留有失败 staging 残余（27 MB，重装前可整目录删）。
  装成后 `library_source` 码应消失、提示缩到只剩 callgraph 一码 —— 但 PyPI 网速不解决它就装不上，这是环境限制。
- PyCG：pip 用户级 site，doctor 不认 PATH，配置入口密封 —— 放过（本仓无 .py 源码）。

**验证证据**：直调探针 10+ 轮对照（藏密封扫描 / 垫 python3 / env 矩阵 / 策略开关逐个变量）；策略调优后
findings 17→10→3→0；探针用假 session_id，`.mimosa` 无 diag 残留；`git status` 干净。
⚠️ 直调探针在安装失败善后窗口出现过 4 连「安静」假象、随后复归 INCONCLUSIVE —— 直调结论要多次取稳再报，
单轮安静不算数。

**沉淀**：技能 `mimosa-gate-diagnostics`（新建）；`mimosa-guarded-edits` 1.6.0 补「写类子命令 + js 路径」
误拦形态；memory 收件箱 1 条候选（99b6762888bed3c4）。

**账本动作**：🔴「Mimosa 完整审计」收窄为「选收尾姿态」—— 技术侧完成，等用户二选一
（保留缩码后的提示 / `MIMOSA_NO_GIT_GATE=1` 关门禁）。

**提交**：本段写入时用户没有说提交，改动留在工作区（技能两份、HANDOFF、memory 收件箱）。

---

## 2026-12-30(第50段)jtstudio-code-review 入仓＋双仓文档对齐＋S6 安装态修复与收尾 — 双仓已对齐并推送，S6 路由/vendor/账本收尾就绪

**做了什么**：

- **插件技能入仓与双仓文档对齐**（`ac57954`、`1e9af22`；`minimax-code-plugin` `fd700ed`）：
  自研 `jtstudio-code-review` v1.1.0（`SKILL.md` 8,513 B + `references/report-template.md` 1,199 B）入 `skills/` 并同步至 `~/.agents/skills/jtstudio-code-review/`；9 份语言清单经查无版权／授权证据判不入公开仓（本机保留）；双仓 README、`skills/README.md`、`subagents/README.md`、`minimax` `NOTICE.md` 与安装路径对齐；11 条 vendor skill 与机制插件版本零改动。
- **审查建议 S1/S2/S7 补齐与授权推送**（`9b2c2d8`、`6fdef66`；`minimax-code-plugin` `e2cf988`）：
  修 `minimax` `install.ps1` 插件计数与 `mcode-plugin-dev` 路径（S1）、去 `skills/README.md` 本机绝对路径（S2）、同步 `mattpocock-skills/README.md` 与 `subagents/AGENTS.md` 路由指向（S7）、留存初审与复审报告；用户 16:35 授权后推送双仓（`zcode-plugin` `origin/main` = `6fdef66`，`health` 工作流 run `52713140451` success；`minimax-code-plugin` `origin/master` = `e2cf988`）。
- **S6 安装态修复与收尾包**（`c7c2f1e`、`95509dd` 及本轮清理提交）：
  重装 `doc-protocol` 至 `~/.agents/skills/doc-protocol`（4 档 raw/LF SHA-256 全同）、安装 4 份子智能体至 `~/.zcode/agents/`（排除 README/AGENTS）；A1 将 `subagents/AGENTS.md` 路由段落至用户级 `~/.zcode/AGENTS.md`；A2 将 `architecture-diagram`（上游 `Cocoon-AI/architecture-diagram-generator@d02a6f2`，MIT，v1.1，3 档 git blob 与上游 40 位全同）零改动 vendor 入 `skills/architecture-diagram/` 与 `docs/upstream/architecture-diagram-generator/`，同步 `skills/README.md`、根双语 README（技能数 13→14）与 `tests/vendored-skills.test.mjs` 守卫；留存 S6 审查报告 `docs/review/ZCODE_REVIEW_261230_s6_repair.md`。

**验证证据**：`node --test tests/*.test.mjs` 原先跳过的 7 条跨侧 Python 测试全转跑通过 + 新增 `architecture-diagram` 零改动守卫；`healthcheck` D 面体量闸恢复 exit 0，F 面 `doc-protocol`、4 份子智能体与 `architecture-diagram` 全绿；`check-md-links` 全可达。

**账本动作**：+3 行（A4/S8 换行符伪红、A5 自研技能缺失静默跳过、S4 短语触发词窗口）；更新第 48 段路由待办备注。

---

## 2026-12-30(第51段)目录 junction 迁移＋清理包 C1/C2 与 D1A/S1/S2 收尾 — 两 IDE 数据迁至 D 盘，双份清理与文档对账完成

**做了什么**：

- **目录 junction 迁移**（两 IDE 已关闭）：将 `C:\Users\Ben\.zcode` 合并 D 盘旧 cache 独有 63 档（含 `skills/` 8 目录与完整 `AGENTS.md`）后整体迁至 `D:\IDE\zcode-cache\.zcode`（32,358 档），旧 cache 改名 `.zcode_old_261230` 保留，建 junction `C:\Users\Ben\.zcode -> D:\IDE\zcode-cache\.zcode`；同法合并 `C:\Users\Ben\.minimax` 与 `D:\IDE\minimax code cache\.minimax`（独有 1,032 档 + 较新 410 档胜出、home 较新 532 档保留，共 2,638 档），旧 cache 改名 `.minimax_old_261230`，建 junction `C:\Users\Ben\.minimax -> D:\IDE\minimax code cache\.minimax`；双 junction 读写探针全过。
- **清理包与 C1/C2**（`70a4943`）：junction 迁移时由 D 盘旧 cache 带入的 `C:\Users\Ben\.zcode\skills\doc-protocol`（12-04 副本，与 `~/.agents/skills/doc-protocol` 双份）已移入回收桶，保留其余 7 个专属 skill；全局 `~/.zcode/AGENTS.md` 备份 `.bak_261230` 后修旧路径 `D:\Code\zcode-plugin` → `D:\Code\JTStudio\zcode-plugin` 并对齐路由；修 HANDOFF 段 50 标题/快照措辞与 S4 三状态词（C1）；同步 6 处 vendor 来源为两上游（C2）；留存 S6 收尾审查与迁移报告。
- **体检 F 面红面 12→16 成因**：junction 迁移使 `~/.zcode/skills/` 重新上线可见，其中 4 个 vendored skill（`diagnosing-bugs`、`prototype`、`research`、`wizard`）与 Windows 工作树存在纯 CRLF/LF 差异（同属账本 A4/S8 既有根因），非新增内容漂移。
- **D1A/S1/S2 与授权推送**：`subagents/AGENTS.md` 与 `subagents/README.md` 同步为 `jtstudio-code-review` 主审写法并与全局 `~/.zcode/AGENTS.md` 路由段逐字一致（D1A）；`CONTRIBUTING.md` 与 `AGENTS.md` 厘清两上游及守卫边界（S1）；更新 `.agents/memory/MEMORY.md` 的本机技能与 junction 事实（S2）；留存本次审查报告并推送 `main`。

**验证证据**：母本与全局路由段逐字一致；`node --test`、`check-md-links`、`check-doc-budget.py` 均通过（`subagents.test.mjs:43` CRLF 为既有项）。
