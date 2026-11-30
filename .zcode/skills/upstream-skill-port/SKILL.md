---
name: upstream-skill-port
description: 把上游多工具 skill/设计系统适配成 ZCode 插件的评估与落地方案。当要「给 ZCode 适配某个上游项目」「vendor 上游 skill」「上游不支持 ZCode 怎么办」「评估某工具与 ZCode 的兼容性」「某上游 skill 值不值得引入、会不会太重」时使用；给适配层写预过滤或桥接判断、需要先确认上游引擎在某种配置下的真实行为时也用它。
when_to_use: 上游项目（如 pbakaus/impeccable 类）只支持 Claude Code/Cursor 等而无 ZCode 通道；决定手动落位、vendor 插件还是上游 PR 时；或拿新上游 skill 与已 vendor 的做体量 / 触发成本对比时；适配层要替上游引擎做「扫不扫 / 跑不跑」的预判时。
metadata:
  author: agent
  version: 1.4.4
---

# upstream-skill-port — 跨工具 skill 适配成 ZCode 插件

实例：pbakaus/impeccable 4.9.1 → `plugins/impeccable/`（本仓库第 20 段；2026-11-30 升到 4.12.0，第 32 段）；
mattpocock/skills v1.3.2 → `skills/` 下 11 条（第 43 段，2026-12-01：27 条里只取模型可调的 11 条。**先做成了插件，当天按用户
意见改回 `skills/`** —— 纯 skill 的上游集 `cp` 到任何技能根就能用，不值得插件那套 bump 与镜像时序。整包取 + 逐文件对 blob id；
零改动由 `docs/upstream/mattpocock-skills/VENDORED.sha256` 与 `tests/vendored-skills.test.mjs` 守着）；
Leonxlnx/taste-skill 2.5.1 → `plugins/taste-skill/`（第 23 段，Stop 闸门直桥实证；2026-11-30 移出市场，
下文引用它的经验仍然成立）。

## 零、先量常驻成本（决定值不值得 vendor）

兼容 ≠ 值得装。四个数一起看，再进评估四问：

1. **每轮注入**：description 前 250 字符里有没有 `MANDATORY` / `always` / `first` 这类强制词 —— 有就等于
   每个相关任务都要先跑它。modern-web-guidance 1.0.2 即此（"MANDATORY: Execute FIRST for all HTML/CSS and
   clientside JS tasks"），这比体量更贵。
2. **触发后进上下文的量**：`SKILL.md` 字节数 + 正文点名「必须全文读」的 reference。三种形态的量级
   （2026-11 实测）：按需加载型 impeccable 入口 12.8 KB，典型一次 25–71 KB；套件型 taste-skill 入口 31 KB
   + 必读 120 KB，没写一行页面先吃约 4 万 token；检索 CLI 型 modern-web-guidance 入口 9.8 KB，按篇取指南。
3. **磁盘与运行时**：`git ls-tree -r -l HEAD -- plugins/<name>` 第四列求和；钩子挂在哪个事件、匹配面多宽
   （`Edit|Write` = 每次编辑都付：本机 node 启动约 0.06 s，经 sh 启动器到引擎约 0.17 s）。
4. **每次调用要不要联网**：`npx <pkg>@latest` 形态每次都打 registry。vendor 后能否改指本地脚本，看 CLI
   是否真在 skill 目录里 —— modern-web-guidance 仓库的 `skills/` 只有 SKILL.md + guides，CLI 只在 npm 包里。

量上游仓库不必 clone（本机 WebFetch 抓 github.com / developer.chrome.com 会 ECONNRESET / 连接超时，
`gh api` 正常）：

```bash
gh api "repos/<owner>/<repo>/git/trees/HEAD?recursive=1" \
  --jq '.truncated as $t | .tree[] | select(.type=="blob") | "\(.size)\t\(.path)"' \
  | awk -F'\t' '{n=split($2,a,"/"); k=(n>2)? a[1]"/"a[2] : a[1]; s[k]+=$1; c[k]++; T+=$1; N++} END {for (k in s) printf "%9d B %5d files  %s\n", s[k], c[k], k; printf "%9d B %5d files  == TOTAL\n", T, N}'
gh api "repos/<owner>/<repo>/contents/<path>/SKILL.md" --jq .content | base64 -d    # 读单个文件
gh api "repos/<owner>/<repo>/releases?per_page=30" --jq '.[] | .tag_name + "  " + .published_at'    # 上游节奏
```

