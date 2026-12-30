# mattpocock/skills 的 11 条工程纪律 skill（vendor 版）

上游 [mattpocock/skills](https://github.com/mattpocock/skills)（「Skills for Real Engineers」，MIT）里
**模型可调**的 11 条工程纪律 skill，原样搬进本仓库的 `skills/`。它们是标准的 skill 目录，不绑定任何 agent：
ZCode、Codex 以及其它读 `.agents/skills/` 的工具都能直接用。装法与 `doc-protocol` 相同，约定见
[skills/README.md](../../../skills/README.md)。

## 来源与版本

| 项 | 值 |
|---|---|
| 上游仓库 | https://github.com/mattpocock/skills（MIT） |
| vendored 版本 | 上游发布标签 `v1.3.2`。这里是分发源，不走市场、没有版本号 —— 更新就是重新 vendor，再重新复制 |
| vendored 来源 | 标签 `v1.3.2`（commit `d1478fc`）的 `skills/engineering/`（9 条）与 `skills/productivity/`（2 条） |
| 完整性 | [`VENDORED.sha256`](VENDORED.sha256) 逐文件记录哈希，`tests/vendored-skills.test.mjs` 守着「零改动」 |

## 装了什么

| skill | 一句话 | 附带文件 |
|---|---|---|
| `grilling` | 就一个方案、决策或想法不停地盘问用户，直到设计树的每个分支都有了结 | — |
| `tdd` | 红→绿的测试驱动开发，一次一个竖切；只在事先约定的「缝」上测 | `tests.md`、`mocking.md` |
| `diagnosing-bugs` | 硬 bug 与性能回归的纪律化诊断：先建一条能变红的反馈回路，再最小化、假设、插桩、修复、回归测试 | `scripts/hitl-loop.template.sh` |
| `codebase-design` | 设计深模块的词汇：module、interface、depth、seam、adapter | `DEEPENING.md`、`DESIGN-IT-TWICE.md` |
| `domain-modeling` | 主动打磨项目的领域语言，维护 `GLOSSARY.md` 与 ADR | `ADR-FORMAT.md`、`GLOSSARY-FORMAT.md` |
| `code-review` | 自某个定点起的两轴评审：Standards 与 Spec，各派一个子 agent，并列报告、不合并 | — |
| `research` | 把查资料的活交给后台 agent：只认一手来源，结论写成一个带引用的 Markdown 文件 | — |
| `prototype` | 用一次性原型回答一个设计问题：逻辑类是单个 HTML 文件，界面类是同一路由上可切换的几个变体 | `LOGIC.md`、`UI.md` |
| `pr` | PR 正文的形状：最小摘要图、前后对照证据、合并风险评估 | `CREDITS.md` |
| `wizard` | 生成一个交互式 bash 向导，带人走完只有人能做的步骤 | `template.sh` |
| `writing-for-agents` | 写给 agent 看的文档的参考：skill、AGENTS.md、被指针指向的文档 | `SKILL-MECHANICS.md` |

上游已发布 27 条，这里只取了 11 条「模型可调」的。另外 16 条是「只能人调」的编排流程，靠 `disable-model-invocation: true`
实现 —— ZCode 忽略这个字段，照搬会让它们变成模型可自动触发，还每条占 skill 清单预算。要那 16 条，做法是把正文改写成
项目级命令（`.zcode/commands/<名>.md`），取舍见项目技能 `zcode-host-internals` 第四节。

- **目录拍平**：上游 `skills/<分桶>/<名>/` 在这里是 `skills/<名>/`。skill 之间不互相链文件，拍平不断链。
- **没搬的**：每个 skill 目录里的 `agents/openai.yaml`，那是 Codex 的界面元数据。
- **文件模式**：整包取下来时，tar 会把两个 `.sh`（`wizard/template.sh`、`diagnosing-bugs/scripts/hitl-loop.template.sh`）
  解成可执行文件，但上游 git 树里它们是普通文件。以树为准，仓库里不设可执行位；re-vendor 时不要因为解压出来的权限位去改模式。

## 怎么装

```bash
# 挑要用的，装到用户级（所有项目可用；ZCode 与其它读 ~/.agents/skills 的 agent 共用这一份）
cp -r skills/tdd ~/.agents/skills/tdd

# 全部 11 条
for s in grilling tdd diagnosing-bugs codebase-design domain-modeling code-review research prototype pr wizard writing-for-agents; do
  cp -r "skills/$s" ~/.agents/skills/"$s"
done

# 或移植到某个项目（项目级，只在该仓库生效）
cp -r skills/tdd <仓库>/.agents/skills/tdd
```

装完当前会话就能看到（宿主按指纹给 skill 清单补发新增的条目，见下文 12-01 的实测）；没出现再开新会话。更新时重新复制；`node scripts/healthcheck.mjs` 的 F 面会比对 `skills/` 与用户级安装态是否逐字节一致。

> ⚠️ 这 11 个名字很通用（`tdd`、`pr`、`research`、`prototype`、`wizard`）。装到**用户级**之后，任何项目里的同名 skill
> 都会被它遮蔽 —— 用户级优先，而且没有任何提示。拿不准就装到项目级，或者只挑确定要用的。

会话里由模型按描述自动触发，也可以直接点名（「用 tdd 来做」）。在 ZCode 输入框里打 `/`，技能分组里也能选到。

2026-12-01 实测：把 11 条放进项目级的 `.agents/skills/`，宿主当场全部列进 skill 清单，`tdd` 经 Skill 工具加载成功、
旁支文件路径正确。

## 装上后的变化

这些 skill 由模型自动触发。装上以后日常会话里有几处会不一样：

- **`tdd`**：写第一个测试之前，先和你确认在哪几条「缝」上测。
- **`code-review`**：评审分成 Standards 与 Spec 两轴，各派一个子 agent，结果并列。
- **`diagnosing-bugs`**：没有一条「能对这个 bug 变红」的命令之前，不许立假设。
- **`grilling`**：要它盘问一个方案时，按设计树的前沿分轮提问，每题带推荐答案。
- **`writing-for-agents`**：写 skill 或改 AGENTS.md 时被触发。

配套的子 agent（两条评审轴、调研、实现者）没法靠目录分发 —— ZCode 当前不执行插件自带的 agent，用户级定义也只能手工建。
做法见 [`subagents/README.md`](../../../subagents/README.md)。

## 与已有 skill 的关系

| 这 11 条 | 已有的 | 关系 |
|---|---|---|
| `code-review` | 自研 `jtstudio-code-review` | **二选一**（触发重叠）：`jtstudio-code-review` 承担主审裁决与证据核验，`code-review` 走 Standards / Spec 两轴评审；JTStudio 流程已改用 `jtstudio-code-review`，不安装上游 `code-review` 与 `pr` |
| `writing-for-agents` | skill-forge 的 `/skill-forge`、官方 `skill-creator` | 那两个管「何时沉淀」和基础写法，这个是完整的写作参考 |
| `tdd`、`diagnosing-bugs` | 项目技能 `regression-proof` | 互补：那个证明「测试测到了改动」，这两个讲循环怎么走 |

## 已知风险

- **清单用量**。每条 skill 每轮都占 skill 清单预算的一份（名字 + 描述 + 路径）。装之前先用 `/skill-audit` 量一下离上限还有多远，
  以它的输出为准 —— 上限本身可以在 `~/.zcode/cli/config.json` 的 `skills.metadataBudget` 调，别按某个固定数字估。
- **`writing-for-agents` 的触发条件含「修改 AGENTS.md」**。它的剪枝建议（「环境里查得到的别抄」「逐句查 no-op」）可能被套到
  你有意写下的规则上。改指令文件时如果不想它插手，直接点名别的 skill，或者在 Settings → Skills 里单独停用它。
- **`diagnosing-bugs` 触发偏宽**（上游文档自己也记了这一点）。只是想直接要一个答案时，说一句「不用诊断，直接回答」。

## 已知悬空引用

`code-review` 开头有一句：issue tracker 应该已经提供给你，没有就让用户运行 `/setup-matt-pocock-skills`。那个 skill 没有搬，
这句话每次都会出现，可以忽略。不影响后面的步骤：规格来源依次找提交信息里的 issue 引用、你给的路径、`docs/` 与 `specs/`
下的文件，都没有就问你。正文不改（零改动约定，`tests/vendored-skills.test.mjs` 守着）。

## 更新 runbook（上游出新版时）

```bash
# 1) 看两个版本之间动了什么，特别是这 11 个目录有没有新增对「没搬的 16 条」的依赖
gh api "repos/mattpocock/skills/compare/v1.3.2...v<新版本>" --jq '.files[] | .status + " " + .filename'
# 2) 取上游标签到仓库外的空目录（github.com 直连不通时整包走 codeload）
C=$(gh api repos/mattpocock/skills/git/tags/v<新版本> --jq .object.sha)
[ "$(gh api repos/mattpocock/skills/git/tags/v<新版本> --jq .object.type)" = tag ] && C=$(gh api repos/mattpocock/skills/git/tags/$C --jq .object.sha)
gh api "repos/mattpocock/skills/git/trees/$C?recursive=1" \
  --jq '.tree[] | select(.type=="blob") | select(.path|test("^skills/(engineering/(prototype|diagnosing-bugs|research|tdd|domain-modeling|codebase-design|code-review|pr|wizard)|productivity/(grilling|writing-for-agents))/") or .path=="LICENSE") | "\(.sha)\t\(.path)"' > tree.tsv
gh api "repos/mattpocock/skills/tarball/$C" > repo.tar.gz
#    取完逐个核对：git hash-object --no-filters <解出来的文件> 应等于 tree.tsv 里的 blob id
# 3) 比对：上游 skills/<分桶>/<名>/ 对 skills/<名>/
# 4) 覆盖重铺：拍平、排除 agents/openai.yaml、LICENSE 放到 docs/upstream/mattpocock-skills/；
#    重新生成同目录的 VENDORED.sha256（路径相对仓库根；CRLF 统一成 LF 后算 sha256）；改上面两表里的标签与 commit
# 5) node --test tests/vendored-skills.test.mjs —— 第 1 条红是覆盖没做干净；
#    第 3 条红是上游新增了对没搬 skill 的依赖，先决定搬不搬，再同步 KNOWN_REFERENCES 与上面的「已知悬空引用」
# 6) 已装到用户级的，重新复制；node scripts/healthcheck.mjs 的 F 面转绿
```

取件的完整做法与 Windows 下的注意事项见项目技能 `upstream-skill-port`。

## 与上游主干的差异

标签之后上游主干还有未发版的改动，这 11 个目录里涉及两个文件：`domain-modeling/ADR-FORMAT.md` 与
`domain-modeling/GLOSSARY-FORMAT.md`。等上游发版再跟，不追主干。

## License

上游 mattpocock/skills，MIT，版权属 Matt Pocock —— 见本目录 [LICENSE](LICENSE)；把技能复制到别处时请把它一并带上。
`pr` 的 Summary 段落式样来自 Dex Horthy（Humanlayer）的 `show-me`，见 [`skills/pr/CREDITS.md`](../../../skills/pr/CREDITS.md)。
