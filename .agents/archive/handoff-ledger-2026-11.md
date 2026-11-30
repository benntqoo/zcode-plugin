# HANDOFF 账本归档 — 2026-11

> `HANDOFF.md` 待办账本的冷层投影（doc-protocol §四「未完成投影」）：完成项一行一条入此，
> 活表删除原行。追加型，不回改。核对历史用 `git show <sha>:HANDOFF.md`。

- 2026-11-14 | 开场注入切换到真账本 ✅ 已验证（第 20 段会话，cwd=`zcode-plugin`）：SessionStart `[entrypoints]` 块列出账本 3 行与表一致、无死行、体量状态在场 | 原账本行（§十八）
- 2026-11-14 | impeccable 插件安装 + 引擎预热 + E2E 验收 ✅ 全链路通过（第 22 段：设计钩子 editCount=4 / detect 修前 4→修后 2 / 负对照 0 命中；夹具三件套定稿 `D:\Code\impeccable-test\`） | 原账本行（§二十）
- 2026-11-14 | skill-forge 更新 1.1.3 ✅ GUI 更新完成（13:21，安装缓存与仓库源 `diff -r` 全绿） | 原账本行（§二十一）
- 2026-11-14 | memory-loop 重装 1.0.1 ✅ 同批 GUI 更新完成，diff 全绿 | 原账本行（§十八）
- 2026-11-14 | project-guardrails 重装 1.1.2 ✅ 同批 GUI 更新完成，diff 全绿 | 原账本行（§十八补记）
- 2026-11-15 | taste-skill 安装 + 首个真实建站 E2E ✅ GUI 实测 `GATE: PASS`（修正轨迹 29→20→12→6→5→1→PASS，跨 4 个 build，无 waiver、无改 kit；截图五宽度+layout/tiles 落盘；brief 外事实抽查干净；Stop 桥生产实录 gate.json history `hook host=claude decision=allow`；安装缓存与仓库源 `diff -r` 全绿；调试打法沉淀 `taste-skill-test\.zcode\skills\taste-skill-gate-debug`） | 原账本行（§二十三）
- 2026-11-15 | 三插件 GUI 更新到 sf 1.1.5 / ml 1.0.3 / pg 1.1.4 ✅ healthcheck 五面全绿（定时体检 automation-b49840a1 第 1 轮：A 三方对账含激活口径、B 缓存逐字节、C 审计 0 ERROR、D 体量闸、E 遥测 137 条） | 原账本行（§二十五 ⏳）
- 2026-11-21 | 三插件 GUI 更新到 sf 1.1.6 / ml 1.0.4 / pg 1.1.5 ✅ healthcheck 五面全绿且遥测插件名归位（A 三方对账含激活、B 缓存逐字节、C 0 ERROR、D exit 0、E 按插件 {pg 2603, ml 94, sf 83}；"cache" 631 条系修复前残留，最后一条停在 11-19 01:27，随轮转淘汰） | 原账本行（§二十六 ⏳）
- 2026-11-28 | ml 1.0.5 / pg 1.1.6 的 GUI 更新验证 ✅ 激活口径已达标（installed_plugins.json 实查 = 1.0.5 / 1.1.6）；缓存逐字节比对未在该版本上做，由后续 ⏳（1.0.6 / 1.1.7）一并覆盖。投影行 2026-11-29 补录——11-28 只删了活表行、漏了冷层 | 原账本行（§二十七 ⏳）
- 2026-11-29 | 公开仓原始候选随 push 公开 ✅ 已消解：`.gitignore` 忽略 `.agents/memory/` 下的 `inbox/`、`candidates.jsonl`、`state.json`，已入库的 `candidates.jsonl` 出库（本仓存量 11 条，审计无密钥值、无用户目录路径）。按仓库可见性分流——另两个私有仓的收件箱入库，只忽略旧版两个文件。未了：这 11 条仍在未推送的提交 `939ab76` 里，见 §29 补记2 | 原账本行（§29 补记1 🔴）
- 2026-11-29 | memory-loop 候选格式与内容重做 ✅ ml 1.1.0：停止自动抓取，候选改由 agent 收尾时 `/memory-add` 写入（一条事实一个文件）；三仓未蒸馏的存量候选已逐条读完并蒸进各自 `MEMORY.md`（§29 补记2） | 原账本行（§29 补记1 🔴）
- 2026-11-29 | pg 1.1.7 的 GUI 更新验证 ✅ 激活 1.1.7 = manifest，安装缓存与仓库源逐字节一致（healthcheck A / B 面实查）。ml 1.0.6 只核实了激活口径，缓存比对没在该版本上做（仓库源已前进到 1.1.0），由新的 ⏳（ml 1.1.0）覆盖 | 原账本行（§28 ⏳，pg 部分）
- 2026-11-29 | ml 1.1.0 的 GUI 更新验证 ✅ 激活 1.1.0 = manifest，安装缓存与仓库源逐字节一致（healthcheck 八面全绿）；用安装态副本在临时项目里跑通 add → pending → SessionStart 注入「待蒸馏 1 条」→ clear-inbox 清空。开场那一项是直接调用安装态钩子脚本验证的 | 原账本行（§29 补记2 ⏳）
- 2026-11-30 | 未推送提交历史里的原始候选 ✅ 已抹除：本地重建 7 个未推送提交（候选文件只存在于前 4 个），随后推送；文档与提交说明里的引用同步换成新哈希，对照表见 §31。旧链留在本地分支 backup/pre-scrub-20261130，不进远端。承接上面 11-29 那行的「未了」 | 原账本行（§29 补记2 🟡）
- 2026-11-30 | pg 1.1.8 / sf 1.1.7 的 GUI 更新验证 ✅ 激活 = manifest，安装缓存与仓库源逐字节一致（healthcheck 八面全绿）。纯文档改动（README）带 bump，为的是让安装缓存与仓库源重新一致 | 原账本行（§30 ⏳）
- 2026-11-30 | taste-skill 轨二（slop 审计 / 重设计）+ description 自动触发观察 ✅ 随插件移出市场而失效（第 32 段，用户拍板）：不再是市场件，轨二无从跑；行里指向的夹具目录 `D:\Code\taste-skill-test\` 也已不存在 | 原账本行（§二十三）
- 2026-11-30 | impeccable / taste-skill 的 re-vendor runbook「三处版本号对齐」✅ impeccable 插件 README 已改成四处并改为按 tag 取件（第 32 段，随 4.12.0 re-vendor）；taste-skill 部分随插件移出而失效。改动未提交 | 原账本行（§30）
- 2026-11-30 | impeccable 4.12.0 的 GUI 更新 + taste-skill 卸载 ✅ 注册表实查：激活 impeccable = manifest = marketplace = 4.12.0，taste-skill 已不在 `installed_plugins.json`；安装缓存与仓库源逐字节一致，healthcheck 八面全绿（第 32 段补记1）。原想另留「预过滤在真实会话生效」的 ⏳，实测没有可用的观测标记，未入表（依据与原因见第 32 段补记1） | 原账本行（§三十二 ⏳）
- 2026-11-30 | impeccable 上游 issue 跟进 ✅ 上游已回应：PR pbakaus/impeccable#1687（2026-11-27 并入 `next`）把三条规则在文件扫描 / URL 扫描下的读法写进 `docs/CLI-CONTRACT.md`，正文写 `Fixes #1470`；issue 等 `next` 落到默认分支 `main` 后自动关闭，上游没有要求我们回复或拆分。该文档不在本插件 vendor 的范围内，插件无改动。对方对我们两处推断的订正见第 33 段补记1。没有在上游留言 | 原账本行（§二十二 🟡）
- 2026-11-30 | 四个插件的 GUI 更新验证（sf 1.1.8 / ml 1.1.1 / pg 1.1.9 / impeccable 4.12.1）✅ 激活 = manifest = marketplace，安装缓存与仓库源逐字节一致（healthcheck 八面全绿）；新会话三段注入在场。另做了安装态直调（五入口 fail-open、账本索引、impeccable 两条启动分支）与两条真实会话探针（guardrails 的 deny、impeccable 的 PostToolUse），证据见第 34 段；代码提交 `a81ce02`、技能提交 `fd4f775` | 原账本行（第 33 段 🔴）
- 2026-11-30 | doc-budget.json 派生节路径跟随交接文档 ✅ pg 1.1.10 与 doc-protocol 脚本：ledger / addenda / segmentHeader 的 path 缺省 None / null = 跟随 documents 的 handoff 条目，显式字符串才另指。修前同一夹具三项「未检」、exit 0 且钩子不注入；修后三节真检、exit 1、注入生效。技能分发源与安装态逐字节一致，stock-agent 的派生实例已同步；证据见第 35 段 | 原账本行（第 29 段 🔴）
- 2026-11-30 | 审查遗留三条小项（第 33 段的 m7–m9）✅ 根 README 双语的安装要求补 Node ≥ 22.7（依据实测：skill-forge 的 `.js` 钩子依赖 22.7 起默认开启的模块语法探测）；impeccable 插件 README 加 ignore 命令的 shell 换写（四种写法实测写入一致）；「约 85 ms」换成 ZCode 日志里的实测分布并附复核命令。impeccable 进到 4.12.2。证据见第 35 段补记1 | 原账本行（第 33 段 🔴）
- 2026-11-30 | ZCode 原生 Project Memory 与 memory-loop 二选一 ✅ 用户拍板不二选一：两套并存、先并用观察（还不确定原生那套的具体作用，目前开销可忽略）。原挂起项据此结清；观察点另立一行 🟡，带重评触发线。证据见第 35 段补记2 | 原账本行（归档主题节七 🟡）
- 2026-11-30 | pg 1.1.10 与 impeccable 4.12.2 在更新后的第一个新会话里正常生效 ✅ 第 36 段的会话就是那个新会话：插件解析事件晚于两个插件的更新，0 诊断；开场账本注入在场；另用 Write 写带渐变文字的探针 CSS，工具结果里出现引擎的附加上下文，命令路径带 `impeccable\4.12.2\…\impeccable.cmd`（版本与实际走的分支一并得证） | 原账本行（第 35 段 ⏳）
- 2026-11-30 | jev-decisions 的 MCP 在新会话里连上 ✅ 当天日志里唯一一条 `mcp.server.connected`（`plugin:jev-decisions:jev`）就在第 36 段的会话，MCP 启动汇总的工具数多出 11 个 `jev_*`。`TYPESAFE_API_KEY` 仍未配置，工具本身没调用过 | 原账本行（第 34 段补记1 ⏳）
- 2026-11-30 | `hook-core.mjs` 否认表的前提 ✅ 证实**不成立**，漏扫已修：引擎的 `hook` 动词同样读项目的 `detector.extensions`（引擎 0.1.32 实测），声明过的扩展名照扫，名单上的类型在 4.12.0–4.12.2 里漏扫。wrapper 放行前先查项目配置（取引擎行为的超集）；impeccable 进到 4.12.3，待 GUI 更新（见活表）。证据见第 36 段 | 原账本行（第 33 段 🟡）
- 2026-11-30 | `ledger.to` 为空的语义 ✅ 用户拍板以钩子为准（止于下一个同级或更高级标题）：Python 真源改对，安装态与 stock-agent 的派生实例同步，两套回归里的一致性断言对旧脚本必红、对新脚本全绿；pg 的 README 与注释改对，进到 1.1.11，待 GUI 更新（见活表）。证据见第 36 段 | 原账本行（第 33 段 🟡）
- 2026-11-30 | impeccable 4.12.3 与 project-guardrails 1.1.11 的 GUI 更新验证 ✅ 体检八面全绿。4.12.3 的修复在真实会话里验过：仓库根声明 `.md` 后写 `.md`，工具结果出现引擎附加上下文（报 `low-contrast`）；撤掉声明则放行。第一次探针没过是夹具摆错了位置（声明放在子目录），由此订正了引擎的项目根规则，并进到 4.12.4（只改注释与文档）。pg 这次只改注释与 README，开场注入在场、安装缓存逐字节一致。证据见第 36 段补记1 | 原账本行（第 36 段 ⏳）
- 2026-11-30 | skill-forge 的钩子脚本改成 `.mjs` ✅ 四个 ESM 语法的 `.js`（两个入口 + `io` / `project` 两个库）连同 `hooks.json`、文档、测试里的路径一起改；`tests/esm-suffix.test.mjs` 守着「不留 `.js`、`hooks.json` 指向的脚本存在且是 `.mjs`、关掉模块探测也能启动」，修前三条全红。skill-forge 进到 1.1.9。证据见第 37 段 | 原账本行（第 35 段补记1 🟡）
- 2026-11-30 | `doc-budget.json` 的 `documents` 按 `id` 合并 ✅ 清单里带 `id` 的条目与默认里同 `id` 的条目做字段合并（默认为底、仓库覆盖），只写 `id` / `path` 不再丢 `maxLines` / `maxBytes` / `required`；钩子 `mergeDocuments` 与闸 `_merge_documents` 同语义，对旧代码必红。project-guardrails 进到 1.1.12。发现未改：空数组两侧不同（见活表）。证据见第 37 段 | 原账本行（第 35 段 🟡）
- 2026-11-30 | 入口兜底后留痕 ✅ 三份 io 库加 `emitFailOpen`，六个入口（含此前不在列表里的账本索引入口）的顶层 catch 改调它：遥测里记成 `fail_open` 并带错误摘要，体检 E 面单独列出。三个插件各进一位（sf 1.1.9 / ml 1.1.2 / pg 1.1.12）。证据见第 37 段 | 原账本行（第 33 / 36 段 🟡）
- 2026-11-30 | `from` / `to` 写成非法正则时两侧一致 ✅ 闸改成与钩子一样回退成字面量前缀匹配，并记一条 warning；此前直接崩、没有任何报告。真源、安装态、stock-agent 的派生实例三处一致。证据见第 37 段 | 原账本行（第 36 段 🟡）
- 2026-11-30 | 协议说「用 `from` / `to` 圈定空区间」而实现退化成全文区间 ✅ 两侧改成：显式 `from` 一行都没命中即空区间；`from` / `to` 都不命中视为明确声明、不提示，只有 `from` 不命中才记 warning（多半是写错了）。`from` 缺省与表格块不受影响。OpenScriptWriter 一个字没改：闸零违规零 warning、账本区 0 行。project-guardrails 1.1.12 里，待 GUI 更新。证据见第 37 段补记2 | 原账本行（第 37 段补记1 🟡）
- 2026-11-30 | 四个插件的新版本在 GUI 里更新并验证（impeccable 4.12.4 / skill-forge 1.1.9 / memory-loop 1.1.2 / project-guardrails 1.1.13）✅ 体检八面全绿、安装缓存逐字节一致；六入口兜底、guard 规则、impeccable 两条启动分支直调全过；真实会话探针（deny、PostToolUse、项目声明扩展名）全中；OpenScriptWriter 的开场体量块只剩「HANDOFF … · AGENTS …」，「活账本 …(5 死行)」没了。弯路：第一次更新装进去的 pg 1.1.12 是旧快照（版本号先 bump、镜像拍到半成品），再 bump 到 1.1.13 才到位。skill-forge 的 Stop 与 compact 重注入只有直调覆盖。证据见第 38 段及补记1、补记3 | 原账本行（第 37 段 ⏳，第 38 段两次收窄）
- 2026-11-30 | pg：README 示例规则 `Write` + `\.env$` + `ask` 对带内容的写入永不命中 ✅ 改成逐字段匹配：`matchFields` 一个字段一项，`evaluate` 对每个字段各试一次、任一命中即命中；20000 字符改成总量上限。基线 4 红 6 绿，变异检验四个实现点各有用例把守。project-guardrails 1.1.14 里，待 GUI 更新（见活表）。证据见第 39 段 | 原账本行（第 38 段 🔴）
- 2026-11-30 | project-guardrails 1.1.14 在 GUI 里更新并验证（guard 规则逐字段匹配）✅ 体检八面全绿、安装缓存逐字节一致；直调 29 条全过（README 示例规则带 `content` 的写入得到 `ask`、横跨字段的模式不再命中）；真实会话里用同形态的 deny 规则探针：带 `$` 的规则对带内容的写入被拒，删规则后放行。证据见第 39 段补记1 | 原账本行（第 39 段 ⏳）
- 2026-11-30 | 记忆机制两套并存（ZCode 原生 Project Memory + memory-loop），观察后再定是否收敛 ✅ 用户当晚拍板：只用 memory-loop，原生由用户关掉（理由：开销小、入 git、可跨设备）。关闭前把原生独有的七条持久事实迁进 `.agents/memory/MEMORY.md`（2271 字符，注入无截断）。关闭是否生效待新会话核实（见活表）。证据见第 40 段补记3 | 原账本行（归档·七 / 35 🟡）
- 2026-11-30 | `doc-budget.json` 写 `"documents": []` 时两侧不同：钩子回退默认清单，闸什么都不检查 ✅ 定为「等于没写这个键」：两侧都按默认清单，闸另记 warning（`documents.empty`）。只改闸（技能真源 + 安装态 + stock-agent 实例重派生），钩子本来如此、不 bump。新测试对旧脚本必红；三个仓的闸输出不变。证据见第 41 段 | 原账本行（第 37 段 🟡）
