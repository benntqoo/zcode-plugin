# memory-loop

让「值得长期保留的事实」跟着仓库走：agent 在收尾时把事实写进候选收件箱，按需蒸馏成 `MEMORY.md`（大项目可下沉专题到 `topics/`），
新会话开场自动注入。`MEMORY.md` 随 git 走，换设备 clone 即得。

**定位**：跨 Agent / 跨 IDE / 迁移环境的**可便携记忆真值层**（纯文本、零数据库、随 git），与各 IDE 自带的本机私有记忆**分层互补**而非互斥。

## 它补的是哪个缺口

项目知识散在三处：规则在 `AGENTS.md`、进度在 HANDOFF、细节在 docs。
还有一类东西哪都不放 ——**文档没写、但换个会话还会再踩的东西**：环境怪癖、接口的真实行为、
踩过的坑、用户的口味。不记，就每个新会话重踩一遍。

```
/memory-add   ──写入──▶  inbox/<指纹>.json   ──/memory-loop 蒸馏──▶  MEMORY.md   ──SessionStart──▶  新会话
（agent，收尾时）        一条事实一个文件          （人工触发，模型判断）        （随仓库提交）
```

**不做自动抓取。** 早期版本在每轮结束时截「回复的前 400 字」当候选：实测三个仓库 511 条候选里
九成以上是被截断的汇报开头，头一批 274 条只蒸出 3 条事实。候选必须由读得懂内容的一方来写 —— 那是 agent 自己。

## 数据落点

全部在 `<repo>/.agents/memory/`（仓库可用 `.agents/guardrails.json` 的 `memory.dir` 改目录，
仅收仓库内相对路径）：

```
<repo>/.agents/memory/
├── MEMORY.md          常驻索引与核心记忆（≤4000 字符）—— SessionStart 注入这个
├── topics/            大项目专题全文（按需用 search 检索，随 git，不占启动预算）
│   └── <slug>.md
├── archive/           软删归档（删除 = supersede/archive，随 git 留审计）
│   └── <YYYY-MM>.md
├── inbox/             事实候选，一条一个文件（文件名 = 内容指纹，同文自动去重）
│   └── <指纹>.json    {id, ts, type, fact, evidence?, files?, confidence?, supersedes?}
└── .viewer.html       单档 HTML 检视器（衍生文件，建议 gitignore，随时可重建）
```

**入不入库**：

| 文件 | 私人仓库 | 公开仓库 |
|---|---|---|
| `MEMORY.md` | 提交 | 提交 —— 它就是你要公开的项目记忆 |
| `topics/` | 提交 | 提交 —— 大项目专题全文，随 git 跨设备 |
| `archive/` | 提交 | 提交 —— 软删归档记录，保留决策与取代审计 |
| `inbox/` | 建议提交：未蒸馏的事实换设备也在；一条一个文件，多台设备同时写也不会合并冲突 | **不要提交**：未复核的内容不进公开仓（把 `.agents/memory/inbox/` 加进 `.gitignore`） |
| `.viewer.html` / `.MEMORY.md.bak` | **不要提交**（衍生文件与备份，各仓自行加 `.gitignore` 或 `.git/info/exclude`） | **不要提交** |

公开仓里未蒸馏的候选只在本机 —— 换设备前先跑一次 `/memory-loop`。

## 安装

仓库根本身是市场源（见根 [README](../../README.md)）：**Settings → Plugins → Add marketplace**
指向本仓库目录 → 对 `memory-loop` 点 **Install** → **开新会话，或回到原会话再发一条消息**（hook 配置在会话启动或恢复时加载，
运行中的回合不热加载；更新后同样，2026-11-30 实测）。

想让 agent 每个会话都记得「收尾时写事实」，在各仓库的 `AGENTS.md` 加一行（开场钩子也会提示一次）：

```markdown
- 收尾时把值得长期保留的事实（可复用口径 / 非显然的坑及根因 / 外部系统与环境事实 / 用户偏好）
  且没写进 AGENTS.md / docs / HANDOFF 的，用 `/memory-add` 写入候选；进度与数字不记。
```

## 命令

| 命令 | 作用 |
|---|---|
| `/memory-add <事实>` | 把一条事实写进收件箱（支持 `--evidence` / `--file` / `--confidence` / `--supersedes`） |
| `/memory-loop [--dry-run]` | 读候选 → 逐条判断（含 `supersedes` 取代）→ `--dry-run` 预演 diff 确认 → 原子写入 `MEMORY.md` → 清空收件箱 |
| `/memory-loop status` | 看待蒸馏条数、截断状态（`truncated`/`usageRatio`）、专题与归档数 |
| `/memory-loop audit` | 确定性审计：断径（过滤示例路径）、体量超 80%/100%、积压预警、超 180 天未复核 |
| `/memory-loop search <词>` | 零依赖跨层全文检索（支持 `--topic` / `--path` / `--include-archive` / `--json`） |
| `/memory-loop view` | 生成零 CDN 单档 HTML 检视器（`.agents/memory/.viewer.html`，含仪表板、高亮搜索、筛选与一键复制 CLI 指令） |

手动脚本入口（`<plugin>` = 本插件安装目录）：