- `--jq` 双引号串里的正则写 `[.]` 不写 `\.`（后者报 invalid escape sequence）。
- Bash 工具的 stdout 按 GBK 解码：grep 中文文档会输出乱码 —— 中文文件用 Read 读，Bash 里只用 ASCII 模式取行号。

清单本身也是一笔成本：每条模型可触发的 skill 每轮都占 `skills.metadataBudget`（默认 2 万字符，**路径也计入**，
超限整份降级成只有名字）。公式、降级规则与「只由人触发的改做成命令」见技能 `zcode-host-internals` 二、四节。

**只读评估时整包取更省事**（2026-11-30 实测，mattpocock/skills 一次到位）：`gh api repos/<owner>/<repo>/tarball/<ref>`
跟着 302 走 codeload，解到仓库外的空目录：

```bash
W="$TEMP/zcode-upstream/<仓库名>-<日期>"; mkdir -p "$W" && [ -z "$(ls -A "$W")" ]
gh api "repos/<owner>/<repo>/tarball/<ref>" > "$W/repo.tar.gz" && tar -xzf "$W/repo.tar.gz" -C "$W"
find "$W"/<owner>-<repo>-* -type f | wc -l        # 应等于树里 blob 数减去符号链接数
```

- 解出来的目录名带 **7 位短哈希**（`<owner>-<repo>-adadb05`），不是完整 commit 号，脚本里别拼长哈希。
- 树里有符号链接（`select(.mode=="120000")`）时，Windows 没有建链权限，tar 回退成拷贝而目标还没解出来，报
  `Cannot create symlink` 并 exit 2 —— 其余文件已解完，无害；按上面的算式对一下数即可。
- 这条路取来的东西只用来**读**。要 vendor，仍走下面的逐 blob 取法（每个文件带哈希校验）。

**取产物**：`git clone github.com` 在本机同样被连接重置。可达时用稀疏克隆（`--depth 1 --branch <tag>
--filter=blob:none --sparse` + `sparse-checkout set`）；被重置就走 Git Data API，逐个取 blob 并用 blob 哈希校验：

```bash
R=<owner>/<repo>; W=$(mktemp -d)                                   # 下载物放仓库外的空目录
c=$(gh api "repos/$R/git/ref/tags/<tag>" --jq .object.sha)         # 附注 tag 再解一层到 commit
[ "$(gh api "repos/$R/git/ref/tags/<tag>" --jq .object.type)" = tag ] && c=$(gh api "repos/$R/git/tags/$c" --jq .object.sha)
gh api "repos/$R/git/trees/$c?recursive=1" \
  --jq '.truncated as $t | .tree[] | select(.type=="blob") | select(.path|test("^[.]agents/skills/<name>/|^LICENSE$|^NOTICE[.]md$")) | "\(.mode)\t\(.size)\t\(.sha)\t\(.path)"' > "$W/tree.tsv"
while IFS=$'\t' read -r mode size sha f; do
  mkdir -p "$W/imp/$(dirname "$f")"
  gh api -H "Accept: application/vnd.github.raw" "repos/$R/git/blobs/$sha" > "$W/imp/$f"     # 超过 1 MB 的 blob 也要 raw 媒体类型
  [ "$(git hash-object --no-filters "$W/imp/$f")" = "$sha" ] || echo "MISMATCH $f"           # 逐字节校验
done < "$W/tree.tsv"
```

- 覆盖进仓库用 `cp -r "$W/imp/.agents/skills/<name>/." plugins/<name>/skills/<name>/"`：已跟踪文件原地覆盖，
  `scripts/impeccable` 的 100755 位不会被重置（Windows 上 `core.filemode=false`，删掉重加会丢执行位）。
- 发布件（引擎二进制一类）走 `gh release download <tag> -R <owner>/<repo> -p '<asset>*' -D <目录>`：
  Release Assets API 的 302 直指发布 CDN，不经 `github.com` 跳转。

## 一、评估四问（决定「天然兼容度」）

