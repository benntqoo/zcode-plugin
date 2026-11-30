<!-- memory-loop -->
# 项目记忆

真值载体优先：规则看根 `AGENTS.md`，待办看 `.agents/HANDOFF.md`，做法看 `.zcode/skills/`，细节看 docs。
这里只放它们没写、但会复发的事实；每条带日期，被推翻就当场改。注入时有长度上限，宁少勿杂。

## 本机环境（换机器会变，用到先核一眼）

- **GitHub 直连不通，API 通**（2026-11-30 实测）：`github.com` 的页面与 `git clone` 超时或被重置；`api.github.com`、
  `codeload.github.com`、release-assets、`registry.npmjs.org` 可达。读仓库内容、取上游产物、取发布件直接走
  `gh api` / `gh release download`，别先试 WebFetch 或 clone。配方在技能 `upstream-skill-port`。
- **Bash 工具的 stdout 按 GBK 解码**（2026-11-30 实测）：`grep` 中文文档输出整段乱码，Read 工具读同一文件正常。
  中文文件用 Read；Bash 里只用 ASCII 模式取行号再 Read。heredoc 传给 node 的中文是 UTF-8，无损。

## 协作口径

- **记忆两套并存**（用户 2026-11-30 拍板）：ZCode 原生 Project Memory 与 memory-loop 不二选一，先并用观察；
  收尾时两边各按各的规则写，不为避双写只写一边。原生那套是机器本地的，不随仓库走：索引每个会话注入，
  还会在后台把会话记录自动蒸馏成记忆文件（agent 没调用也会写）。要不要收敛由用户点名，触发线见 HANDOFF 账本。
- **有依赖的 git 步骤别串在一条只打印退出码的命令里**（2026-11-30 踩过）：切分支 → 快进并入 → 推送串在一起，
  并入返回 1 而推送照跑，先推上去的是旧的 `main`，补做并入后又推了一次；并入为什么失败也查不到了，输出被丢了。
  每一步失败即中止（`&&` 或显式判断退出码），推送前再核一次本地分支等于预期提交，关键步骤的输出留档。

## 相关仓库

- **stock-agent 在 `D:\Code\stock-agent`，OpenScriptWriter 在 `D:\Code\SideProject\OpenScriptWriter`**（用户 2026-11-30
  给出）：后者不在 `D:\Code` 一层下，照前者的位置找会扑空。OpenScriptWriter 没有体量闸的派生实例，用技能安装态跑；
  stock-agent 有派生实例，技能脚本一改就要重派生（见 `AGENTS.md`）。