```bash
node <plugin>/hooks/lib/project.mjs status [--max-chars N] [--threshold N] [--max-age N]  # {root, memoryDir, pending, memory, truncated, usageRatio, ...}
node <plugin>/hooks/lib/project.mjs add --type pitfall --evidence "abc1234" --supersedes "旧说法" --confidence high <<'FACT'
ClickHouse 的 rand() 没有种子，每次抽样都不同；要可复现就用带固定键的 cityHash64。
FACT
node <plugin>/hooks/lib/project.mjs pending                                  # 每行一条待蒸馏候选
node <plugin>/hooks/lib/project.mjs write-memory [--content "..."] < MEMORY.md  # 原子写入 MEMORY.md（备份 → tmp → rename → 校验）
node <plugin>/hooks/lib/project.mjs clear-inbox                              # 蒸馏完成后清空
node <plugin>/hooks/lib/project.mjs audit [--max-chars N] [--threshold N] [--max-age N] [--stale-days N]  # 断径 / 超限 / 积压 / 长寿未复核
node <plugin>/hooks/lib/project.mjs search "关键词" [--topic slug] [--path rel] [--include-archive] [--json]  # 零依赖检索（带 --topic 时不扫 archive/；搜 -- 开头词先加 --）
node <plugin>/hooks/lib/project.mjs archive --match "旧条目" --reason "已迁移" [--from MEMORY.md] [--match-file path] [--replaced-by "..."] [--stdin-json] # 软删归档（整段含缩进延续行移出并归档，支持 --stdin-json / --match-file，永不自动 commit）
node <plugin>/hooks/lib/project.mjs view [--out path] [--max-chars N] [--threshold N] [--max-age N] [--stale-days N]  # 生成零 CDN 单档 HTML 检视器（默认 .agents/memory/.viewer.html，支持 Bash heredoc 与 PowerShell here-string 标准输入 JSON 复制指令，零 shell 字串展开）
```

类型：`convention`（口径 / 约定）· `pitfall`（坑，含根因）· `fact`（外部系统与环境事实）·
`preference`（用户偏好）· `pointer`（真值指针）。

## 钩子

只有一条：`SessionStart`（`startup|resume|clear|compact`）注入

1. `MEMORY.md`（上限 4000 字符；超限时按 `[pin]` / 专题索引 > 当前 `git status` 路径亲和 > 类型 > 时效 相关性排序裁剪，解析失败自动回退按行截断，并在尾部附被裁条目索引提示）；
2. 若存在 `topics/*.md`，附一行按需检索提示；
3. 收件箱有待蒸馏候选时发提示；达到门槛（默认 ≥ 5 条或最旧 ≥ 14 天）时升级为结构化预警（摘要 ≤ 800 字符，引导 `--dry-run` 两阶段确认）；
4. 一句「收尾时用 `/memory-add` 写事实」的提醒 —— 每次会话都发。没有它，agent 不知道有这条通道。

读记忆或收件箱时出错（如收件箱目录在读的当口被 `/memory-loop` 清掉），整个钩子退化为放行（空输出 + exit 0），
不影响会话（`tests/hook-fail-open.test.mjs` 守着）。兜底这一笔在遥测里记成 `fail_open` 并带错误摘要，
`node scripts/healthcheck.mjs` 的 E 面会单独列出 —— 它是这种「当次注入已丢」唯一留得下的痕迹。

## 配置

| 项 | 默认 | 说明 |
|---|---|---|
| `MEMORY_LOOP_MAX_CHARS` | `4000` | SessionStart 单次注入上限（环境变量） |
| `MEMORY_LOOP_DISTILL_THRESHOLD` | `5` | 收件箱达几条时在 SessionStart 触发预警摘要 |
| `MEMORY_LOOP_DISTILL_MAX_AGE_DAYS` | `14` | 收件箱最旧候选超过几天时触发预警摘要 |
| `guardrails.json` → `memory.dir` | `.agents/memory` | 记忆目录（项目级，跟着仓库走；仅收仓库内相对路径） |

## 怎么验证它在工作

```bash
ML=<plugin>/hooks/lib/project.mjs
node "$ML" status                                   # pending / memory 应与实际一致
node "$ML" add --type fact --fact "冒烟测试，可删"    # 应返回 added:true，pending +1
node "$ML" pending                                  # 应列出刚写的那条
node "$ML" clear-inbox                              # 清掉冒烟测试
```

再开新会话：顶部应出现 `[memory-loop]` 前缀的一段（至少有「收尾时用 `/memory-add` 写入候选」那一句）。

## 设计决策（为什么这么做）

- **候选由 agent 自己写，不做自动抓取。** 见上。
- **一条事实一个文件。** 收件箱要在多台设备之间合并，追加式日志会在文件尾冲突。
- **同文去重不覆盖。** 重复写入同一条事实时保留先写的那份，只把它缺的来源补上。
- **蒸馏不自动化。** 一条候选该不该留、要不要并进已有条目、是不是已经过时，是语义判断。
- **注入用 `SessionStart`，不用 `UserPromptSubmit`。** 后者每轮都跑，重复注入同一份记忆纯属烧上下文。
- **路径只在钩子模块里定义。** 命令文件一律调钩子模块取路径 —— 写进 markdown 就是第二份真源。
  （2026-11-28 出过一次：钩子改了目录、命令没改，蒸馏静默失效。）
- **`cwd` 落在 home 时一律跳过。** 否则「项目专属」会变成「全局」。
- **记忆只放文档没写的东西。** 规则在 AGENTS.md、进度在 HANDOFF、方法在 skill —— 这些进了记忆就是第二份真值。

## 从旧版（自动抓取）迁移

- 旧的 `<repo>/.zcode/memory/candidates.jsonl` 或 `.agents/memory/candidates.jsonl` 是「回复前 400 字」的
  原始候选：跑一次 `/memory-loop` 把其中值得留的蒸进 `MEMORY.md`，然后删掉它和 `state.json`。
- 升级前安装态还是旧版时，旧的 Stop 钩子会继续把这两个文件生成出来（本版不再读它们）。
  把这两个文件名加进 `.gitignore`，免得被顺手提交。
- 上游钩子 `~/.zcode/hooks/stop-memory.js` 已无消费方，可以停用。
