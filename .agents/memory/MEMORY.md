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
- **Bash 工具会吃掉一层反斜杠，`/tmp` 路径 node 不认**（2026-12-01 实测，前者一天踩四次）：命令文本与 heredoc 里
  连写的 `\\` 到 node 成了 `\`，正则当场语法错（单个的不受影响）；Git Bash 的 `/tmp` 在 node 里解析成 `<盘>:\tmp`，
  报 ENOENT。对策见技能 `zcode-host-internals` 第一节（`String.fromCharCode(92)` 拼反斜杠、路径用
  `split(path.sep).join('/')`、payload 走 `spawnSync` 的 `input`、`/tmp` 先过 `cygpath -m`）。
- **几个会挂人的坑**（2026-11-30 实测）：本机的 `rm` / `mv` 被 shim，非交互执行下会间歇性挂住，删文件、改名走
  node 的 `rmSync` / `renameSync`。别对 `~/.zcode` 全盘 `find`（很大，两分钟跑不完），要查的都在已知路径下。
  清理临时文件别碰 `$TEMP/zcode-bash-*`：那是 ZCode Bash 工具放本会话命令输出的目录。
- **本机技能分布与 `~/.zcode` junction**（2026-12-30 迁移更新）：`~/.zcode` 已为 junction 指向 `D:\IDE\zcode-cache\.zcode`（`~/.minimax` 亦为 junction 指向 `D:\IDE\minimax code cache\.minimax`）。跨 agent 共享技能装在 `~/.agents/skills/`；`~/.zcode/skills/` 另保留 7 个 ZCode 专属技能（`agent-reach`、`diagnosing-bugs`、`karpathy-skill`、`prototype`、`research`、`ui-ux-pro-max`、`wizard`，原重复的 `doc-protocol` 已移入回收桶）。查「用户级遮蔽项目级」需同时留意两处。子智能体的用户级目录只有 `~/.zcode/agents/`，写法与装法见 `subagents/README.md`。
- **用户级钩子在 `~/.zcode/hooks/`**：不属于本市场的四个插件；不是 git 仓库，别处也没有源文件，只此一份，
  要改只能就地改。开场注入里「[session-context] 仓库状态」那段就是它写的。
- **Mimosa 提交门禁的提示是结构性的，别再当 bug 修**（2026-12-03 实证）：门禁无 findings 时回落
  INCONCLUSIVE 缺口清单；三缺口里 PyCG 配置入口密封、Semgrep 托管运行时因 PyPI 网速装不上（失败残余在
  `~/.zcode/mimosa-runtime`）、callgraph 动态派发消不掉。`.mimosa/security-policy.json`（gitignored，
  换机器要重建）已调好：误报清零、真 findings 会拦。姿态二选一记在账本；诊断法与策略语义见技能
  `mimosa-gate-diagnostics`。

## 协作口径

- **记忆只用 memory-loop**（用户 2026-11-30 晚拍板，推翻当天的「先并用」）：ZCode 原生 Project Memory 由用户关掉，
  理由是 memory-loop 开销小、入 git、换设备带着走。收尾时只往 memory-loop 写候选。蒸馏不会自动跑，要用户说一声
  才做；做法照 `plugins/memory-loop/commands/` 里的命令文档手动执行：路径只信安装态 CLI 的输出，写完直调一次钩子
  看注入有没有被截断。
- **提交照这个来**（2026-11-30 确认）：用户说提交才提交；要开新改动而工作区还压着上一处的改动，先提交旧的再动手。
  直接提交在 `main`，不开分支、不推送（推送另等用户说）。按文件类型分三笔：代码与配套文档（含 `AGENTS.md`）／
  技能（`docs(skills)`）／书账（`docs(handoff)`）。提交说明只有一行中文主题「类型(范围): 做了什么」，不加任何尾注。
  提交信息里带源码文件路径时走 `git commit -F` 加文件，命令行不出现提交内容。
- **文档与代码同步**（用户 2026-11-29 要求）：改了插件的行为、默认值、命令或钩子配置，同一轮里对着代码核对并更新
  根 README 中英文、该插件 README、CONTRIBUTING，不等提醒。示例要能照抄生效，环境要求与性能数字要有实测依据，
  公开仓的插件 README 不留作者本机路径。
- **有依赖的 git 步骤别串在一条只打印退出码的命令里**（2026-11-30 踩过）：切分支 → 快进并入 → 推送串在一起，
  并入返回 1 而推送照跑，先推上去的是旧的 `main`，补做并入后又推了一次；并入为什么失败也查不到了，输出被丢了。
  每一步失败即中止（`&&` 或显式判断退出码），推送前再核一次本地分支等于预期提交，关键步骤的输出留档。
- **本地定时体检**：ZCode 里的自动化「每2天插件健康体检」，每 2 天 09:00 跑仓库的体检脚本，只报不修，
  有硬失败等用户拍板（2026-11-30 实查）。它和 GitHub Actions 的 CI 是两套传感器，但**都不看对方的结果**：
  CI 红了不会有人知道（2026-12-01 红了一夜才被翻出来），推完自己看一眼 `gh run list`。

## 相关仓库

- **stock-agent 在 `D:\Code\stock-agent`（私有 GitLab 仓），OpenScriptWriter 在 `D:\Code\SideProject\OpenScriptWriter`（私有仓）**
  （用户 2026-11-30 给出）：后者不在 `D:\Code` 一层下，照前者的位置找会扑空；它在 ZCode 的项目列表里叫「拾字」，
  按仓库名搜项目搜不到。OpenScriptWriter 没有体量闸的派生实例，用技能安装态跑；它提交纪律重，即使纯文档改动，
  提交前 cargo test / npm test / typecheck 都要过，别为小事去改它。stock-agent 有派生实例，技能脚本一改就要重派生
  （见 `AGENTS.md`）。
