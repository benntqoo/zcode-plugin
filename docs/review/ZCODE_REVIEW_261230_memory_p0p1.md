# zcode-plugin「memory-loop P0＋P1 v1.2.0」審查（2026-12-30）

- **Project**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`，`main`，HEAD `49a3b65`，ahead 2）
- **審查對象**：
  - commit `6ea28f6` feat(memory-loop): implement P0+P1 (v1.2.0) with audit, search, archive, and HTML viewer（22 檔，+1,756／−82，20:12:57）
  - commit `49a3b65` docs(tasks): add memory-loop P0+P1 implementation report（1 檔，+61，20:13:21）
- **對照文件**：任務票 `tasks/antigravity/261230_2008_memory_p0p1_impl.md` 與其 `_report.md`；規格真源 `tasks/antigravity/261230_1933_memory_loop_research_report.md`、`261230_1938_memory_html_research_report.md` 與兩份補充；本次派工 `tasks/zcode/261230_2043_review_memory_p0p1.md`
- **審查方式**：讀 `6ea28f6` 全量 diff（新增的 `memory-ops.mjs` 530 行、`viewer.mjs` 339 行、`tests/memory-p0p1.test.mjs` 228 行讀全文）；讀兩份調研報告、任務票、實作者報告、兩份命令文件與插件 README。在倉外暫存目錄建沙箱（每個情境一個獨立專案），直接調插件模組的純函數、以 `--cwd <沙箱>` 跑 CLI、以 SessionStart payload 跑鉤子（`PLUGIN_TELEMETRY=off`）；複製出的指令用 Git Bash 真跑；檢視器的客戶端腳本放進替身 DOM 跑。對本倉只跑唯讀的 `status`、`audit`，並讀實作者留下的 `.viewer.html`。重跑 `node --test`、`check-md-links`、`check-doc-budget.py`、`healthcheck`、`healthcheck --ci`；`git ls-remote` 核遠端頭；密鑰掃描（只數關鍵詞）；同一條消息並行派 `standards-reviewer` 與 `spec-reviewer`，結論由主審裁決。
- **開工四項**：專案名 `zcode-plugin` ✅、工作目錄 ✅、全局 `~/.zcode/AGENTS.md` 已載入 ✅。codegraph：MCP 工具已掛載、CLI 在 PATH，但本倉沒有索引，探測回覆「not indexed」並要求本會話不要再呼叫。本任務只審不改，沒有跑 `codegraph init`，改用 `git diff` 與 Read。
- **操作紅線**：未修改程式碼、未 commit、未 push；倉內唯一新增檔是本報告。沒有在本倉執行 `view`、`archive`、`write-memory`、`clear-inbox`、`add`，鉤子與 CLI 的寫入全部落在沙箱。沙箱與探針腳本都在倉外暫存目錄，審查結束已刪除。
- **結論**：**退回**。阻擋 1、應修 2、建議 7、觀察 8。P0 的門檻預警、原子寫入、截斷告警、audit，以及 search 與 XSS 轉義都做實了；擋住的是檢視器「一鍵複製 CLI 指令」——複製出來的指令不能直接執行，貼進 bash 還會把記憶文字裡的 `$(…)` 與反引號當命令跑。
- **本報告狀態**：未追蹤，待留存 commit

---

## 0. 總覽

### 0.1 派工八項結論

| # | 驗證項 | 判定 | 關鍵證據 |
|---|---|---|---|
| 1 | P0 門檻預警／dry-run／原子寫入順序與失敗回退 | ✅ | 5 條或 15 天觸發預警並引導 `--dry-run`；缺標記、空內容拒寫；活躍檔唯讀致 rename 失敗時 MEMORY.md 未變、`.bak` 是失敗前內容、inbox 3 條原樣。失敗會留 1 個 `.tmp`（S3）。`--dry-run` 是命令文件裡的程序步驟，CLI 沒有這個旗標 |
| 2 | audit 斷徑誤報／漏報、status 新欄位相容 | ✅ 可用；邊界見 S2 | 真斷徑 `src/deleted.mjs` 報出，佔位符、URL、圍欄內路徑不報；`memory:{exists,lines,bytes}` 與 `pending` 保留，新欄位齊全 |
| 3 | 注入排序／回退／被裁提示 | ✅ | 有改動檔時保留「命中改動檔」條目，無改動檔時換成「坑與根因」；鉤子端到端與函數結果一致；不規則文字回退按行截斷 |
| 4 | search 與 archive | ✅ search；archive 單行條目正確，多行條目錯（D2） | AND、`--topic`、`--path`、`--include-archive`、`--json` 全部如文件；穿越與範圍外皆 0；`--reason` 必填；先寫歸檔再改活躍檔；`git status` 只有工作樹變更，提交數不變，無暫存 |
| 5 | view 檢視器 | ✅ 零 CDN、XSS、儀表板；❌ 複製指令（D1）；❌ 多行條目（D2） | 生成檔 `<script` 2 個、外鏈 0；`</script>` 載荷在各欄位全部轉義；儀表板數字與 `status`、`audit` 逐項相同；`.viewer.html` 命中 `.gitignore:47` |
| 6 | 版本四處、文件、vendor、語言清單、未 push、無密鑰 | ✅ | 四處皆 1.2.0；vendor 與其餘插件 0 檔變動；`skills/jtstudio-code-review` 只追蹤 2 檔；遠端 `main` = `0b310fc`，本地 ahead 2；密鑰樣式 0 命中 |
| 7 | 重跑核數字 | ✅ | 166 條 165／1／0；87／27；體量閘逐項相同；healthcheck 本機 16（實作者環境 17，差在它的 `bash` exit 127），含 A 面 1 項預期紅 |
| 8 | 安全面 | ❌ 命令注入（D1）；`--out` 無邊界（S4） | `--topic` 穿越與 `--from` 五種穿越全部拒絕；search、view 讀不到 memoryDir 以外；複製指令在 bash 裡執行了 `$(touch PWNED_ADD)` 與 `` `touch PWNED_ARCH` `` |

### 0.2 實作者聲明核對表

| # | 實作者報告聲明 | 判定 | 核對方法 |
|---|---|---|---|
| 1 | CodeGraph MCP 工具可用 | ⚠️ 只對一半 | 工具有掛載；本倉無索引，查不了。實作者報告沒有說明有沒有用它查過 |
| 2 | P0-1：門檻、預警摘要、兩階段確認、原子寫入順序 | ✅ | 沙箱 T1、T2 |
| 3 | P0-2：截斷告警、audit、supersedes／confidence | ✅ 有偏離（S2） | 沙箱 T3；`status` 新欄位與旗標覆蓋 |
| 4 | P1-3：排序、回退、被裁提示 | ✅ 有偏離（S1） | 沙箱 T4，含鉤子端到端 |
| 5 | P1-4：search、archive | ✅ search；archive 多行 ❌（D2） | 沙箱 T5a、T5b |
| 6 | P1-5：檢視器零 CDN、`safeEmbedJson`、儀表板、複製指令、預設輸出與 gitignore | 零 CDN ✅、XSS ✅、儀表板 ✅、gitignore ✅（僅本倉）；複製指令 ❌（D1） | 沙箱 T6；本倉 `.viewer.html` |
| 7 | 版本四處同步；README 與命令文件同步並寫明定位 | ✅；文件有漂移（S5） | `plugin.json:3`、`marketplace.json:17`、兩份根 README `:52`；讀 diff |
| 8 | 明確不做 serve、Stop nudge、全自動抓取、向量庫 | ✅ | `hooks.json` 未動；插件裡唯一的子進程是 `git status --porcelain` |
| 9 | 本倉實跑 view：17,072 B、items 13、數字與 status 一致 | ✅ | 讀該檔：3,487／4,000／0.872／斷徑 1，與本次 `status`、`audit` 相同 |
| 10 | `node --test` 165／1／0；連結 87／27；體量閘各數字 | ✅ | 重跑，逐項相同 |
| 11 | healthcheck 17 項硬失敗 | ⚠️ 數字隨環境 | 本機 16；差 1 是實作者環境的 `bash` exit 127 |
| 12 | 紅線：vendor 零改、語言清單未入倉、未 push | ✅ | 檔案清單、`git ls-files`、`ls-remote` |

### 0.3 新發現表

| ID | 等級 | 摘要 |
|---|---|---|
| D1 | 阻擋 | 檢視器複製出的 CLI 指令不能直接執行（`$ML` 未定義時靜默成功、什麼都沒寫），貼進 bash 會執行記憶文字裡的 `$(…)` 與反引號 |
| D2 | 應修 | 多行條目只當一行處理：`archive` 留下孤兒延續行、歸檔不完整；檢視器不顯示延續行（本倉 42 行內容裡 29 行看不到） |
| D3 | 應修 | healthcheck 的記憶審計在 CI 與未裝 doc-protocol 的機器上靜默不跑 |
| S1 | 建議 | 排序輸出沒有封頂在 MAX_CHARS；`[pin]` 只是加分，不是「永不裁切」 |
| S2 | 建議 | audit 斷徑的誤報與漏報；長壽未複核不分區塊 |
| S3 | 建議 | archive 細節：首個子串命中即歸檔、重試重複追加、失敗留 `.tmp`、UTC 日期、`--from` 範圍過寬 |
| S4 | 建議 | `--out` 無邊界，可覆蓋任意既有檔 |
| S5 | 建議 | 文件與代碼不符，以及蒸餾流程裡兩處「軟」措辭 |
| S6 | 建議 | 環境變量解析三處兩種語義；同一組指標與校驗寫了兩遍 |
| S7 | 建議 | 測試缺口 |
| O1–O8 | 觀察 | 見第 5 節 |

### 0.4 兩軸子智能體結論的採納

| 來源 | 子智能體的發現 | 主審處置 |
|---|---|---|
| Standards | 複製指令用 `JSON.stringify` 當 shell 引號 | 採納為 D1，並補上 `$ML` 未定義時靜默成功這一半 |
| Standards | `--out` 無邊界 | 核實後採納，降為建議 S4：規格本身就定義 `view [--out <path>]`，只有操作者自己能傳 |
| Standards | healthcheck 的記憶審計多數情況不跑 | 實跑 `--ci` 證實，採納為 D3 |
| Standards | archive 首個命中、部分成功、續行孤兒 | 採納：續行歸 D2，其餘歸 S3 |
| Standards | 裁剪後輸出超過 maxChars | 採納，降為建議 S1：4000 是軟上限，超出量取決於被裁主題數 |
| Standards | audit 過濾與吞錯、重複代碼、文件不符、測試缺口 | 逐條核實後歸 S2、S5、S6、S7 |
| Spec | 檢視器是簡化版：無展開、無取代鏈、健康篩選缺「已取代」、無被截斷條目數 | 核實屬實；多行部分升為 D2（本倉資料上可見），其餘歸 S5 |
| Spec | 規格背離：KNOWN_ROOT_DIRS、長壽不分區塊、型別權重、pin、頁腳、摘要長度 | 前兩項歸 S2，pin 與頁腳歸 S1；型別權重與摘要長度核對後不算背離（見 3.3、O3） |
| Spec | 缺「把 dry-run 寫成硬步驟」 | 不算缺失：規格允許 `--dry-run` 模式，文件在該模式下是硬步驟；措辭問題歸 S5 |

## 1. 阻擋

**D1 檢視器「一鍵複製 CLI 指令」不可直接執行，且會把記憶文字當 shell 程式碼執行。**

- **位置**：`plugins/memory-loop/hooks/lib/viewer.mjs:283`（歸檔指令）、`:296-299`（新增指令）。
- **缺陷一：路徑是佔位符。** 兩顆按鈕產生的指令都以 `node "$ML"` 開頭，`$ML` 只在 `commands/memory-loop.md:20` 的命令體裡定義。終端裡貼上後 `"$ML"` 展開成空字串，Node 把空參數當成沒有腳本、去讀標準輸入。
  - 實測（Git Bash，stdin 非終端）：`node "$ML" add …` 離開碼 0、stdout 與 stderr 全空、收件箱沒有多出條目。指令裡的 `$(touch PWNED_ADD2)` 照樣被執行。
  - 規格驗收第三條「一鍵複製的 CLI 指令可直接於終端執行並通過」（`261230_1938_memory_html_research_report.md:144`）不成立。
- **缺陷二：引數用 `JSON.stringify` 拼。** 它只跳脫 `"` 與 `\`，不處理 `$`、反引號與 `!`。
  - 實測 A（`$ML` 已定義）：`--fact "規則 $(touch PWNED_ADD) 與 $HOME \"雙引號\" 結尾"`。bash 執行了指令替換，標記檔誕生；寫進收件箱的事實變成「規則  與 /c/Users/Ben "雙引號" 結尾」，原文已被改寫。
  - 實測 B（歸檔按鈕）：`--match "[pin] `touch PWNED_ARCH` 之後 \"雙引號"`。反引號被執行，標記檔誕生；隨後因為 `--match` 的內容已被替換掉，歸檔報「未匹配到」、離開碼 1。
  - 本倉真實資料：`MEMORY.md` 的 13 條裡有 5 條，前 32 字元含反引號或 `$`，按鈕給出的指令都屬於這一類。第一條是 ``**Bash 工具会吃掉一层反斜杠，`/tmp` 路径 node``。
