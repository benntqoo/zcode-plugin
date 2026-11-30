# HANDOFF 账本归档 — 2026-12

> `HANDOFF.md` 待办账本的冷层投影（doc-protocol §四「未完成投影」）：完成项一行一条入此，
> 活表删除原行。追加型，不回改。核对历史用 `git show <sha>:HANDOFF.md`。

- 2026-12-01 | mattpocock/skills 移植路线（第 42 段挂起）✅ 用户拍板成三件事并全部落地：可优化的先做（skill-forge 加形态判定与清单用量估算）、子 agent 做成手册（`docs/operations/global-subagents.md`）、只 vendor 模型可调的 11 条（先做成插件，同日按用户意见改回 `skills/`）。真实会话验证、手工建 agent 另见活表。证据见第 43 段及补记1 | 原账本行（第 42 段 🟡）
- 2026-12-01 | 按手册建四个全局子 agent 并逐个派发验收（第 43 段 🔴）✅ 四个已建（standards-reviewer、spec-reviewer、researcher、implementer），12-01 各派发一次并正常返回，自述的工具表与文件里的声明一致。工具表的两处可选收窄另见活表。证据见第 43 段补记2 | 原账本行（第 43 段 🔴）
- 2026-12-01 | 可选：收窄两个子 agent 的工具表（第 43 段补记2 🔴）✅ `researcher` 由用户在界面去掉 `Edit`；`implementer` 由 agent 在文件里加 `tools:`（Read、Edit、Write、Bash、Skill），新会话里自述工具恰为这五个加协调工具。`Skill` 只能在文件里给，界面的勾选清单没有它。证据见第 43 段补记3 | 原账本行（第 43 段补记2 🔴）
- 2026-12-01 | 删掉重复的 `doc-protocol` 安装（第 44 段 🔴）✅ 用户把 `~/.zcode/skills/` 清空，全部技能统一到 `~/.agents/skills/`；11 条与 `doc-protocol` 在那里与仓库逐字节一致，两处之间无重复。证据见第 44 段补记1 | 原账本行（第 44 段 🔴）
