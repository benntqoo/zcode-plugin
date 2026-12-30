<!-- 路由片段母本：把下方从「# 子 agent 派发」起的整段复制进你的 AGENTS.md ——
     用户级 ~/.zcode/AGENTS.md 全局生效，项目根 AGENTS.md 只该项目生效；
     用法见同目录 README「路由片段怎么用」。改路由先改本文件，再同步到各机器的 AGENTS.md。 -->

# 子 agent 派发（常驻规则）

派子 agent 必须点名 `subagent_type`：宿主不按任务分配，`subagent_type` 缺省一律落 `general-purpose`。
下面按场景路由；四个自定义类型装在本机 `~/.zcode/agents/`（分发源与写法见 zcode-plugin 仓库 `subagents/README.md`）：

- **代码评审**（`code-review` skill，或任何「审这段 diff / 这次改动」的请求；JTStudio 流程改用 `jtstudio-code-review` 作主审裁决，两轴子 agent 作并行辅助）：同一条消息并行派
  `standards-reviewer` + `spec-reviewer`，两轴互不可见。派发消息带：diff 命令（`git diff <定点>...HEAD`）、
  提交清单；standards 轴另列规范来源文件（AGENTS.md、CONTRIBUTING 等），spec 轴另给需求原文或文件路径。
- **调研查证**（`research` skill，或「查 X 的官方说法 / 帮我调研 X」）：后台派 `researcher`，
  让它把带引用的结论写成仓库里的一个 Markdown 文件。
- **自包含实现票**（用户给了一张写明范围与测试缝的票时）：派 `implementer`（独立 worktree + tdd 竖切）。
- **大范围搜代码、跨多文件定位**：内置 `Explore`；其余多步杂务用 `general-purpose`。

派发报 `Agent type 'X' not found` = 该类型没装，或本会话启动早于安装 —— 开新会话再试。