- **為什麼算阻擋**：記憶檔隨 git 走，內容可能來自任何一台機器或被提示注入影響的代理；一個「複製指令」按鈕把這些文字變成可執行的 shell，而且是在真實資料上必然發生。同時該功能對每一條記憄都不能照抄執行。
- **測試沒有覆蓋**：`tests/memory-p0p1.test.mjs:199-227` 只測 JSON 嵌入的 XSS。
- **方向**：把 `"$ML"` 換成 `project.mjs` 的絕對路徑（`import.meta.url` 取得到），或讓檢視器連定義 `ML` 的那一行一起給出；引數不要拼進 shell 字串，改走標準輸入或檔案（例如 `--fact-file`），或做所屬 shell 的單引號跳脫；補一條測試，對含 `` ` ``、`$`、`"` 的條目驗證複製出的指令在 bash 裡原樣寫入。

## 2. 應修

**D2 多行條目只當一行處理，archive 與檢視器都受影響。**

- **同一模組裡兩套條目模型**：`memory-ops.mjs:126-173` 的 `parseMemoryEntries` 把縮進延續行算作同一條；`memory-ops.mjs:496`、`:517` 的 `archiveEntry` 與 `viewer.mjs:19-55` 的 `parseBulletItems` 只認列表行。
- **archive 實測**（沙箱）：條目「多行条目第一行：GitHub 直連不通」帶一行縮進延續。歸檔後活躍檔剩下 `  第二行延續：API 通、頁面超時的細節在這裡` 這一行孤兒，歸檔檔裡只有第一行。下一次注入時，這行孤兒會被 `parseMemoryEntries` 接到前一條條目後面。父條目歸檔後，其下的子條目也原樣留下。
- **檢視器實測**（本倉，讀實作者 20:11:53 生成的檔）：`MEMORY.md` 有 13 個列表行與 29 行縮進延續，檢視器 items 13 條，29 行延續一行都不在裡面。「全文閱讀與溯源」（規格 `261230_1938_memory_html_research_report.md:65`）在擁有者自己的記憶上就不成立。
- **為什麼算應修**：`commands/memory-loop.md:53` 要求代理在蒸餾時呼叫 `archive --match`；照文件在本倉使用，就會得到孤兒行與不完整的歸檔。規格承諾「絕不發生資料蒸發」（`261230_1938_memory_html_research_report.md:108`），歸檔記錄卻只有半條。
- **方向**：以「列表行＋縮進延續行」為一個單位——archive 整段移出、整段寫進歸檔；檢視器與排序共用同一個解析器。

