# zcode-plugin「組件連動圖＋審查連動檢查項」審查（2026-12-31）

- **Project**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`，`main`，HEAD `7208df8`）
- **審查對象**：`7208df8` docs(architecture): add component linkage map and review linkage checklist (#158)（9 檔，+244／−8；基準 `611e2a3`；全部是 Markdown）
- **對照文件**：任務檔 `tasks/antigravity/261231_0201_linkage.md`、實作者報告 `tasks/antigravity/261231_0201_linkage_report.md`、本次派工 `tasks/zcode/261231_0212_review_linkage.md`
- **審查方式**：讀全量 diff 與三份對照文件；主審之外，同一訊息並行派 `standards-reviewer`＋`spec-reviewer` 兩軸（皆回報；兩軸的發現逐條由主審核實後定級）。重跑 `node --test tests/*.test.mjs`、`bash plugins/project-guardrails/test/entrypoints.test.sh`、`node scripts/check-md-links.mjs .`、`check-doc-budget.py --root .`、`node scripts/healthcheck.mjs`、`node scripts/accept-plugin-update.mjs`（後者的「並發」「單獨」各一次）；7 個鉤子入口的事件／matcher／import、4 份命令文件、常量與閾值逐項對 `docs/linkage-map.md`；三份技能檔與安裝態 `Buffer.compare`；經 junction 安裝路徑實跑 `project.mjs status` 與 `skill-budget.mjs --json`；`git ls-remote` 與 GitHub API 核遠端頭與基線 CI；對生產遙測文件按時間窗取證。
- **操作紅線**：被審提交與其 9 檔未動、未 commit、未 push；ahead 1。倉內新增檔案只有本報告（未追蹤）。收尾依常駐規則另動兩處，都不在被審提交內、也未提交：`.zcode/skills/plugin-update-acceptance/SKILL.md`（依鐵律 1 併入本輪踩到的坑，工作樹修改）與 `.agents/memory/inbox/`（一條環境事實候選，gitignored）。
- **結論**：**退回——先修 3 項應修再 push**。阻擋 0、應修 3、建議 5、觀察 9。三項應修全在 `docs/linkage-map.md`（兩處連動矩陣與實況不符、一處版本號副本遊離在同步口徑外），約十行可修完；技能源 v1.2.0、安裝態同步與 9 份語言清單、提交範圍、未 push 四項全部屬實，複審只需看這三處。
- **本報告狀態**：未追蹤，待留存 commit

---

## 0. 總覽

### 0.1 派工五項結論

| # | 驗證項 | 判定 | 關鍵證據 |
|---|---|---|---|
| 1 | `docs/linkage-map.md` 連動矩陣與實況 | ❌ 部分不符 → R1、R2、R3 | 7 個鉤子行的事件／matcher 全對；「直接依賴」欄 5 行與實際 import 不符；`/skill-forge` 行的 `--cost` 連動不存在。其餘讀寫、閾值、路由、L1–L5 逐項屬實（3.1） |
| 2 | `jtstudio-code-review` v1.2.0 連動檢查項與模板 | ✅ 屬實（另有 S1） | `SKILL.md:35–38` 步驟 7、`:23` 連結派工模板；`report-template.md:28–33`；`review-task-template.md:13–16`；步驟重新編號 1–10 無斷號 |
| 3 | 安裝態同步與 9 份語言清單保留 | ✅ 屬實 | 三檔 `Buffer.compare`＝0（9,434／1,727／1,286 B）；安裝態 `references/` 11 檔，僅安裝態有的正是那 9 份（3.3） |
| 4 | commit 範圍排除沉澱／inbox | ✅ 屬實 | 提交恰 9 檔；`.agents/memory/inbox/` 被忽略且不在提交內；`.zcode/skills/` 7 條皆已追蹤、無新增 |
| 5 | 未 push | ✅ 屬實 | `git ls-remote origin refs/heads/main`＝`611e2a3`；GitHub API `commits/main` 同為 `611e2a3`（3.5） |

### 0.2 實作者聲明核對表

| # | 實作者聲明 | 判定 | 核對方法 |
|---|---|---|---|
| 1 | 新增 `docs/linkage-map.md`，含拓撲圖、激活態快照、三組矩陣、共享狀態、L1–L5 | ✅ | 五節俱在（172 行 / 15,767 B） |
| 2 | `README.md` 與 `README.en.md` 導航表補連結 | ✅ | 兩表同位置各 +1 行；連結可達 |
| 3 | `SKILL.md` 升 v1.2.0、新增步驟 7、`Inputs` 連結派工模板 | ✅ | frontmatter `metadata.version: "1.2.0"`；`SKILL.md:35–38`、`:23` |
| 4 | 新增 `review-task-template.md`，含三項固定連動檢查項 | ✅ | 1,286 B；`:13–16` |
| 5 | `report-template.md` 第 4 節升級為「連動與回歸檢查」 | ✅ | `:28–33` |
| 6 | `skills/README.md` 同步 v1.2.0 與模板連結 | ✅ | `skills/README.md:66` |
| 7 | 三檔同步安裝態，逐位元組全等 | ✅ | `Buffer.compare`＝0；9,434／1,727／1,286 B 與報告相同 |
| 8 | 安裝態 9 份語言清單保留，`references/` 共 11 檔 | ✅ | 11 檔；倉內源 `references/` 2 檔；差集恰為 9 份清單 |
| 9 | 反映 `memory-loop` 1.2.0（P0/P1＋junction realpath） | ✅ | `plugin.json`、`marketplace.json`、`installed_plugins.json` 三處皆 1.2.0；體檢 B 面逐位元組綠；`project.mjs:299–305` 雙側 `realpathSync`；經 junction 路徑實跑 `status` exit 0 |
| 10 | 反映 `skill-forge` 1.2.3（junction realpath） | ✅ | 三處皆 1.2.3；B 面綠；`skill-budget.mjs:436–442`；經 junction 路徑實跑 `--json` exit 0 |
| 11 | `skills.metadataBudget: 30000`（裸正數修復） | ✅ | 值 `30000`、`typeof number`；文件 mtime 2026-12-30T16:21:09Z（本地 12-31 00:21） |
| 12 | 新會話技能清單帶回描述 | ✅ | 本審查會話（組態回填後新開）獨立復現：清單每條帶描述；實作者未附原始證據 |
| 13 | `accept-plugin-update.mjs` PASS（Node 24） | ✅ | 單獨跑 PASS（v24.15.0，02:24:26 起）；與工具呼叫並發跑會誤紅（O2） |
| 14 | 僅提交本任務 9 檔，未納入 inbox 與兩份未追蹤報告 | ✅ | `git show --name-status` 恰 9 檔；兩份報告仍未追蹤 |
| 15 | 未 push | ✅ | 見 0.1 第 5 項 |
| 16 | `check-md-links`：89 個／34 檔，exit 0 | ✅ | 重跑同數 |
| 17 | `check-doc-budget` exit 0 及各數 | ✅ | handoff 1783 行／188,827 B；instructions 90 行／8,728 B／22 條；ledger 2,354 B／6 行／6 活躍／0 死行——逐項相同 |
| 18 | `vendored-skills`＋`skill-parity` 10/10 | ✅ | 單獨重跑 `# tests 10 # pass 10 # fail 0` |
| 19 | 全量 171 條，170 過／1 敗 | ✅ | 單獨語境成立：體檢 G 面 171＝170／1。本輪與工具呼叫並發的全量跑為 172＝170／2，多出的一條是 O2 的誤報 |
| 20 | 唯一失敗為既有 Windows CRLF | ✅ | `tests/subagents.test.mjs:50`「仓库里的文件应当是 LF」；`git ls-files --eol subagents/` 全為 `i/lf w/crlf`；`core.autocrlf=true`、無 `.gitattributes`；被測檔在本提交範圍外 |
| 21 | `git check-ignore -v` 對新增檔無輸出 | ✅ | 4 個新增檔與本報告路徑皆 exit 1（無輸出） |

21 條聲明：21 條 ✅、0 條 ❌、0 條 ⚠️。實作者報告本身沒有虛報；問題出在報告沒聲稱的那一層——連動圖內容對不對得上實況。

### 0.3 新發現表

| ID | 等級 | 摘要 | 來源 |
|---|---|---|---|
| R1 | 應修 | `/skill-forge` 行聲稱搭配 `skill-budget.mjs --cost` 估價，該命令與腳本無此連動 | 主審 |
| R2 | 應修 | 鉤子矩陣「直接依賴」欄 7 行中 5 行與實際 import 不符 | 主審 |
| R3 | 應修 | 版本號與預算值抄進不帶日期的 Mermaid 節點，不在「版本號四處一起動」口徑內、無守衛 | Standards 軸，主審核實 |
| S1 | 建議 | 連動三檢查項在三份技能文件各成文一次，列舉已分叉 | Standards 軸，主審核實 |
| S2 | 建議 | 拓撲圖有懸空節點與一條無資料流的邊；3.3 表兩行只列工具名 | Spec 軸，主審核實 |
| S3 | 建議 | 連動圖文內數值自我重複 | 主審 |
| S4 | 建議 | 本次派工票沒套用新模板的固定三問 | 主審 |
| S5 | 建議 | 生產遙測哨兵分不清「測試洩漏」與「活鉤子寫入」，建議入賬本 | 主審 |

## 1. 阻擋

無。

## 2. 應修

三項都在 `docs/linkage-map.md`。它是活文件（不在 AGENTS.md 列出的時點目錄內），可以直接改。

**R1 `/skill-forge` 行虛構了一條 `--cost` 連動。** `docs/linkage-map.md:130` 的「定位與依賴」寫「依規則引導沉澱，搭配 `skill-budget.mjs --cost` 估價」。實況：`plugins/skill-forge/commands/skill-forge.md` 全文 93 行，0 處出現 `skill-budget` 或 `--cost`（該命令只在散文裡提「預算有限」並要求跑 `git check-ignore`）；`--cost` 的呼叫方是 `/skill-audit`（`plugins/skill-forge/commands/skill-audit.md:32`）。情境：照連動圖做影響分析的人會以為改 `skill-budget.mjs` 的 `--cost` 參數會波及 `/skill-forge`，實際不會；反過來 `/skill-audit` 行（`:131`）沒寫 `--cost`。修向：把 `--cost` 移到 `/skill-audit` 行，`/skill-forge` 行的依賴改成實有的（列現有 skill 目錄、寫 SKILL.md 或命令、`git check-ignore`）。

**R2 鉤子矩陣「直接依賴」欄 7 行中 5 行與實際 import 不符。** 證據（`docs/linkage-map.md` 對各入口的 import 行）：

| 連動圖行 | 文中「直接依賴」 | 實際 import | 差異 |
|---|---|---|---|
| `:116` recall-memory | project、store、memory-ops、io | `recall-memory.mjs:14–24`：io、project、store、memory-ops | ✅ 相符 |
| `:117` session-rules | guard、io | `session-rules.mjs:12–14`：io、**project**、guard | 漏 `project.mjs` |
| `:118` session-entrypoints | entrypoints、**guard**、io | `session-entrypoints.mjs:15–17`：io、**project**、entrypoints | 多列 `guard.mjs`（未 import）、漏 `project.mjs` |
| `:119` pretooluse-guard | guard、io | `pretooluse-guard.mjs:11–13`：io、**project**、guard | 漏 `project.mjs` |
| `:120` session-skill-rules | io | `session-skill-rules.mjs:17–18`：io、**project** | 漏 `project.mjs` |
| `:121` stop-skill-nudge | io | `stop-skill-nudge.mjs:22–23`：io、**project** | 漏 `project.mjs` |
| `:122` design-hook | hook-core、上游引擎 | `design-hook.mjs:30`：hook-core | ✅ 相符 |

情境：`hooks/lib/project.mjs` 正是解析專案根與設定路徑的共享模組（第四節「共享狀態」反覆指向它），連動圖第四節開頭寫「改動下表任一檔案或契約時，必須檢查右側所有消費方」——但拿這張表查「誰依賴 `lib/project.mjs`」，六個入口只查到一個。修向：五行補上 `hooks/lib/project.mjs`；`:118` 刪 `guard.mjs`。

**R3 版本號與預算值抄進不帶日期的結構圖，遊離在同步口徑外。** 四個插件版本號在文內出現兩次：帶日期的快照表（`:13–16`）與 Mermaid 節點標籤（`:43–46`）；`metadataBudget=30000` 同樣兩次（`:17`、`:27`）。實測三件事：(a) 值目前全部正確（對 `plugin.json`、`marketplace.json`、`installed_plugins.json` 三處）；(b) AGENTS.md「版本號四處一起動」列的是 `plugin.json`、`marketplace.json`、`README.md`、`README.en.md`，不含本文件——這條規則自本提交起不再完整；(c) `tests/`、`scripts/` 中引用 `linkage-map` 的檔數為 0，漂移不會有任何檢查報紅。情境：這個倉兩天內三個插件各 bump 過，Mermaid 四個標籤在下一次 bump 後就是陳舊數字，而 AGENTS.md 自己記著「`8ac1151` 曾漏根 README 表」。任務卡第 3 點要求「反映激活態」，帶日期的快照表已滿足它；Mermaid 那四個標籤與 `=30000` 是多出來的副本。修向（二選一）：刪掉 Mermaid 節點裡的版本號與 `=30000`，文內只留快照表一處；或把 `docs/linkage-map.md` 納入「版本號四處一起動」的清單。兩軸中的 Standards 軸另建議把快照節移進時點目錄——主審認為不必：文件開頭已聲明版本以真值檔為準，快照表帶日期即可。

## 3. 逐項檢查

### 3.1 連動圖對實況

| 連動圖聲明 | 位置 | 實況（本輪量測） | 判定 |
|---|---|---|---|
| 四插件 1.2.0／1.1.15／1.2.3／4.12.5 | `:13–16`、`:43–46` | 三處清單相同；體檢 A 面 4/4 | ✅ 目前屬實（副本問題見 R3） |
| `memory-loop`、`skill-forge` 激活態＝倉內源逐位元組 | `:13–14` | 體檢 B 面兩者綠 | ✅ |
| `isDirectEntry` 雙側 `realpathSync`，經 junction 可實跑 | `:13–14` | `project.mjs:299–305`、`skill-budget.mjs:436–442`；經 `C:/Users/Ben/.zcode/...`（junction → `D:\IDE\zcode-cache\.zcode`）實跑 `status`、`--json` 皆 exit 0 | ✅ |
| `skills.metadataBudget: 30000` 裸正數 | `:17`、`:27`、`:156` | 值 `30000`、`typeof number` | ✅ |
| 遺失回落 `20000` 會令清單降級 | `:17`、`:156` | `DEFAULT_BUDGET = 20000`（`skill-budget.mjs:29`）；清單實測 20,752 字元，大於預設，一旦回落即超限 | ✅ |
| 寫成字串令整份使用者設定失效 | `:156` | 未複現（要弄壞現用配置才能驗）；只有 `skill-audit.md:49–50` 的 2026-12-01 探針記述為據 | ⚠️ 未驗證 |
| `accept-plugin-update.mjs` PASS（Node 24） | `:18` | 單獨跑 PASS（3.4）；並發跑會誤紅（O2） | ✅ |
| 7 個鉤子的事件與 matcher | `:116–122` | 四份 `hooks/hooks.json` 逐項相同：`startup\|resume\|clear\|compact` ×3、PreToolUse 無 matcher、`compact\|clear`、Stop、`Edit\|Write` | ✅ |
| recall-memory 讀 `memory.dir`、MEMORY、topics、inbox、`git status --porcelain` | `:116` | `recall-memory.mjs:15–24`、`:37`；`project.mjs:66–118` | ✅ |
| 其餘 5 行的「直接依賴」 | `:117–121` | 見 R2 | ❌ |
| 門檻 ≥5 條或 ≥14 天；注入上限 4,000 字元 | `:116`、`:158` | `memory-ops.mjs:16–18`；`status` 實測 `maxChars=4000`、`memoryChars=3487`、`pendingOverThreshold=true` | ✅ |
| 只認 `deny`／`ask`，action 拼錯靜默忽略 | `:119`、`:155` | `guard.mjs:77–78`（其它 `continue`）、`:186`（deny 優先） | ✅ |
| Stop 提醒每會話最多 1 次 | `:121` | `stop-skill-nudge.mjs:96–101` | ✅ |
| session-skill-rules 無外部狀態檔 | `:120` | 該鉤子只讀 payload 的 `cwd`、輸出內嵌文字（`session-skill-rules.mjs:20–52`） | ✅ |
| impeccable 預過濾、`detector.extensions`、`sh`／`cmd.exe` 双分支 | `:122` | `hook-core.mjs:70–84`；`design-hook.mjs:41–47`；驗收 D 面兩分支真引擎皆報 | ✅ |
| `/skill-forge` 搭配 `--cost` | `:130` | 見 R1 | ❌ |
| `/memory-loop` 的 `--dry-run\|status\|audit\|search\|view` 與 8 個子命令 | `:129` | `argument-hint` 與 `memory-loop.md:34–80` 齊 | ✅ |
| `/memory-add` 原子寫、同文去重 | `:128` | `store.mjs:26`（sha256）、`:128–134`（`duplicate`、`renameSync`） | ✅ |
| `/skill-audit`、`/guardrails`、`/impeccable` 的定位與參數 | `:131–133` | 三份命令文件的 `argument-hint` 與正文；三份都經 `installed_plugins.json` 取 `installPath` | ✅ |
| 體檢 A–H、M 九面；驗收 A–D、W | `:64–65`、`:170–171` | `healthcheck.mjs` 9 個 `head("X]`；`accept-plugin-update.mjs` 有 A、B、C、D、W | ✅ |
| vendor 12 條＋自研 2 條；項目級 7 條；`code-review`／`pr` 二選一 | `:141–142` | `skills/` 14 目錄；`git ls-files .zcode/skills` 7；`skills/README.md:76` | ✅ |
| 路由母本 `subagents/AGENTS.md` → `~/.zcode/AGENTS.md` | `:140`、`:144` | 兩處路由段文字相同；本輪實際並行派發成功 | ✅ |
| 四個子智能體的工具表 | `:143–144` | `subagents/*.md:5–10` | ✅ |
| 拓撲圖的邊 | `:68–105` | `SKILL_TRG` 無出邊、`REV` 無入邊；`UAGENTS --> SF_H` 無資料流 | S2 |

### 3.2 技能源與模板

- `SKILL.md`：frontmatter 仍只有 `name`、`description`、`metadata`（`version`、`author`），`description` 未改；步驟 1–10 連續，第 7 步三個子項（觸發鏈／共享狀態／驗證層級）齊；`Inputs` 段連結的 `references/review-task-template.md` 存在。
- `report-template.md` 第 4 節與 `review-task-template.md` 的三問都在。派工模板的檔名式 `tasks/zcode/<yymmdd_hhmm>_review_<slug>.md` 與本次派工檔名一致。
- 本會話的 Skill 工具載到的技能正文來自 `C:\Users\Ben\.agents\skills\jtstudio-code-review`，內容即 v1.2.0（第 7 步在）——安裝態不只位元組相等，也已在新會話生效。
- 版本升 minor（1.1.0 → 1.2.0）配「新增強制步驟」是恰當的；`skills/README.md` 同步是「文檔與代碼同步」規則的要求。Spec 軸把這兩處記為「多做（輕微）」，主審不列為發現。

### 3.3 安裝態同步

| 檔案 | 倉內源 | 安裝態 | 位元組相等 |
|---|---|---|---|
| `SKILL.md` | 9,434 B | 9,434 B | 是 |
| `references/report-template.md` | 1,727 B | 1,727 B | 是 |
| `references/review-task-template.md` | 1,286 B | 1,286 B | 是 |

安裝態 `references/` 11 檔＝上表兩份模板＋`css`、`golang`、`java`、`javascript`、`kotlin-android`、`python`、`react-native`、`swift-ios`、`typescript` 9 份語言清單；倉內源 `references/` 只有 2 份模板，兩側目錄都只有 `SKILL.md` 與 `references/`。`~/.zcode/skills/` 與項目 `.zcode/skills/` 都沒有同名技能，無遮蔽。

### 3.4 測試與腳本重跑（Node v24.15.0）

| 指令 | 時間 | 結果 | 與實作者報告比 |
|---|---|---|---|
| `node --test --test-reporter=tap tests/*.test.mjs`（與本會話工具呼叫並發） | 02:16:30 起，13.2 s | 172：170 過／2 敗 | 多 1 條：`not ok 72` 是 `tests/hook-fail-open.test.mjs` 的 after 鉤子（O2） |
| 單獨重跑 `tests/hook-fail-open.test.mjs` 3 次 | 02:19 前後 | 13／13、13／13、13／13 | 併發時那條是誤報 |
| 單獨跑 `tests/subagents.test.mjs` | 02:19 前後 | 5 過／1 敗（`:50` 應當是 LF） | 即報告裡的 `not ok 161`，既有 CRLF |
| `vendored-skills`＋`skill-parity` | — | 10／10 | 相同 |
| `bash plugins/project-guardrails/test/entrypoints.test.sh` | — | PASS=79 FAIL=0 | 實作者未跑 |
| `node scripts/check-md-links.mjs .` | — | 89 個／34 檔，exit 0 | 相同 |
| `python skills/doc-protocol/assets/check-doc-budget.py --root .` | — | exit 0，各數見 0.2 第 17 條 | 逐項相同 |
| `node scripts/healthcheck.mjs` | — | exit 1，13 硬失敗（B 面 2、F 面 10、G 面 1） | 實作者未跑；全為既有（O1） |
| `node scripts/accept-plugin-update.mjs`（與工具呼叫並發） | 02:22:40 起 | FAIL（1 硬失敗）：C 面 47 過／1 敗，紅的仍是 `hook-fail-open` | O2 |
| `node scripts/accept-plugin-update.mjs`（單獨，不並發） | 02:24:26 起 | PASS：A 面四插件；B 面 `hook.run.failed` 0；C 面 47 條全過（跑在激活緩存上）；D 面 `sh` 112 ms、`cmd.exe` 111 ms、預過濾 exit 0 | 與連動圖 `:18` 一致 |

### 3.5 遠端與 CI

- `git ls-remote origin refs/heads/main` → `611e2a3bbff5841e6a85666e248ea3d06772651e`；GitHub API `commits/main` → 同一 sha（2026-12-30T17:06:01Z）。本地 `HEAD~1` 也是它。`7208df8` 只在本機。
- API `actions/runs?branch=main`：`611e2a3` success、`27ddfc5` failure、`746285a` success。基線是綠的；新提交只動 Markdown，CI 的 `health` 工作流沒有新紅的理由，但未 push 前無從實測。

### 3.6 提交範圍與倉庫衛生

- 提交恰 9 檔：`README.md`、`README.en.md`、`docs/linkage-map.md`、`skills/README.md`、`skills/jtstudio-code-review/SKILL.md`、`skills/jtstudio-code-review/references/report-template.md`、`skills/jtstudio-code-review/references/review-task-template.md`、`tasks/antigravity/261231_0201_linkage.md`、`tasks/antigravity/261231_0201_linkage_report.md`。`plugins/`、`tests/`、`.agents/`、`marketplace.json` 零改動。
- 未追蹤：兩份前序 push 報告、本次派工票、本報告。`.agents/memory/inbox/`、`.viewer.html` 在忽略清單內（`.gitignore:44`、`:47`）。
- 9 檔 SHA-256 兩兩相異；密鑰樣式掃描（GitHub／OpenAI／AWS 金鑰、私鑰塊、`api_key=`／`token=`／`password=` 賦值、`Bearer `）0 命中。`tasks/` 兩檔含本機絕對路徑，屬 owner 已允許的留檔內容；公開面的 `skills/README.md:68` 用的是 `~/` 寫法。

## 4. 連動與回歸檢查

### 4.1 觸發鏈

本次改動不動任何 hooks.json、命令或配置。涉及的鏈逐條如下：

| 鏈 | 核對 | 結果 |
|---|---|---|
| 技能自動觸發 | `SKILL.md` 的 `description` 未改，清單窗口內容不變；載入路徑解析到 `~/.agents/skills/jtstudio-code-review`，無同名遮蔽 | 無斷鏈 |
| 派工模板 → 任務檔 | 模板的檔名式與本次派工檔名一致 | 接通（但本次派工票沒帶固定三問 → S4） |
| 子 agent 路由 | `subagents/AGENTS.md` 與 `~/.zcode/AGENTS.md` 路由段文字相同；同一訊息並行派 `standards-reviewer`＋`spec-reviewer`，皆回報 | 接通 |
| 清單預算 | `skill-budget.mjs --json` 實測 total 20,752／budget 30,000 | 未超限 |
| CI 觸發 | 改動全為 `.md`；CI 跑的連結檢查、體量閘、單測在基線上皆綠 | 無新紅的理由（未實測） |

### 4.2 共享狀態

| 共享項 | 生產方 → 消費方 | 核對結果 |
|---|---|---|
| 技能三檔 ↔ `~/.agents/skills/jtstudio-code-review/` | 倉內源 → Skill 工具 | 逐位元組相等；多出的 9 份清單沒有被任何 SKILL.md 引用（已知，`skills/README.md:68`） |
| `skills/README.md` 的 v1.2.0 ↔ `SKILL.md` 的 `metadata.version` | 人手 → 讀者 | 同為 1.2.0 |
| 連動三檢查項的文字 | `SKILL.md:35–38` → `report-template.md:28–33`、`review-task-template.md:13–16`、`linkage-map.md:140` | 三處列舉已分叉，無守衛 → S1 |
| 插件版本號 | `plugin.json`／`marketplace.json` → 根 README 中英、`docs/linkage-map.md` 兩處 | 值一致；新增兩處不在同步口徑內 → R3 |
| `README.md`／`README.en.md` 導航表 | 人手 → 讀者 | 兩表同位置各 +1 行，連結可達 |

### 4.3 驗證層級

| 層 | 實作者覆蓋 | 本輪覆蓋 |
|---|---|---|
| L1 單元 | 171＝170／1 | 172＝170／2（並發）→ 單獨復跑釐清 |
| L2 鉤子直調 | 未跑 | bash 套件 79／0 |
| L3 體檢與連結 | 連結、體量閘、技能三檔位元組比對 | 體檢九面全跑、連結、體量閘 |
| L4 安裝態行為 | 技能三檔位元組比對 | 驗收 A–D PASS；經 junction 路徑實跑兩個 CLI |
| L5 新會話宿主 | 自述清單帶回描述（未附證據） | 本會話獨立復現：清單帶描述、開場注入在、兩軸派發成功、技能載到 v1.2.0 |

未驗證：連動圖 `:156`「寫成字串令設定失效」；`:16` impeccable「上游零改動」（倉內 `docs/upstream/` 沒有它的哈希清單，本輪未對上游比）；新提交的遠端 CI。

### 4.4 回歸與範圍

- 行為變更只有一項：審查流程多了一步強制連動檢查（流程層，不是運行時）。其餘是文件與模板。
- 未動區域已確認：`git diff --stat 611e2a3 HEAD` 只有那 9 個 Markdown。
- 情境分析：無狀態變更，無涉。

## 5. 建議與觀察

### 建議

**S1 連動三檢查項三處成文，已分叉。** 同一組列舉寫在 `SKILL.md:35–38`、`report-template.md:28–33`、`review-task-template.md:13–16`：只有 `SKILL.md:36` 含「CI triggers」，另兩處沒有；`tests/`、`scripts/` 無一引用 `jtstudio-code-review`，分叉不會被發現。兩面：三份各寫一次，讀者各取所需、不必跳轉；壞處是改一處漏兩處。方向：把列舉對齊，或讓兩份模板只留名稱並指向 `SKILL.md` 第 7 步；要守住的話加一條小測試，斷言三檔都含三個關鍵詞。

**S2 拓撲圖有懸空節點與一條無資料流的邊。** `docs/linkage-map.md:39` 的 `SKILL_TRG` 只有入邊、沒有出邊；`:59` 的 `REV` 只有出邊（並行輔審），沒有誰觸發它；`:73` 的 `UAGENTS --> SF_H`——`session-skill-rules.mjs` 不讀 `~/.zcode/AGENTS.md`，只是輸出內嵌文字，這條邊是「補強關係」不是資料流；`:64–65` 的 `HC`、`ACC` 沒連到四個插件節點。另外 3.3 表 `:143` 的「讀寫與依賴」只寫了工具名。方向：補 `SKILL_TRG --> REV`；`UAGENTS --> SF_H` 改成有向虛線或刪掉；`:143` 補一句「只讀倉內檔與 diff，寫入僅限各自聲明的產物」之類的實況。

**S3 連動圖文內數值自我重複。** 收件箱門檻「≥5 條或 ≥14 天」在 `:116` 與 `:158` 各一次，回落預算 `20000` 在 `:17` 與 `:156` 各一次。現在都對（對 `memory-ops.mjs:17–18`、`skill-budget.mjs:29`）。方向：各留一處，另一處改成指向。

**S4 本次派工票沒套用新模板的固定三問。** `tasks/zcode/261231_0212_review_linkage.md` 列了自己的五個核對項，沒有 `review-task-template.md` 的「固定連動檢查項（必答）」區塊。技能第 7 步是強制的，所以本輪沒漏查；但模板要真的起作用，得靠派工時照抄——可在 `subagents/AGENTS.md` 的審查路由那條補半句「派工照 `review-task-template.md`」。

**S5 生產遙測哨兵建議入賬本。** `tests/hook-fail-open.test.mjs:31–36` 在 after 鉤子斷言 `~/.zcode/hooks/plugin-telemetry.jsonl` 大小不變，用來抓「測試把遙測寫進生產文件」。它分不清測試洩漏與活會話鉤子的正常寫入（證據見 O2），所以在活會話裡一邊跑測試一邊工作就會誤紅。審查路由現在要求並行派兩軸，等於保證了並發。方向：改成斷言「測試期間沒有帶夾具特徵的行寫進生產遙測」，或只在 `PLUGIN_TELEMETRY` 顯式打開的那組比大小。是否立任務由 owner 定。

### 觀察

- **O1 體檢 13 硬失敗全為既有。** B 面 2 項：`project-guardrails` 12 處、`impeccable` 70 處「內容不同」——本輪逐檔比對，去 CR 後全部相同，真實內容差異 0、缺檔 0（快取 12／71 檔對倉內源 12／71 檔）。F 面 10 項：9 條 vendor 技能與 `jtstudio-code-review` 的 9 份「僅安裝態有」清單；`doc-protocol`、`architecture-diagram` 與 4 個子智能體的 F 面是綠的。G 面 1 項即 CRLF。A 面 4/4、C 面 0 ERROR／1 WARN、D 面 exit 0、H 面 89／34。對應賬本 A4/S8、A5。
- **O2 遙測哨兵誤紅的取證。** 全量跑時 after 鉤子報「測試動了生產的遙測文件」，`231622 !== 231521`，差 101 位元組。按時間窗查該文件：18:16:29.202Z–18:16:32.399Z 之間追加了 9 行，全是 `project-guardrails`、`outcome: pass`、每行 100–101 字元——活會話每次工具呼叫觸發的 PreToolUse 鉤子所寫。單獨重跑該檔 3 次 13／13、單獨跑驗收 PASS。不是本提交引入（該測試 2026-11-30 加入）。
- **O3 賬本「驗證子 agent 路由在新會話生效」可投影。** 本會話是路由片段落至 `~/.zcode/AGENTS.md` 之後的新會話；同一訊息並行派兩軸、皆回報，沒有落到 `general-purpose`，也沒有 `Agent type not found`。
- **O4 實作者未跑的三樣。** bash 套件、體檢、驗收腳本都不在報告的驗證清單裡；本輪補跑的結果見 3.4。連動圖 `:18` 寫了驗收 PASS，報告裡沒有對應的證據行。
- **O5 提交形態。** 主題行是英文；技能升 minor 與文件併在一筆 `docs(architecture)`；`(#158)` 是任務卡號，不是 GitHub issue（API 查無），push 後會成一個懸空引用，無害。與專案記憶「一行中文主題、按檔案類型分筆」的口徑不同；近 15 筆歷史多為英文主題、混合範圍，沿 2026-12-30 審查的 O4 只記錄。
- **O6 HANDOFF 沒有本次工作的日誌段。** 提交未動 `.agents/HANDOFF.md`，賬本也沒有 #158 這一項；日誌段留給 owner 會話收尾時補。
- **O7 賬本 S4 掛起項未動。** `jtstudio-code-review` 的 `description` 在本次改版中沒改，後 4 個觸發短語仍在清單 250 字元窗口之外，照舊等拍板。
- **O8 本機找不到 `gh`。** Git Bash、cmd、PowerShell 三處 PATH 都沒有，`C:\Program Files\GitHub CLI`、WinGet、scoop 目錄與 `%APPDATA%\GitHub CLI` 也都沒有。專案記憶兩行（`MEMORY.md:11`、`:48`）與 `regression-proof:65`、`upstream-skill-port` 多處以 `gh` 為前提，賬本「體檢加一面看遠端 CI」寫的也是 `gh run list`。本輪改用 `git ls-remote`（SSH，通）與 REST（`curl`，HTTP 200）。已寫一條記憶候選。
- **O9 收件箱有一條與現況相反的候選。** 開場注入顯示收件箱裡有「預算配置已丟失」一條；現況是已回填 `30000`（連動圖 `:17` 與本輪實測一致）。收件箱已達蒸餾門檻，蒸餾時核對該條要改寫還是取代。

## 6. 併入結論與建議順序

- **`7208df8`：退回——暫不可 push。** 阻擋 0、應修 3（R1、R2、R3）、建議 5、觀察 9。派工五項裡第 2–5 項屬實；第 1 項「連動矩陣與實況」有三處不符，全在 `docs/linkage-map.md`。
- 建議順序：
  1. 修 R1–R3，只動 `docs/linkage-map.md`（R3 若選「納入口徑」，另動 `AGENTS.md` 一行）；修完跑 `node scripts/check-md-links.mjs .`。
  2. 複審只看三處，owner 自核即可：`/skill-audit` 行有 `--cost` 而 `/skill-forge` 行沒有；五行「直接依賴」都有 `hooks/lib/project.mjs` 且 `:118` 沒有 `guard.mjs`；Mermaid 節點裡沒有版本號與 `=30000`。
  3. push；之後看一眼 CI——本機沒有 `gh`，用 REST：`https://api.github.com/repos/benntqoo/zcode-plugin/actions/runs?branch=main&per_page=3`。
  4. 本報告與派工票留存 commit；O3 的賬本項投影；S5 是否立任務由 owner 定。
  5. S1–S4 隨下次改動處理。
- 未驗證清單：連動圖 `:156` 的「字串令設定失效」；impeccable「上游零改動」對上游的哈希；新提交的遠端 CI；Standards 軸提到的歷史提交 `ac57954` 的提交類型（僅憑其報告，未另查）。