1. **产物格式**：上游有没有「通用/多工具产物」（如 `.agents/skills/` 变体）？其 SKILL.md frontmatter
   字段集与 ZCode 允许集（name/description/when_to_use/metadata）**求交集** —— 未知字段被静默忽略不算错，
   逐字段核对即可。上游仓库通常有 `scripts/lib/transformers/providers.js` 这类 provider 注册表，
   一眼看清所有变体。⚠️ frontmatter 里的 `hooks:`（Claude 风格 Stop/PostToolUse 块）ZCode 也会静默忽略
   ——要判断被忽略的钩子是**硬防线还是冗余层**：taste-skill 的 Stop-gate 是冗余（正文第 4 步本来就要求
   手动跑 gate.mjs，丢了无碍）；若钩子是唯一防线，就得用插件级 hooks.json 桥回来（见三.4）。
   同理，**承载调用语义的字段**被忽略也不算「不出错」：`disable-model-invocation: true`（只能人调）被吃掉后，
   编排型 skill 变成模型可自动触发，还照占清单预算 —— 它在 ZCode 的对应物是**命令**（技能 `zcode-host-internals` 四节）。
2. **钩子信封**：上游 hook 引擎对 Claude 风格 snake_case 信封（`hook_event_name`/`tool_name`/`tool_input`）
   的 **fallback 是什么**？impeccable 的 `resolve_harness` fallback=claude ⇒ ZCode 信封免改直喂，
   不需要设 harness 环境变量。另一种形态：hook 引擎收 `--hook <host>` 标志、内部 MODES 表
   `{claude:'block',...}`，stdin 宽松解析（超时短、`stop_hook_active` 可选）、stdout 输出 Claude 协议
   `{decision:'block',reason}` 且恒 exit 0 —— taste-skill 的 `gate.mjs --hook claude` 即此形态，
   ZCode 插件级 hooks.json Stop 事件直喂 `--hook claude` 免改。
3. **CLI 独立性**：引擎/CLI 是否零集成可用（`npx <pkg> detect` 这类）？可用则检测器能力即刻到手。
4. **自定位**：skill 是否自解析自身目录（而非依赖宿主注入路径）？impeccable 用
   `<skill-dir>/scripts/impeccable context` 上报 base dir ⇒ 放哪都能跑。

## 二、路径决策

- **A 手动落位**（~10 分钟）：通用产物复制到 `~/.agents/skills/`。缺钩子、缺命令入口、手动更新。
- **A′ 进仓库 `skills/`**（**纯 skill 的上游集默认走这条**，2026-12-01 定；实例 mattpocock-skills）：分发源放 `skills/<名>/`，
  来源、许可、哈希清单放 `docs/upstream/<名>/`。`cp -r` 到任何技能根即可用，不绑定 ZCode，没有 bump 与镜像时序；
  体检 F 面比对分发源与用户级安装态。放进项目级 `.agents/skills/` 时宿主当场就认（当前会话的清单即时更新）。
  代价：没有命名空间 —— `tdd`、`pr` 这类通用名装到用户级会遮蔽项目里的同名 skill。插件对纯 skill 只是多一层包装，
  这正是 A′ 与 B 的分界。
- **B vendor 插件**（**带钩子或命令时才选**，本仓库实例 impeccable）：`plugins/<name>/` + 市场安装。插件级 hooks **免信任门槛**
  （项目级 hooks 要逐仓库信任 —— ZCode 已知坑）；与市场通道一致。代价是每改一处都要 bump、再等镜像与 GUI 更新。
- **C 上游 PR**：给 provider 注册表加 zcode provider（约 10 行配置 + ZCode 发现规则文档）。
  可与 B 并行，合并后 B 退化为薄壳。

**别叠加通道**：A（用户级 `~/.agents/skills/<name>`）与 B（插件内同名 skill）并存会撞同名 ——
ZCode 用户级 priority 高于项目级/插件，静默遮蔽，症状「文件在、行为不变」。

## 三、B 路线实现清单

1. vendor 通用产物整目录；**排除宿主专用件**（impeccable 的 `agents/*.toml` 是 Codex subagent）；
   带走 LICENSE/NOTICE（Apache-2.0 等要求随分发保留）。**SKILL.md 不改动** —— 更新时机械 diff。
