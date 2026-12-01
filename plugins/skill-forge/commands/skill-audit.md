---
description: 体检 ZCode skill 库：清单用量、数量预算、规格合规、边界重叠、形态（skill 还是命令）
argument-hint: "[可选: 只检查某个目录]"
---

体检 skill 库。**只读诊断，不要自动修改** —— 改什么由用户决定。

默认只看**本项目**的技能目录（两个根：`.zcode/skills/` 与 `.agents/skills/`）；用户明确要求时才连用户级
（也是两个根：`~/.zcode/skills/` 与 `~/.agents/skills/`）一起看。
清单用量一项天然是全局的（算的是整份注入）。两块都看时，**必须查同名遮蔽**（见检查项 1b）—— 那是 ZCode 最反直觉的一条规则。

## 为什么需要

ZCode 每轮把所有 skill 的「名字 + 描述」拼成一份清单注入上下文，总量有上限。超限后整份清单退化成「只有名字」，
模型不知道何时该用哪个，**自动触发率骤降**。这个悬崖没有任何界面警告，所以要先量离它多远（检查项 0）。

## 检查项

### 0. 清单用量（离悬崖多远）

规矩（2026-11-30 读自宿主程序包）：

- 预算按**字符数**计，配置项 `skills.metadataBudget`，缺省 20000。
- 每条一行：名字 + 描述（连同 `when_to_use` 截到 250 字符）+ **SKILL.md 的完整路径**。插件 skill 的缓存路径有 100 字符上下。
- 总长一超，**整份清单**一起降级成只有名字 —— 不是逐条截断，也没有告警。命令不占这份预算。

跑估算。脚本随 skill-forge 插件安装，路径从安装注册表取（第一行报错退出 = 插件没装或注册表结构变了，停下报告）：

```bash
SF=$(node -e "const p=require(require('os').homedir()+'/.zcode/cli/plugins/installed_plugins.json').plugins.find(x=>x.name==='skill-forge');if(!p)process.exit(1);process.stdout.write(p.installPath)")
node "$SF/scripts/skill-budget.mjs"                                    # 在仓库根跑
node "$SF/scripts/skill-budget.mjs" --cost <目录>[,<目录>…] --as <插件名>   # 装之前先给候选估价
```

读输出：

- 「可确定」是用户级、项目级、从市场安装的插件，算得准。
- 「应用自带」是**上限**：按「自带且未被显式停用」计入。「自检」一行报宿主最近一次启动记录了多少个带 skill 的插件根、
  脚本计了多少个 —— 多出来的是**没启用的插件根**，「应用自带」里因此多计了它们带的条目。根数不等于条目数
  （一个根可以带好几条）；要知道真实用量，拿当前会话清单里实际出现的条目对一遍。
- `--cost` 按候选**此刻所在的路径**计；装成插件后换成缓存路径，长短不同，以装完复跑为准。

用量到 85% 以上时提醒用户，并按这个顺序给出路：

1. 只由人触发的 skill 改成命令（见检查项 5）—— 零预算。
2. 关掉用不到的：Settings → Skills 里逐条停用。
3. 调高 `~/.zcode/cli/config.json` 的 `skills.metadataBudget`。预算是上限不是成本，调高本身不多花 token，
   但清单越长每轮注入越多 —— 先走前两条。这一项**只能在那个文件里手改**（设置页没有，项目级配置里写了无效），
   值必须是不带引号的正数（写成字符串会让整份用户级配置校验失败，hooks 与 MCP 一并回落到默认值），开新会话生效
   （2026-12-01 探针实证）。

### 1. 清单与计数

先确认项目根与项目级 skill 目录：

```bash
git rev-parse --show-toplevel 2>/dev/null || pwd
for r in .zcode/skills .agents/skills; do echo "== $r"; ls -la "$r" 2>/dev/null || echo "(没有)"; done
```

区分三类，分别报数：

- **实体目录** —— 真正占预算的
- **符号链接**（`lrwxrwxrwx`）—— 指向外部，标明来源，并检查目标是否失效
- 给出总数

### 1b. 同名遮蔽（两块都查时才做）

