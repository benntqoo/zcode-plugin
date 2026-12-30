# architecture-diagram（vendor 版）

上游 [Cocoon-AI/architecture-diagram-generator](https://github.com/Cocoon-AI/architecture-diagram-generator)（MIT）的
`architecture-diagram` skill，原样搬进本仓库的 `skills/architecture-diagram/`（零改动）。它是标准 skill 目录，
不绑定任何 agent：ZCode、Antigravity 以及其它读 `~/.agents/skills/` 的工具都能直接用。装法约定见
[skills/README.md](../../../skills/README.md)。

## 来源与版本

| 项 | 值 |
|---|---|
| 上游仓库 | https://github.com/Cocoon-AI/architecture-diagram-generator（MIT，Copyright (c) 2025 Cocoon AI） |
| vendored 版本 | `SKILL.md` 标示 Version 1.1；上游最后触及提交 `d02a6f2df62ac1557496773830d0e90197c952bc`（`d02a6f2`，2026-05-09） |
| vendored 来源 | 上游 `architecture-diagram/SKILL.md`（blob `1d19a61ef259ae87944baa4147fcfa70b5ce982a`）与 `architecture-diagram/resources/template.html`（blob `9b6a2d923a5ebed423f1ebb3fb22b3318270d9a0`） |
| 许可全文 | [`LICENSE`](LICENSE)（上游根 `LICENSE`，blob `a48e990ef73cb9aff2d684f2ca643c343906b7f0`） |
| 完整性 | [`VENDORED.sha256`](VENDORED.sha256) 逐文件记录哈希，`tests/vendored-skills.test.mjs` 守着「零改动」 |

## 怎么装

```bash
cp -r skills/architecture-diagram ~/.agents/skills/architecture-diagram
```

更新时重新复制；`node scripts/healthcheck.mjs` 的 F 面会比对 `skills/architecture-diagram/` 与用户级安装态是否逐字节一致。