**D3 healthcheck 的記憶審計在 CI 與未裝 doc-protocol 的機器上不跑。**

- **位置**：`scripts/healthcheck.mjs:224`、`:228` 呼叫 `checkMemoryAudit()`，兩處都在 `checkBudget()` 裡；而 `checkBudget()` 在 `:191`（`if (CI) return;`）與 `:198-201`（未裝 doc-protocol）提早返回。
- **實測**：`node scripts/healthcheck.mjs --ci` 的輸出裡沒有任何 `memory-loop 审计` 行，也沒有 D 面。本機非 CI 模式才有那一行 WARN。
- **為什麼算應修**：規格要「定期暴露斷徑與超限」（`261230_1933_memory_loop_research_report.md:170`）。定期的載體是 GitHub Actions，跑的正是 `--ci`；沒裝 doc-protocol 的機器也一樣看不到，連一行「跳過」都沒有。
- **方向**：把 `checkMemoryAudit()` 移出 `checkBudget()`，由主流程呼叫，自帶 try/catch；根 `AGENTS.md`「提交前」的八面說明補上這一項。

## 3. 逐項檢查

### 3.1 項 1 —— 門檻預警、dry-run、原子寫入與失敗回退

**門檻預警（沙箱，跑 SessionStart 鉤子）**