2. 版本号策略：**插件版本跟随上游**（minor 位对齐，更新谱系可读）；**只动适配层时在上游版本上进 patch 位**
   （插件 `4.12.1` = 上游 `4.12.0` + 适配层修订；2026-11-30 定 —— 根 AGENTS.md 要求插件目录内任何改动都 bump，
   而 re-vendor 之间也会改适配层的文档和注释）。上游后来出到同名 patch 版时，插件再进一位。
   plugin.json / marketplace.json / 插件 README / 根 README 双语插件表 **四处** + vendored commit 号对齐
   （与根 AGENTS.md「版本号四处一起动」同义）。
3. 命令路由：ZCode 命令是静态 md，拿不到插件根变量 ⇒ 命令体**只做路由**（指向插件自带的 skill，
   由 skill 的自定位机制解析路径），不要在命令里猜安装缓存路径。
4. 钩子桥：hook 命令里可用 `${ZCODE_PLUGIN_ROOT}`（本仓库四个插件的 hooks.json 都在用）；宿主差异包在
   node wrapper 里（见下节），hooks.json 保持 `command: node` 最小面。
   **wrapper 不是必需的**：引擎是纯 node + 自带 never-trap 硬化（未布防快速退出、异常放行、
   恒 exit 0）时，hooks.json 直指脚本即可 —— taste-skill 的 Stop 闸门直桥实测：未布防 0.09s
   静默（2026-11-30 复测约 0.17s，含 node 启动）、布防后 block JSON 全链路生效。只有引擎要外部启动器（impeccable 的 sh/cmd 启动链）才配 wrapper。
5. **适配层做预过滤时用否认表，不用白名单**：没把握（无扩展名、未知扩展名、信封解析不出）一律启动
   ——只会多扫，不会漏扫。**「引擎不扫哪些类型」要拿引擎量，不能按常理推**（2026-11-30 踩过，HANDOFF 第 36 段：
   首版把文档 / 数据 / 非界面源码列成「永远不扫」，依据只是「界面配置不会声明它们」这句推断；实测引擎的
   `hook` 动词同样读项目配置里声明的扩展名，这类文件于是漏扫了三个 patch 版）。做法：用上游自己的配置机制
   造夹具——声明一个名单上的扩展名，配一个带已知反模式的文件——直调引擎的 `hook` 动词看有没有输出
   （跳过 = 没有任何输出；扫了 = 有 findings），再对照 wrapper 的决定，两边的结论写成对账用例。
   名单上的类型放行前先查项目有没有声明它；查的范围取引擎行为的**超集**（引擎只读**项目根**的配置 ——
   cwd 下有 .git / package.json / .impeccable 之一就是项目根，否则取文件之上第一个这样的目录；项目根之外的
   文件不扫 —— wrapper 把文件所有祖先的声明都算上），这样顶多多启动一次。
   **量引擎语义时，夹具要照真实信封摆**：cwd 放工作区根（带项目标记）、文件放子目录。11-30 第一版夹具把
   cwd 摆到了文件所在目录，量出「配置取离文件最近的一份、与 cwd 无关」这个错结论，写进了三份文档，
   到真实会话里探针不触发才发现。能读源码就读源码（`gh api` 取 `crates/hook/src/*.rs`，`ref` 用
   `engine-v<版本>`）；量不准的地方用引擎自带的审计日志：设 `IMPECCABLE_HOOK_LOG=<文件>`，每次 hook 的
   项目根、扩展名、跳过原因都会追加进去（`skipped: extension` / `outside-project`）。名单与上游扫描范围是两套实现守同一个不变量，
   测试里留一份上游清单做对照，re-vendor 时更新（impeccable 实例：`hooks/lib/hook-core.mjs` +
   `tests/impeccable-hook.test.mjs` + `tests/impeccable-declared-ext.test.mjs`，后者的文件头是引擎的实测语义）。

## 四、Windows + Git Bash wrapper 三坑（全部实测复现）

> 这三坑是在 **Bash 工具（Git Bash）** 里复现的。真实钩子进程的环境与它不同（PATH 里没有 `sh`），
> 验证必须进真实会话 —— 见五节首条。

