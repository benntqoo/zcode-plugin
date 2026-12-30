# skills/

本仓库的**技能源库** —— 与 `plugins/` 平行、彼此独立。

| | `plugins/` | `skills/`（本目录） |
|---|---|---|
| 单元 | 一个插件（可含 skills / commands / hooks / mcpServers） | 一个技能（`SKILL.md` + 可选 `references/`、`assets/`） |
| 分发 | 走市场：`marketplace.json` 的 `plugins[]` | **无独立分发通道** —— 手动复制或软链到用户级 |
| 生效 | 安装插件后开新会话（或回到原会话再发一条消息） | 落到技能根即可，当前会话就能看到 |

## 安装一个技能

ZCode 的用户级技能根有两个（源码确认）：`~/.zcode/skills/` 与 `~/.agents/skills/`。
后者是跨 agent 共享位（同一份目录也被其它客户端读取），**推荐装这里**。

```bash
# 复制
cp -r skills/<name> ~/.agents/skills/<name>

# 或软链（改本仓库文件即生效，适合开发中）
ln -s "$(pwd)/skills/<name>" ~/.agents/skills/<name>
```

更新：复制方式需重新 `cp`；软链方式免更新。装完**当前会话就能看到** —— 宿主按指纹给 skill 清单补发新增或改动的条目
（2026-12-01 项目级实测）；没出现再开新会话。

**改完正文必须同步安装态并核对**（2026-10-16 立的判据 —— 曾因「只改一侧」分叉成两条谱系）：

```bash
cp -rf skills/<name>/. ~/.agents/skills/<name>/      # 同步
diff -r skills/<name> ~/.agents/skills/<name>        # 必须无输出
```

`diff` 有输出即为**双源**：谁都不是超集，两侧各自演化（实例见 `doc-protocol/references/evidence.md` E15）。
装了会拦「用 `cp` 覆盖源码」的安全钩子时，改用编辑器在安装态那一侧**重放同样的修改**，同样以 `diff` 收尾
（重放容易漏行，没有这一步就是静默半同步）。仓库根的 `node scripts/healthcheck.mjs` 有一面专门比对这里。

## 落点约定

每个技能一个目录，`SKILL.md` 必需，其余按需：

```
skills/<name>/
├── SKILL.md          frontmatter：name / description（+ 可选 when_to_use / metadata / license）
├── references/       可选，长文档、模板、实证依据
└── assets/           可选，随技能分发的可执行件（脚本、模板文件）
```

- `name` 必须匹配 `^[a-z0-9][a-z0-9._-]{0,127}$`
- `description` 是**唯一触发依据**，决定它什么时候被加载 —— 写清「做什么」+「MUST USE 当……」
  （**上限 1024 字符，超过整条技能被丢弃**；而注入上下文的只有**前 250 字符**，触发条件必须前置）
- **`assets/` 里的脚本随技能分发** —— 用户 `cp -r` 安装技能时会一并带过去（例如 `doc-protocol` 的 `assets/check-doc-budget.py`）。
  **不要在目标仓库里另存一份副本** —— 那是同一个脚本两个真源，技能更新后仓库副本陈旧。
  调用写**技能安装态路径**（`~/.agents/skills/<skill>/assets/<script>`）；仓库侧只放**配置**。
  仅当目标仓库有 CI / pre-commit 等**独立于技能安装**的消费方时，才在仓库建**实例**：头注须带派生版本 +
  文件 sha256，且**本地做的改进先回流技能 `assets/` 再向下覆盖**（严格副本口径，见 `doc-protocol` 9.1 第 3 条）。
- 详细规范见官方 `skill-creator` 技能与根 `README.md`

## 当前收录（共 14 条：自研 2 条 + 上游 vendor 12 条）

### 自研技能（2 条）

| 技能 | 作用 | 文档 |
|---|---|---|
| `doc-protocol` | 文档职责路由与进度真值协议 —— **通用原则**（1~8 节）+ **落地层**（9 节），内含 stock-agent 的载体映射、特有裁定与实证全文；含**热/温/冷分层 + 体量预算**与**体量闸脚本** | [doc-protocol/SKILL.md](doc-protocol/SKILL.md) · [check-doc-budget.py](doc-protocol/assets/check-doc-budget.py) |
| `jtstudio-code-review` | 独立交叉代码审查主审技能（v1.2.0）：以证据驱动核对 diff、实作者声明、测试重跑、产物量测、情境分析与固定联动检查项（触发链／共享状态／验证层级），输出繁體中文审查报告（阻挡／应修／建议／观察）与并入裁决；仅审查不改代码、不提交 | [jtstudio-code-review/SKILL.md](jtstudio-code-review/SKILL.md) · [report-template.md](jtstudio-code-review/references/report-template.md) · [review-task-template.md](jtstudio-code-review/references/review-task-template.md) |

> 注：本机安装态 `~/.agents/skills/jtstudio-code-review/references/` 另保留 9 份语言审查清单（`css.md`、`golang.md`、`java.md`、`javascript.md`、`kotlin-android.md`、`python.md`、`react-native.md`、`swift-ios.md`、`typescript.md`）。这些语言清单为**本机安装态专有、未入仓，原因授权未明**（来源自已删除的 `code-quality-review`，无版权与授权证据）。体检 F 面报这 9 份「仅安装态有」属已知本机专有差异。

### 来自上游 mattpocock/skills 的 11 条（vendor，零改动）

`grilling`、`tdd`、`diagnosing-bugs`、`codebase-design`、`domain-modeling`、`code-review`、`research`、`prototype`、`pr`、`wizard`、`writing-for-agents`。
标准的 skill 目录，不绑定 ZCode；装法同上，挑要用的装。来源、逐条说明、风险与更新 runbook 见
[docs/upstream/mattpocock-skills/README.md](../docs/upstream/mattpocock-skills/README.md)，许可与逐文件哈希清单也在那里。

- **与自研技能二选一**：`code-review`、`pr` 与 `jtstudio-code-review` 存在触发重叠，**二选一**；JTStudio 审查流程**不安装** `code-review` 与 `pr`，避免双触发。
- **已知本机安装态偏差（`tdd`）**：共用安装态 `~/.agents/skills/tdd/SKILL.md` 有本机 patch（将末尾对 `code-review` skill 的引用改指 `jtstudio-code-review`）；仓内 vendor `skills/tdd/` 保持**零改动**不动，此差异为已知本机偏差。

### 来自上游 Cocoon-AI/architecture-diagram-generator 的 1 条（vendor，零改动）

`architecture-diagram`（v1.1，MIT）：生成深色主题的自包含 HTML+SVG 系统架构图（含 `resources/template.html`）。来源、提交号、blob 哈希与 MIT 许可全文见
[docs/upstream/architecture-diagram-generator/README.md](../docs/upstream/architecture-diagram-generator/README.md)。

> ⚠️ 这 11 个名字很通用（`tdd`、`pr`、`research`……）。装到用户级之后会遮蔽项目里的同名 skill，拿不准就装到项目级。

> ⚠️ 用户级技能**优先于**项目级：同名时 `~/.agents/skills/` 那份会**遮蔽**项目内的同名技能。
> 所以给某个仓库做**项目级落地**时不要用同名技能 —— 用普通文件，或换个目录名（见 `doc-protocol` 9.1）。