| 情境 | 結果 |
|---|---|
| 無候選 | 無收件箱提示 |
| 4 條新鮮候選 | 溫和提示，無「预警」 |
| 5 條 | 「已达 5/5 条门槛」，提到 `--dry-run` |
| 環境變量 `MEMORY_LOOP_DISTILL_THRESHOLD=2`，5 條 | 「已达 5/2 条门槛」 |
| 最舊 13 天 | 無預警 |
| 最舊 15 天 | 「最旧候选已积压 15 天（门槛 14 天）」 |
| 20 條長候選 | 清單 794 字元（上限 800），整段提示 978 字元 |

**原子寫入與失敗回退（沙箱，MEMORY.md 舊內容＋inbox 3 條）**

| 情境 | 結果 |
|---|---|
| 內容缺 `<!-- memory-loop -->` | 離開碼 1；MEMORY.md 未變；inbox 3 條；連 `.bak` 都沒建 |
| 內容全空白 | 離開碼 1；「MEMORY.md 内容为空，拒绝写入」 |
| 正常寫入 | 離開碼 0；MEMORY.md 為新內容；`.MEMORY.md.bak` 為舊內容；無 `.tmp` |
| 活躍檔設唯讀，再寫入 | rename 報 EPERM、離開碼 1；MEMORY.md 未變；`.bak` 是失敗前內容；inbox 仍 3 條；留下 1 個 `MEMORY.md.<pid>.<ts>.tmp` |

- 順序與規格一致：先備份、再 tmp 與 rename、再校驗，`clear-inbox` 是另一條指令，只有成功後才會被執行。「inbox 不丟」在兩種失敗下都成立。
- **dry-run 是程序步驟，不是程式功能**：CLI 沒有 `--dry-run`；兩階段確認寫在 `commands/memory-loop.md:60-61`。不帶旗標時文件允許直接寫入再清（見 S5）。
- 寫入失敗不會自動還原，但備份已在；離開碼非 0，文件要求代理停下。

### 3.2 項 2 —— audit 與 status

沙箱 MEMORY.md 放 14 行各種引用，根目錄只有 `src/`：

| 引用 | 結果 | 評註 |
|---|---|---|
| `` `src/real.mjs` ``（存在） | 不報 | ✅ |
| `` `src/deleted.mjs` `` | 報 | ✅ 真斷徑 |
| `` `services/gone/x.md` ``（頂層目錄已刪） | 不報 | 漏報，S2 |
| `` `lib/never-existed.mjs` ``（本倉沒有 `lib`） | 報 | 誤報，S2 |
| `` `.agents/HANDOFF.md:7-23` `` | 報 | 誤報，S2 |
| `` `src/a/../deleted2.mjs` `` | 報 | 只查首段 `..` |
| 佔位符、URL、`~`、盤符、`./`、`../`、帶空格的指令 | 不報 | ✅ |
| 圍欄內的反引號路徑 | 不報 | ✅ 圍欄邏輯有效 |
| 純文字路徑、Markdown 連結目標 | 不報 | 設計上只掃反引號 |
| inbox `files[]`：`src/deleted6.mjs`、`services/gone/y.md`、`foo/bar` | 報、不報、不報 | 同上兩類 |