node wrapper spawn 启动器时：

1. **喂给 MSYS sh 的路径必须正斜杠**。反斜杠路径让 bash 启动器 dirname 错位 —— bin 搜索跑到仓库根、
   VERSION 读空、exit 127，且静默（错误被 fallback 掩盖）。`p.split(path.sep).join('/')`。
2. **子进程输出用 `stdio: ['pipe','inherit','inherit']`**。手工 `data` 事件转发会和
   `process.exit()` 竞态，丢 stderr。
3. **launcherPath 显式携带**。不同启动命令形态里启动器位置不同（`['sh',[launcher,'hook']]` 在 argv[0]；
   `['cmd.exe',['/c',cmdPath,'hook']]` 在 argv[1]）—— 统一查同一个下标会让其中一支永远被跳过。

设计取向：钩子失败**传导退出码**不吞（引擎报错自带可操作指引）；wrapper 任何 spawn 失败才试下一支。

## 五、环境陷阱

- **钩子进程的 PATH ≠ Bash 工具的 PATH**（2026-11-30：按持久 PATH 仿真钩子环境实测）：ZCode 直接 spawn `"command": "node"`，
  PATH 是 app 继承的**持久 PATH**（注册表 Machine + User），不带 Git Bash 的 `usr/bin`。本机持久 PATH 里
  Git 只有 `D:\Env\Git\cmd`（无 `sh.exe`）⇒ 四节验证过的 `sh` 主路径在真实钩子里 ENOENT，impeccable 实际走
  `cmd.exe /c impeccable.cmd` 回退（上游注明未在 Windows 实机验证过的那支）。**在 Bash 工具里手跑钩子脚本，
  验证的是生产走不到的那条路。** 三步实证：
  1. 查持久 PATH：PowerShell `[Environment]::GetEnvironmentVariable('Path','User')`（再查 `'Machine'`），`where.exe sh`；
  2. 仿真钩子环境看实际 spawn：把 `$env:Path` 换成上面的持久 PATH，带 `NODE_DEBUG=child_process` 跑钩子脚本、
     stdin 喂信封，看日志里拉起的是 `sh` 还是 `cmd.exe`；
  3. 会话内真触发（runbook 第 7 步要这样做）：用 Write 工具在**项目内**被 ignore 的目录（如 `_probe/`）写一个带
     已知反模式的界面文件（CSS 渐变文字 ⇒ `gradient-text`），工具结果里应出现
     `PostToolUse:Write hook additional context`；再用引擎状态文件取证（`~/.impeccable/hook-claims/<新 pid>`、
     项目 `.impeccable/hook.cache.json` 的 mtime）。
  三个附带坑：**探针写在项目外（OS 临时目录）不触发** —— 真实 Write 没回上下文（11-30 两次复现：会话里往
  `%TEMP%` 写 `.css` / `.html`，工具结果都没有附加上下文），所以探针必须在项目内（引擎跳过项目根之外的文件）。
  这里原先还记着「手跑 `impeccable hook` 对全新临时项目连对照组 `.css` 也静默」——**同日稍后没有复现**：
  直调引擎、经 skill 的 sh 启动器都有输出。手跑的信封照真实的摆：`spawnSync` 的 `input` 喂、**cwd 设为项目根**
  （夹具根目录放一个 `.git` 标记，文件在它之下）、路径用正斜杠；把 cwd 摆到文件所在目录会量出错的语义（见三.5）。
  手跑静默时先怀疑信封没拼对（Bash 工具里命令文本的反斜杠会被吃掉一层，`node -e` 里的正则也一样），
  换成 `spawnSync` 重喂一次再下结论。在 `%TEMP%` 下手跑时，引擎的项目根是 `%TEMP%` 本身（那里有 `.impeccable/`），
  缓存落在 `%TEMP%\.impeccable\hook.cache.json`，不在夹具目录里。
  探针文件要用 Write 落盘（Mimosa 拦 Bash 直写源码）。
  引擎回的 ignore 命令是 PowerShell 语法（`& '…\impeccable.cmd' …`），Git Bash 里照抄是语法错误 —— **去掉开头的 `&` 即可**，
  路径、引号、`.cmd` 都不用动（2026-11-30 实测：改正斜杠、换 sh 启动器、加 `sh ` 前缀也都能跑，但不是必需）。
  适配层文档要写明这点，否则用户照抄就卡住（见插件 README「设计钩子」）。