ZCode 的扫描顺序里**用户级排在项目级前面**，且「first same-named skill wins」。
结果：用户级（`~/.zcode/skills/`、`~/.agents/skills/`）与项目级（`.zcode/skills/`、`.agents/skills/`）里有同名 skill 时，
**用户级那份胜出**，项目级被静默遮蔽 —— 症状是「文件明明改了，行为没变」。

```bash
comm -12 \
  <(for r in ~/.zcode/skills ~/.agents/skills; do ls "$r" 2>/dev/null; done | sort -u) \
  <(for r in .zcode/skills .agents/skills; do ls "$r" 2>/dev/null; done | sort -u)
```

四个根一个都不能少：只列 `~/.zcode/skills/` 的话，技能都装在 `~/.agents/skills/` 的机器上这项检查永远没有输出 ——
看着像「没有同名」，其实是没查到（2026-12-01 实证）。有输出 → 逐个列出，提示用户：要么给项目级改名，要么去改用户级那一份。

### 2. 规格合规

宿主认的顶层键一共**五个**（NodeSkillAdapter，2026-12-01 读自程序包）：

| 字段 | 要求 | 违规后果 |
|---|---|---|
| `name` | 有 frontmatter 就必填 | 缺了**整条 skill 被丢弃** |
| `description` | 有 frontmatter 就必填，≤1024 **字符**（按剥掉成对引号之后的值算） | 缺了或超限都是**整条丢弃**，不是截断 |
| `when_to_use` | 可选 | — |
| `license` | 可选 | — |
| `metadata` | 可选，自由 object | — |

五个之外的顶层键（如 `author`、`version`）不影响加载与触发，只让 `/skill <名>` 检查输出里的 `safeToAutoLoad` 变成 `no`
（读自程序包，没做探针）。2026-12-01 之前这张表漏了 `license`，据此把带 `license` 的 skill 报成了不合规。

```bash
node "$SF/scripts/skill-budget.mjs" --lint     # 逐条报 description 的字符数与顶层键
```

读输出：`[DROP]` 是会被宿主丢弃的（排在最前），`[WARN]` 是不丢但有提醒的，`[OK]` 合规。输出覆盖脚本扫到的全部技能
（项目级、用户级、插件、应用自带），不用另加参数。别用 `wc -c` 数 description：它数的是字节，上限是字符；也只看得到首行。

另外检查：正文超 100KB 会在加载时被截断。

### 3. 边界重叠

⚠️ **不要用关键词计数判定重复。** 一个 skill 反复出现某个词，只说明那是它的主题。

判定必须**逐段读原文**，问的是：

> **同一个事实 / 同一条命令，是不是真的在两个文件里各写了一遍？**

### 4. 描述质量

抽查 `description`：是否写清了**什么时候用**？只描述「它是什么」的会被模型忽略。
描述和 `when_to_use` 拼在一起（中间加 ` - `）超过 250 字符就从那里截断 —— 排在后面的 `when_to_use` 先被砍，
所以触发词要出现在描述的首句。实际剩下什么，看 `--json` 输出里每条的 `line`。
「description = 触发句 + `内容=` 正文目录」是常见的写法，目录会吃掉大半预算，排在后面的口语触发词等于没写。

### 5. 形态复查：该是 skill 还是命令

逐条问：**模型应当自己触发它吗？**

- 是（坑、判据、做事方法，或别的 skill 要调它）→ 留作 skill。
- 否：正文是多步流程、有副作用、只会在人明确下令时才该跑（发布、迁移、改 git 历史）→
  列为「建议改成命令 `.zcode/commands/<name>.md`」。

只给建议，不自动改。拿不准的不列。

## 输出格式

```
## 清单用量
<脚本的输出原文>
（到 85% 以上时：离上限还有 N 字符，出路按顺序列出）

## 数量
实体 N 个 + 软链 M 个 = 合计 X

## 不合规（会导致 skill 被静默丢弃）
| skill | 问题 | 修法 |

## 边界重叠（逐段读过后确认的）
| skill A | skill B | 重叠的具体内容 | 建议 |

## 描述质量问题
| skill | 现描述 | 问题 |

## 建议改成命令的
| skill | 为什么只该由人触发 |

## 建议
（不自动执行）
```