- 長壽未複核：「## 協作口徑」下一條 2025-01-01 的條目被報（728 天）。規格限「本機環境」區塊（S2）。
- `status` 鍵：`root`、`memoryDir`、`pending`、`memory{exists,lines,bytes}` 保留；新增 `memoryChars`、`maxChars`、`truncated`、`usageRatio`、`oldestPendingDays`、`pendingOverThreshold`、`topicsCount`、`archiveCount`。`--max-chars`、`--threshold`、`--max-age` 可覆蓋。
- 本倉現況：`chars 3487／4000`、`usageRatio 0.872`、`nearLimit true`、斷徑 1（`.mimosa/security-policy.json`）、過時 0。

### 3.3 項 3 —— 注入排序

| 檢查 | 結果 |
|---|---|
| 971 字元、maxChars 700、有改動檔 `dirty-file.txt` | 選後 546 字元；保留「命中改動檔的條目」「[pin] 鐵律一」「專題索引」 |
| 同上，無改動檔 | 「命中改動檔的條目」換成「坑與根因」 |
| 鉤子端到端（真 git 倉、檔案未追蹤） | 與「有改動檔」的函數結果一致 |
| 尾部提示 | 「…已按相关性裁剪，另有 3 条未注入（主题：雜項、坑）；可用 project.mjs search 检索或查看 MEMORY.md」 |
| 不規則文字（無標題無列表） | 回退按行截斷，`fallback: true` |
| 6 條 `[pin]`、各約 240 字元、maxChars 1000 | 保留 3 條、裁掉 3 條（S1） |
| 40 個長標題區塊、maxChars 4000 | 輸出 4,840 字元，尾行 1,062 字元（S1） |

- 規格的型別權重「pitfall／convention 優先於 preference／pointer」：實作按關鍵詞給 pitfall 與 convention +2、fact +1、其餘 0，先後次序相符。
- 路徑親和的 `git status --porcelain`：本倉 5 次 15–18 ms，沙箱 13–14 ms，遠低於鉤子的 150 ms 逾時（O2）。

### 3.4 項 4 —— search 與 archive

**search（沙箱：MEMORY.md、`topics/a.md`、`topics/b.md`、`archive/2026-12.md`，外加誘餌 `topics/note.txt`、`inbox/zz.md`、`.viewer.html`、memoryDir 之外的兩個檔）**

| 呼叫 | 結果 |
|---|---|
| `alpha` | `MEMORY.md`、`topics/a.md`，3 行 |
| `alpha beta` | 只剩 `MEMORY.md:4`（AND） |
| `ALPHA` | 3 行（不分大小寫） |
| `--topic a` | 只搜 `topics/a.md` |
| `--include-archive` | 加入 `archive/2026-12.md` |
| `--topic a --include-archive` | 不含歸檔（S5） |
| `--path topics` | 只剩 `topics/a.md` |
| `--topic ../../secret`、`--topic ..\secret` | 0 |
| memoryDir 之外的兩個標記、檢視器、txt | 0、0、0、無 |
| `--dry-run` 當關鍵詞 | 被當旗標吃掉，query 為空，倒出全庫 9 行（S5） |
| 不存在的 topic | 離開碼 0、count 0、無提示（S5） |

**archive（沙箱）**

| 情境 | 結果 |
|---|---|
| 缺 `--reason`、缺 `--match` | 離開碼 1 |
| `--from` 給 `../MEMORY.md`、`/etc/passwd`、`C:\Windows\win.ini`、`topics/../../outside.md`、`..\MEMORY.md` | 5 种全部拒絕 |
| 單行條目 | 歸檔行 `- [superseded 2026-12-30 | from: MEMORY.md | reason: 已改用 junction | replaced_by: 新路徑] …`；活躍檔已移除 |
| 多行條目 | 見 D2 |
| git | `M MEMORY.md`、`?? archive/`；提交數仍 1；暫存 0 —— 永不自動 commit ✅ |
| 第二步失敗（活躍檔唯讀） | 離開碼 1；歸檔檔已寫入；活躍檔未動；留 1 個 `.tmp`；重試後歸檔有兩筆（S3） |
| `now` 設在 2026-12-31T18:00Z（本地已是 01-01） | 檔名 `2026-12.md`、標籤 `2026-12-31`（S3） |
| `--match 路徑` 可中兩條 | 歸檔第一條，無歧義提示（S3） |

### 3.5 項 5 —— view 檢視器

沙箱在 MEMORY.md 條目、區塊標題、topics、archive 的 reason、inbox 的 fact／evidence／files／supersedes／type 全部放入 `</script><img src=x onerror=alert(1)>`：