- **发布 CDN 与 github.com 权限不同**：沙箱/CI 常放行 github.com（clone 可用）但拦
  `release-assets.githubusercontent.com`（release 下载必败）。诊断法：`curl -sIL` 跟 302。
  逃生口：`IMPECCABLE_BIN` / 源码 `cargo build --release -p <pkg>`（宽松 `channel = "stable"`
  不触发 rustup 下载；`RUSTUP_TOOLCHAIN=` 可绕 rust-toolchain.toml）。
  2026-11-30 本机实测是另一种组合：`github.com` 直连超时 / 连接重置（`git clone`、WebFetch 都不通），
  `api.github.com`、`codeload`、发布 CDN、npm 可达 —— 取件走零节的 API 路线，不必 cargo build。
- **引擎落点与版本钉死**：impeccable 的引擎二进制在 `~/.impeccable/bin/<engine 版本>/`（不在插件缓存里），
  skill 的 `scripts/VERSION` 钉引擎版本 ⇒ 升 skill 必须同时拿到对应 engine；拿不到时启动器报错、wrapper
  如实传导非零退出码，PostToolUse 钩子每次编辑都会报。
- **node 读 `/tmp` 不走 MSYS 翻译**（会解析成 `<盘>:\tmp`）：跨 bash/node 传路径用 `$TMP`/`process.env.TEMP`。
- **description 250 字符截断**：ZCode 只注入前 250 字符，上游长 description 要确认触发词在前段
  （impeccable 恰好前 150 字符内含全部触发动词，可用）。反例 taste-skill 2.5.1：description 904 字符，
  触发句「Use this whenever you build, design, redesign…」在第 567 字符 ⇒ 自动触发弱化。
  vendor 铁律「SKILL.md 不改动」与此冲突时的取含：保持不改、接受弱化，靠显式调用（`$taste-skill` /
  用户说「用 taste-skill 建站」）兜底 —— 比为触发率改动正文破坏机械 diff 更划算。

## 六、更新 runbook（骨架）

```bash
# 1) 看两个版本之间动了什么：钩子协议、扫描范围、钉住的引擎版本
gh api "repos/<owner>/<repo>/releases?per_page=30" --jq '.[] | .tag_name + "  " + .published_at'
# 2) 取产物到仓库外的空目录：github.com 可达 → 稀疏克隆；被重置 → 零节的 Git Data API
# 3) diff -rq <下载>/.agents/skills/<name> plugins/<name>/skills/<name>
# 4) 覆盖重铺（保持排除清单），LICENSE / NOTICE 同步
# 5) 四处版本号 + vendored commit 对齐
# 6) 上游动了钩子协议 → 重验 wrapper / hooks.json（三.4、四）；动了扫描范围或项目配置的读法 →
#    同步否认表与对照测试，并按三.5 的夹具复验「项目声明过的扩展名」这一条
# 7) 取对应版本的引擎，在**真实会话**里对一个界面文件实跑一次钩子（五节首条：Git Bash 里手跑验证不到回退路径）
```

具体命令以 `plugins/impeccable/README.md` 的 runbook 为准（impeccable 实例），这里不重复。

## 七、移除一个 vendored 插件

- 删前核实 `git status --short --ignored -- plugins/<name>` 为空（没有本地改动、未跟踪文件）。
- 一串动作：删目录 → `marketplace.json` 条目 → 根 README 双语（表行、小节、License、安装节里的插件数）
  → `AGENTS.md` 的 vendored 规则 → 与它绑定的测试 / 钩子（如 Stop 桥）→ 账本里因它而失效的行投影出去。
- **安装态不会自己消失**：用户在 Settings → Plugins 卸载之前它一直装着。`healthcheck` 的 B 面要容得下
  「已安装但仓库源已删」（2026-11-30 之前直接 `scandir` 抛 ENOENT，把 C–H 一起带走）。
- 历史里的体积不会因删目录变小（taste-skill 的 35 MB 留在已推送的历史里）。已推送的历史不适用
  `history-scrub-unpushed`。