| 檢查 | 結果 |
|---|---|
| 生成 | 離開碼 0，14,185 B，items 5，inbox 1 |
| `<script` 起始數 | 2（JSON 與客戶端腳本） |
| JSON 區塊外的原始 `<img`、`onerror=` | 0、0 |
| `http(s)://`、`<script src=`、`<link href=http`、`@import`、`url(` | 全部 0 |
| 客戶端腳本在替身 DOM 裡渲染 | 無錯誤；卡片 6 張；原始 `<img` 0、`&lt;img` 12、`&lt;/script&gt;` 9 |
| 搜尋框輸入 `.*+?^${}()|[]\` | 無錯誤 |
| 搜尋 `onerror` | `<mark>` 4 個，原始 `<img` 0 |
| 儀表板對 `status` 與 `audit` | chars、maxChars、usageRatio、truncated、pending、oldestPendingDays、overThreshold、topics、archive 逐項相同 |
| 多行條目的延續行 | 不在 items 裡（D2） |
| 複製指令 | D1 |
| `.viewer.html` | `git check-ignore` 命中 `.gitignore:47`；`.MEMORY.md.bak` 命中 `:48` |
| 本倉實跑檔（實作者 20:11:53） | 17,072 B，`<script` 2 個，外鏈 0 |

### 3.6 項 6 —— 版本、文件、vendor、推送狀態、密鑰

- 版本：`plugins/memory-loop/.zcode-plugin/plugin.json:3`、`marketplace.json:17`、`README.md:52`、`README.en.md:52` 皆 1.2.0；插件文件裡已無 1.1.3。
- 定位：`plugins/memory-loop/README.md:6` 與兩份根 README 都寫了與 IDE 自帶記憶分層互補。
- vendor 與其餘插件：兩個提交在 `skills/`、`docs/upstream/`、另外三個插件下 0 檔變動；`hooks.json`、`io.mjs` 未動。
- 語言清單：`skills/jtstudio-code-review` 只追蹤 `SKILL.md` 與 `references/report-template.md`。
- 未 push：`git ls-remote` 遠端 `main` = `0b310fc`；本地 ahead 2、behind 0。
- 密鑰：兩個提交的新增行裡，密鑰樣式與 URL 內嵌憑證 0 命中；通用詞只有調研報告裡 5 處「token」，都在講未來 `serve` 模式的一次性 token。
- 檔案歸類：新增的 13 個檔 `git check-ignore -v --no-index` 皆無輸出。

### 3.7 項 7 —— 重跑

| 指令 | 時間 | 結果 | 對報告 |
|---|---|---|---|
| `node --test tests/*.test.mjs`（Node v24.15.0） | 20:51:01 | 166 條：165 過／1 敗／0 跳，1,225.1 ms，exit 1 | ✅ |
| 失敗項 | — | `tests/subagents.test.mjs:43`（CRLF，既有） | ✅ |
| `node scripts/check-md-links.mjs .` | 20:51 | 87 個全部可達（27 檔） | ✅ |
| `python -B …/check-doc-budget.py --root .` | 20:51 | exit 0；handoff 1783 行／188,827 B；instructions 90 行／8,697 B／22 條；ledger 2354 B／6 行／6 活躍／0 死行／最長行 382 B | ✅ 逐項相同 |
| `node scripts/healthcheck.mjs` | 20:51:02 | FAIL（16 硬失敗）：A 1、B 4、F 10、G 1；C 0 ERROR／1 WARN；D exit 0 加一組 WARN | 報告 17（O1） |
| D 面新增行 | — | `⚠️ memory-loop 审计（WARN，不阻挡）：MEMORY.md 3487/4000 (87%)`，下接「接近注入上限」「发现 1 处引用路径已不存在」 | ✅ |
| `node scripts/healthcheck.mjs --ci` | 20:5x | 沒有 `memory-loop 审計` 行 | D3 |

### 3.8 項 8 —— 安全面

| 面 | 結果 |
|---|---|
| `--topic` 穿越 | 0 命中（只與檔名比較，不進路徑） |
| `archive --from` 穿越 | 5 種寫法全部拒絕 |
| search／view 讀取範圍 | memoryDir 之外的誘餌、`inbox/` 與 `topics/` 裡的非 md 檔都讀不到 |
| XSS | 見 3.5，全鏈路轉義 |
| 命令注入 | ❌ D1 |
| `--out` | 無邊界（S4）：`--out important.txt` 把既有檔覆蓋成 HTML；`--out ../escaped-outside-project.html` 寫到專案之外 |

## 4. 回歸檢查

- **意圖重述**：把 memory-loop 從「固定前綴截斷的單檔記憶」升成「門檻驅動、原子寫入、可審計、分層可檢索、可視覺檢視」的 1.2.0，同時不引入新鉤子事件與外部依賴。
- **安全性所繫的一個事實**：「記憶文字永遠只當資料」。在 HTML 這一側成立（JSON 嵌入、文字節點、屬性值三處都轉義）；在 shell 這一側被推翻（D1）。
- **行為變更摘要（對 `0b310fc`）**：SessionStart 在 MEMORY.md 超過 4000 字元時由前綴截斷改為排序裁剪；收件箱滿 5 條或最舊滿 14 天時提示升級為預警；有 `topics/` 時多一行提示；CLI 新增 `audit`、`search`、`archive`、`view`、`write-memory` 與 `--supersedes`、`--confidence`；`status` 多 8 個欄位；healthcheck D 面多一組 WARN；`.gitignore` 多兩行；版本 1.1.3 → 1.2.0。
- **未動區域**：`hooks.json`、`io.mjs`、另外三個插件、vendored 技能、`scripts/` 下其餘腳本。
- **範圍蔓延**：無。22 個檔案都對應任務票；規格提到的 `view --open` 沒做，任務票也沒要。
- **情境分析**：

| 情境 | 現況 |
|---|---|
| 寫入前校驗失敗 | 拒寫，inbox 不動 |
| 落盤失敗（rename EPERM） | 檔未變、備份在、inbox 不動；留 `.tmp` |
| 不帶 `--dry-run` 的蒸餾 | 文件允許直接寫入再清收件箱 |
| 歸檔時第二步失敗 | 歸檔多一筆、活躍檔不動、離開碼 1；重試再多一筆 |
| 歸檔多行條目 | 活躍檔留孤兒行，歸檔不完整（D2） |
| 複製指令貼到未定義 `$ML` 的終端 | 離開碼 0、無輸出、未寫入（靜默） |
| 複製指令貼到定義了 `$ML` 的 bash | 記憶文字裡的 `$(…)` 與反引號被執行（D1） |
| `--out` 指向既有檔 | 覆蓋 |
| `MEMORY_LOOP_MAX_CHARS=-1` | 注入從 12 條縮到 2 條，無報錯（S6） |
| CI、未裝 doc-protocol | 記憶審計不跑（D3） |
| 別的倉庫跑 `view` | `.viewer.html` 與 `.MEMORY.md.bak` 變成未追蹤檔（S5） |

## 5. 建議與觀察

### 建議

**S1 排序輸出沒有封頂，`[pin]` 不是「永不裁切」。**
- `memory-ops.mjs:257-258` 給尾部提示固定留 120 字元，`:299-300` 卻把所有被裁主題名寫進去。40 個長標題區塊、maxChars 4000 時輸出 4,840 字元；條目都放不進時輸出 5,361 字元。一般的 MEMORY.md 只超出幾十字元。方向：尾行限制長度或只列前幾個主題。
- 規格寫 `[pin]` 與「## 核心」「永不裁切」（`261230_1933_memory_loop_research_report.md:126`），實作是 +10。6 條 pin 在 1000 字元下裁掉 3 條。方向：文件寫清楚「優先，不是保證」，或讓 pin 突破預算。

**S2 audit 斷徑的誤報與漏報。**
- 誤報：帶行號的引用 `.agents/HANDOFF.md:7-23`（`memory-ops.mjs:312-324` 沒剝行號與錨點）；`KNOWN_ROOT_DIRS`（`:323`）放行本倉沒有的頂層目錄，規格寫的是過濾「非既有頂層目錄開頭」的字串。
- 漏報：頂層目錄整個刪掉時不報，而這正是最典型的斷徑。
- 長壽未複核（`:388-398`）不分區塊；規格限「本機環境」。目前本倉沒有滿 180 天的條目，半年後會開始累積噪音。
- 讀不了的 topics 檔被靜默跳過，輸出裡沒有 skipped 計數。

**S3 archive 細節。**
- `memory-ops.mjs:496` 取第一個子串命中，沒有歧義檢查。
- 第二步失敗後重試會重複追加；規格寫「可冪等去重」。
- 兩步失敗都留下 `.tmp`（`writeTextAtomic` 沒有失敗清理），而 `.tmp` 不在 `.gitignore` 裡，會出現在 `git status`。
- 歸檔檔名與標籤用 UTC 日期（`:501-503`）；本地 01-01 凌晨的歸檔會記進 12 月。
- `--from` 只擋穿越，memoryDir 下任何檔都收（例如 `.MEMORY.md.bak`）。

**S4 `--out` 無邊界。** `project.mjs:233` 原樣交給 `viewer.mjs:321-322`，`writeTextAtomic`（`memory-ops.mjs:25`）會 `mkdirSync` 並覆蓋既有檔。旗標沒有文件、沒有測試，與 `archive --from` 的校驗、`commands/memory-loop.md:91`「只改 memoryDir 下的文件」都不一致。方向：拒絕覆蓋既有的非 HTML 檔，或至少寫進文件。另：回傳的 `file` 是相對字串。

**S5 文件與代碼不符。**
- 注入文案（`memory-ops.mjs:121`、`recall-memory.mjs:78`）與檢視器輸出都寫 `node "$ML" …`，`$ML` 只在命令檔裡定義。
- `commands/memory-loop.md:43`「已 gitignore」只對本倉成立；插件是全局的，別的倉跑 `view` 會多出兩個未追蹤檔。方向：文件寫明要自行加忽略規則，或 `view` 順手寫進 `.git/info/exclude`。
- 檢視器 `:185` 寫「confidence（默认 high）」，`store.mjs:53-59` 不設預設。
- `plugins/memory-loop/README.md:39-44` 的入庫表缺 `topics/`、`archive/` 兩行，根 README 說它們隨倉庫提交。
- `--out`、`--max-chars`、`--threshold`、`--max-age`、`--stale-days`、`--content` 六個旗標零文件。
- 帶 `--topic` 時 `--include-archive` 不生效；不存在的 topic 靜默回 0；想搜以 `--` 開頭的詞會倒出全庫。
- 檢視器是簡化版：沒有「點擊卡片展開」、沒有取代鏈、健康篩選只有「全部／僅告警」、儀表板沒有被截斷條目數。
- 蒸餾流程兩處軟措辭：`--dry-run` 是「強烈建議」，不帶就跳過 diff；原子寫入是「優先」，繞過就沒有備份與校驗。規格把「先報 diff 再清收件箱」列為防模型跳過的解法。方向：兩處改成「必須」。

**S6 解析與重複代碼。**
- 環境變量解析三處兩種語義：`recall-memory.mjs:26-28` 接受非正數（`MEMORY_LOOP_MAX_CHARS=-1` 讓注入縮到 2 條；門檻 -3 的文案是「已达 1/-3 条门槛」），`project.mjs:150-153` 要求大於 0，`project.mjs:156-158` 的環境變量回退是死代碼。
- `project.mjs:171-186` 與 `memory-ops.mjs:355-365` 各算一遍同組指標；`project.mjs:82-88` 與 `memory-ops.mjs:483-486` 是同一段路徑校驗；型別關鍵詞正則在 `memory-ops.mjs:189`、`:204` 與 `viewer.mjs:34-37` 各一份。倉規「同一事實不要寫兩遍」。

**S7 測試缺口（`tests/memory-p0p1.test.mjs`）。**
- 第 4 條不具鑑別力：拿掉 `changedPaths`，輸出逐字相同（186 對 186）；`[pin]` 條目同時放在「## 核心」下，兩個 +10 分不開；也沒有長度斷言。
- 第 6 條只走成功路徑；「不留 .tmp」只看 memoryDir 頂層。
- 五個新子命令只有 `status` 經過 `main()`，`parseArgs` 的旗標接線沒測；複製指令、多行條目、兩種失敗路徑、`detectChangedPaths`、`checkMemoryAudit` 都是 0 測試。

### 觀察

- **O1 數字隨環境。** healthcheck 實作者 17、本機 16、上輪 15；多的 1 是 A 面 `memory-loop 1.2.0 ≠ 激活 1.1.3`（版本 bump 後、GUI 更新前的預期紅），實作者環境再多一個 `bash` exit 127。
- **O2 路徑親和在鉤子裡可用。** 沙箱端到端與函數結果一致；`git status --porcelain` 本倉 15–18 ms。大倉超過 150 ms 時會靜默回空（fail-open），屬設計取捨。
- **O3 門檻摘要的長度口徑。** 清單 794 字元、整段 978 字元；規格的「上限 800 字元」指清單。清單尾行寫著未替換的 `"$ML"` 佔位。
- **O4 本倉實跑的檢視器與 status 一致。** 17,072 B，3,487／4,000／0.872／斷徑 1／過時 0，零 CDN。
- **O5 本倉的 1 處斷徑是 `.mimosa/security-policy.json`。** 體檢 D 面從此每次多一行 WARN，直到該檔重建或記憶改寫。
- **O6「蒸餾強制取代」只落在命令文件。** `commands/memory-loop.md:53` 寫「必須」，沒有機械檢查；`write-memory` 可以在收件箱還有帶 `supersedes` 的候選、而新內容仍含舊說法時提示。
- **O7 遠端 CI 本輪未查。** `gh` 不在這個 shell 的 PATH 裡；基線沿用 run 52713140451。
- **O8 審查者本輪自我更正。** 第一版探針有四處自己的錯：search 呼叫沒帶 `--json`、替身 DOM 的下拉預設值給成空字串、端到端沙箱不是真 git 倉、耗時取了不存在的欄位。都在同一輪內改掉重跑，結論以第二次為準。

## 6. 結論與 push 裁決

- **裁決：退回。`6ea28f6` 不建議照現狀 push。** 擋住的是 D1：檢視器的兩顆複製按鈕，複製出來的指令對每一條記憶都不能照抄執行，貼進 bash 會執行記憶文字裡的指令替換，本倉 13 條裡 5 條會中。`49a3b65` 只是報告留檔，本身無問題，跟主提交一起走。
- **已經做實、不必重審的部分**：門檻預警與環境變量、原子寫入順序與失敗時 inbox 不丟、截斷告警、`status` 相容、注入排序與回退、search 的參數集與讀取範圍、`archive` 的必填與穿越防護與永不自動 commit、檢視器的零 CDN、XSS 轉義與儀表板一致性、版本四處、vendor 零改、語言清單未入倉、無密鑰。
- **建議順序**：
  1. 修 D1，補一條「複製指令在 bash 裡原樣寫入」的測試。
  2. 同一輪修 D2（條目以列表行加延續行為單位）與 D3（記憶審計移出 `checkBudget`）。D2 在本倉的 29 行延續上可見，照文件蒸餾就會踩到。
  3. S1 至 S7 可併入同一筆或另開票；其中 S5 的文件漂移與 S7 的測試缺口成本最低。
  4. 修完後只需重審 D1 至 D3 三點與回歸；push 後在 GUI 更新插件，再看一眼 `health` 工作流。
- **未驗證清單**：互動終端（stdin 是 TTY）下 `node "" …` 的行為；PowerShell 與 cmd 下的跳脫；`MEMORY_LOOP_MAX_CHARS=-1` 之外的其他異常環境變量；遠端 CI；大倉裡 `git status` 是否超過 150 ms；`.viewer.html` 在真實瀏覽器裡的剪貼簿行為（`navigator.clipboard` 不可用時按鈕靜默無效，只有預覽區可手動複製）。
