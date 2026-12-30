# zcode-plugin「memory-loop 複審 R1／R2＋R5 修復」複審（2026-12-30）

- **Project**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`）
- **審查對象**：`1537c71` fix(memory-loop): use stdin-json heredoc/here-string for viewer CLI (R1), harden tests (R2), and sync 9-surface docs (R5)（13 檔，+726／−163）；連同前面三筆待推送的提交 `6ea28f6`、`49a3b65`、`295bdc3` 一起給 push 裁決
- **對照文件**：派工 `tasks/zcode/261230_2214_rereview_r1r2.md`；修復票 `tasks/antigravity/261230_2208_memory_fix_r1r2.md` 與實作者報告 `tasks/antigravity/261230_2208_memory_fix_r1r2_report.md`；真源 `docs/review/ZCODE_REREVIEW_261230_memory_fix.md`
- **審查方式**：讀修復票、實作者報告、`1537c71` 的 diff 與改後的 `project.mjs`、`viewer.mjs`、測試文件、`healthcheck.mjs` 全文；並行派 `standards-reviewer` 與 `spec-reviewer` 兩軸。寫入類驗證全部在 `%TEMP%` 沙箱（兩個假 git 倉加一個空的工作目錄，結束後已刪）：把檢視器頁面自己的內聯腳本跑在替身 DOM 上，取按鈕實際產生的指令，按「貼上等價」的方式交給 Git Bash 5.3.20（餵 stdin）與 Windows PowerShell 5.1.26100（`-EncodedCommand`）真跑；對插件與測試的沙箱副本做變異檢驗並對存活變異補行為探針；重跑 tests、link、healthcheck（本機、`--ci`）、doc-budget。本倉 `.agents/memory/` 只讀。
- **操作紅線**：未修改程式碼、未 commit、未 push、未對本倉跑會寫入的 CLI 或鉤子；只寫本報告。ahead 4，遠端 `main` 仍是 `0b310fc`。工作區裡有一處不是評審對象的未提交改動，見 P9。
- **結論**：**可送審，可 push**。阻擋 0、應修 1、建議 4、觀察 9。R1 已修並做實（兩種 shell、16 類載荷加 4 個歸檔按鈕，全部原樣、零執行、不動別倉），R5 已修；R2 五項裡四項落地，剩下「歸檔指令的出貨路徑沒有守衛」一項，是測試缺口而不是產品缺陷。另有一個與這幾筆提交無關、但會讓修好的功能在本機裝了也用不了的事實，見 P1。
- **本報告狀態**：未追蹤，待留存 commit

---

## 0. 總覽

### 0.1 前次發現逐項結論

| ID | 前次等級 | 本輪判定 | 證據 |
|---|---|---|---|
| R1 | 阻擋 | **已修** | 載荷全部改走標準輸入 JSON（`project.mjs:208-219`、`:240-257`），頁面出貨的指令是單引號 heredoc 與單引號 here-string（`viewer.mjs:50-53`、`:331-332`）。沙箱 52/52：見 3.1 |
| R2 | 應修 | **部分修** | 多來源探測加顯式跳過、`replaced_by` 斷言、`--ci` 含 M 面三項有變異被殺或可見跳過為證，`pluginFile` 屬實；「測出貨路徑」只有 add 那一半有效，歸檔那一半沒守到，見 Q1 |
| R3 | 建議 | 未修 | 修復票未列；`memory-ops.mjs` 在本筆沒動，D2 的四個邊角現狀不變 |
| R4 | 建議 | **已隨 R1 消失**，且前次歸因有誤 | 載荷不再經 argv，以 `/` 開頭與連寫反斜杠兩種事實現在兩種 shell 都原樣。前次把連寫反斜杠算成 Git Bash 的缺陷是探針啟動方式造成的假象，更正見 P2 |
| R5 | 建議 | **已修** | 九面說明 7 處與 `healthcheck.mjs:12` 頭注都改了，活文檔裡沒有「八面」殘留 |
| R6 | 建議 | 部分修 | `CLI_ABS_PATH` 改用 `DEFAULT_CLI_PATH`（`viewer.mjs:14`）、頁面的跳脫副本已移除。新增的重複見 Q2；`memory-ops.mjs:125` 的省略行仍是手拼指令 |

### 0.2 實作者聲明核對表

| # | 實作者聲明 | 判定 | 核對方法與結果 |
|---|---|---|---|
| 1 | R1①：`add` 與 `archive` 新增 `--stdin-json`，`archive` 另補 `--match-file`，載荷不再進 argv | ✅ | `project.mjs:208-219`、`:240-257`、`:274-286`；沙箱邊界 8 項見 3.1 |
| 2 | R1②：把 `'` 與所有非 ASCII 字元轉成 `\uXXXX` | ✅ | 伺服器端 `viewer.mjs:31-34`、頁面內聯 `:281-282`。歸檔指令的 JSON 行實測是純 7-bit ASCII 單行。註釋寫的範圍比代碼窄，見 Q5 |
| 3 | R1③：複製指令一律輸出 Bash 單引號 heredoc 或 PowerShell 單引號 here-string | ✅ | `viewer.mjs:50-53`、`:331-332`；樣本見 3.1 |
| 4 | R1④：伺服器端預先計算每條歸檔指令與 `addHead`，移除頁面重複跳脫邏輯與 `<details open>` | ⚠️ | 歸檔指令與 `addHead` 屬實（`:94-99`、`:158-161`），`<details open>` 已移除（`:249`）。add 指令在頁面上仍有一份序列化與拼裝（`:281-282`、`:317-333`），伺服器端的 `buildAddCliCommand`（`:57-63`）已無呼叫也無測試，見 Q2 |
| 5 | R2①：`findGitBash()` 多來源探測，找不到以 `t.skip` 明示 | ✅ | `tests/memory-p0p1.test.mjs:49-74`、`:318-323`。本機 Bash 半真的在跑（兩條 shell 用例 0 跳過）；變異 Mg 讓探測一律回 null 後套件顯示 `skipped 1`。探測清單裡寫死了本機路徑，見 Q4 |
| 6 | R2②：`evalViewerInDom` 抽出內聯腳本真跑，兩種 shell 的載荷全部原樣、零執行、不改別倉 | ⚠️ | `tests:77-148`、`:318-395`，在本機 10/10。add 那一半有效；歸檔那一半的誘餌文字落在 48 字匹配片段之外，換成別的寫法測試照綠，見 Q1 |
| 7 | R2③：用 `pluginFile(import.meta.url, …)` 取入口 | ✅ | `tests:31`；`accept-plugin-update.mjs` 的 `installedStateTests()` 現在會選中 `memory-p0p1.test.mjs` |
| 8 | R2④：補回 `replaced_by` 斷言 | ✅ | `tests:299`、`:310`；變異 Mf（讓 `archiveEntry` 忽略 `replacedBy`）被殺 |
| 9 | R2⑤：新增 `healthcheck --ci` 輸出含 `[M] memory-loop 审计` 的斷言 | ✅ | `tests:449-454`；變異 Me（刪掉主流程的呼叫）被殺。代價見 Q3 |
| 10 | R5：同步 7 處與 healthcheck 頭注 | ✅ | 活文檔裡搜「八面」「eight-surface」「8 面」0 處 |
| 11 | `memory-p0p1.test.mjs` 10/10（1,806 ms） | ⚠️ | 條數與結果屬實：10 過、0 敗、0 跳過。耗時本機 11,266 ms，原因見 Q3 |
| 12 | 全套 169 條：168／1／0（2,052 ms） | ⚠️ | 本機 22:32:58：169 條，168 過／1 敗／0 跳過，11,461 ms。敗的是 `tests/subagents.test.mjs:43`（既有） |
| 13 | link：87 個全部可達（29 個文件） | ✅ | 本機 87／29 |
| 14 | doc-budget exit 0 | ✅ | `exit 0`；`handoff 1783 行 / 188827 B`、`instructions 90 行 / 8728 B / 22 条指令`、`ledger 2354 B / 6 行 / 6 活跃 / 0 死行 / 最长行 382 B` |
| 15 | `--ci`：A／C／M／H 正常，G 面 2 項既有失敗 | ⚠️ | 前四面屬實。G 面本機只有 `node --test` exit 1 一項，bash 套件 79 條全過；合計 1 硬失敗 |
| 16 | 本機 healthcheck 17 項硬失敗（16 既有 + A 面 1 項） | ⚠️ | 隨環境。本機 16 項，A 面 `memory-loop manifest 1.2.0 = marketplace 1.2.0 ≠ 激活 1.1.3` 在列 |
| 17 | 本倉 `view` 重產 36,920 B | ✅ | 實測 36,920 B，mtime 22:11:49；13 條都帶預算好的歸檔指令 |
| 18 | 版本維持 1.2.0，鏡像仍 1.1.3 | ✅ | 鏡像 `plugin.json` 是 1.1.3，鏡像根目錄 mtime 與 `known_marketplaces.json` 的 `lastUpdated` 都是 14:57，`hooks/lib/` 只有 12-28 的三個舊文件。見 P5 |
| 19 | vendor 零改、語言清單未刪未入倉、未 push | ✅ | 見 3.4 |

### 0.3 新發現表

| ID | 等級 | 摘要 |
|---|---|---|
| Q1 | 應修 | 歸檔指令的出貨路徑沒有守衛：把伺服器端的跳脫或 heredoc／here-string 框架改壞，套件照綠；行為探針顯示後果是中文條目在 PowerShell 歸檔失敗、條目前 48 字裡的 `$()` 被執行 |
| Q2 | 建議 | add 指令仍是兩份實作，外加一份死代碼（`buildAddCliCommand` 無呼叫無測試） |
| Q3 | 建議 | D3 接線守衛代價大又靠 Node 的遞迴保護：全套單測 1,330 ms 變 11,461 ms，體檢 11 秒變 21.4 秒 |
| Q4 | 建議 | 找 Git Bash 的邏輯現在有兩份，體檢那份沒修；測試裡寫死了本機路徑 |
| Q5 | 建議 | 文件與註釋漂移、複製出的歸檔指令不可讀 |
| P1–P9 | 觀察 | 見第 5 節；P1 是安裝態 CLI 在本機靜默空跑 |

### 0.4 兩軸子智能體結論的採納

| 來源 | 子智能體的發現 | 主審處置 |
|---|---|---|
| Standards | 1.2.0 之後插件目錄又改兩筆未再 bump，屬硬違規 | **不採納等級**。倉規的前提是鏡像已拍到「版本號新、文件半成品」的快照；實查鏡像仍是 1.1.3（14:57），沒有任何 1.2.0 快照。維持 ✅，提醒見 P5 |
| Standards | add 指令兩份實作，`buildAddCliCommand` 已無呼叫無測試；序列化與指令頭各兩份 | 核實，採納為 Q2 |
| Standards | 註釋說只跳脫 `'` 與彎引號，代碼跳脫全部非 ASCII | 核實（`viewer.mjs:26-30` 對 `:33`，頭注 `:6-7` 同），歸 Q5 |
| Standards | Bash 探測只修一半：測試寫死 `D:/Env/Git`，healthcheck 的 `findBash` 仍只探 C 盤 | 核實，採納為 Q4 |
| Standards | `--match-file` 沒有生產者；`add --stdin-json` 未寫進 README 與入口頭注 | 核實，歸 Q5 與 P8 |
| Standards | D3 守衛在單測裡 spawn 整個體檢，靠 Node 的遞迴保護才不自嵌套 | 核實並量出代價，採納為 Q3 |
| Spec | PowerShell 用例的 add 載荷缺反引號與 `--cwd` 誘餌；歸檔只斷言 exit 0 與別倉未改 | 核實；主審的探針補齊了這些載荷（全部通過），測試缺口歸 Q1 |
| Spec | add 仍是兩份 | 與 Standards 一致，歸 Q2 |
| Spec | `--ci` 斷言按靜態讀是無限遞迴 | 實跑：Node 的測試執行器偵測到嵌套後印警告並跳過（0.058 秒退出），不會無限遞迴；代價歸 Q3 |
| Spec | 多做：匹配片段 32 → 48 字、撤回 `<details open>`、改用 `DEFAULT_CLI_PATH` | 核實，歸 P6 與 0.1 的 R6 |

## 1. 阻擋

無。

## 2. 應修

**Q1 歸檔指令的出貨路徑沒有守衛。**

- **現狀**：歸檔指令由伺服器端 `buildStdinJsonCommand`（`viewer.mjs:44-54`）配 `serializePayloadJson`（`:31-34`）預先算好，頁面按鈕只取現成字串（`:378-387`）。測試確實把這條指令交給兩種 shell 真跑（`tests/memory-p0p1.test.mjs:346-351`、`:387-392`），但誘餌落在匹配片段之外。
- **為什麼測不到**：匹配片段取條目首行的前 48 字（`viewer.mjs:93`）。測試的誘餌行是 `"x --cwd <臨時目錄> y it’s \`touch PWN_A1\` $(touch PWN_A2)…`（`tests:325`、`:362`），前 48 字只有 `--cwd` 和臨時目錄路徑；指令替換與反引號都在第 48 字之後，根本沒進指令。斷言只看 exit 0、兩個標記檔不存在、別倉未改，沒看本倉是不是歸對。
- **變異檢驗**（沙箱副本，只動伺服器端那一處）：

| 變異 | 套件 | 行為探針 |
|---|---|---|
| Ma：`serializePayloadJson` 不再做 `\u` 跳脫 | 10/10 照綠 | PowerShell 歸檔中文首行條目失敗：exit 1，`未匹配到含「**GitHub ?????API ?**?2026-11-30…`（PS 5.1 管線把非 ASCII 轉成 `?`）；Bash 不受影響 |
| Mc-s：PowerShell 改成雙引號 here-string | 10/10 照綠 | 條目前 48 字含 `$(New-Item PWN_X)` 時，**工作目錄出現 `PWN_X`** |
| Md-s：Bash heredoc 改成不帶引號的界定符 | 10/10 照綠 | 條目前 48 字含 `$(touch PWN_X2)` 時，**工作目錄出現 `PWN_X2`** |

- **對照**：同一組變異動在頁面內聯那份（add 指令）上都被殺——`safeJsonLine` 不跳脫（PowerShell 用例紅）、here-string 改雙引號（PowerShell 用例紅）、heredoc 不帶引號（Bash 用例紅）。出貨的兩條路徑裡只有歸檔這條沒人守。
- **產品代碼本身是對的**：3.1 的 8 次歸檔真跑裡，`$(touch …)` 與反引號就在前 48 字內，兩種 shell 都是零執行。這一條是測試缺口。
- **為什麼算應修**：修復票 R2 寫的是「D1 測試守出貨路徑」，而歸檔指令帶的恰恰是來自記憶檔、不可信的那段文字；上一輪的阻擋就是它引起的。
- **方向**：誘餌行把 `` `…` `` 與 `$(…)` 放進前 48 字（例如以 `- $(New-Item PWN) 觸發 \`New-Item PWN2\`` 開頭），路徑類誘餌另起一行；斷言加兩條——工作目錄與倉根都沒有標記檔、本倉活躍檔等於原檔去掉該條且歸檔完整；再加一條中文首行條目的 PowerShell 歸檔。這樣 Ma、Mc-s、Md-s 都會紅。

## 3. 逐項檢查

### 3.1 R1 —— 載荷走標準輸入，兩種 shell 真跑

- **指令形態**（頁面腳本與預算字串的原文）：
  - Bash 歸檔：`node '<project.mjs>' archive --cwd '<倉根>' --stdin-json <<'MEMLOOP_EOF'`，換行是一行 JSON，再一行 `MEMLOOP_EOF`。
  - PowerShell 歸檔：`@'`，換行是一行 JSON，換行 `'@ | node '<project.mjs>' archive --cwd '<倉根>' --stdin-json`。
  - add 的指令頭由伺服器端算好（`addHead`，`viewer.mjs:158-161`），頁面只負責拼 JSON 行與框架。
  - JSON 裡的非 ASCII 與 `'` 全部是 `\uXXXX`，三個樣本的中間行都是純 7-bit ASCII 單行。
- **add 真跑**（沙箱 A 倉生成了檢視器；指令的 cwd 設在兩個倉之外的空目錄；每案開跑前清掉收件箱與標記檔）：

| 載荷類別 | 例 | Bash（餵 stdin） | PowerShell 5.1 |
|---|---|---|---|
| 彎引號 | `‘弯引号对’ it’s ‛low‛ “双弯”` | 原樣、零執行 | 原樣、零執行 |
| 反引號、`$()`、`${HOME}`、`$HOME`、`$IFS`，另帶 evidence／supersedes／confidence | `… $(touch PWN_B02b) …` | 原樣，三個欄位都對 | 原樣，三個欄位都對 |
| 直單引號（含 `'\''`）、直雙引號、引號串 | `it's '\'' rest '"'"'` | 原樣 | 原樣 |
| `--cwd` 誘餌當正文 | `"x --cwd <B 倉> y 诱饵` | 原樣，B 倉未動 | 原樣，B 倉未動 |
| 以 `/` 開頭 | `/api/v2 的超时` | 原樣 | 原樣 |
| 連寫反斜杠 | `a\\b` | 原樣 | 原樣 |
| 尾反斜杠、`\"` | `C:\dir\ 以反斜杠结尾\`、`\"quoted\"` | 原樣 | 原樣 |
| 換行、製表符、空行 | 四行正文 | 原樣（逐行去首尾空白後相等） | 原樣 |
| 界定符文字 | `MEMLOOP_EOF 与 '@` | 原樣 | 原樣 |
| 中文全角引號、emoji、組合字符 | `「引号」‘’“” 😀 é` | 原樣 | 原樣 |
| PowerShell 語法與跳出嘗試 | `$(New-Item PWN_P12) $env:USERNAME`、`x’; New-Item PWN_P13; ‘y` | 原樣 | 原樣，零執行 |
| 近上限長度（582 字元）、HTML 載荷、前導旗標 | `</script><img …>`、`--stdin-json --cwd Z:\nowhere` | 原樣 | 原樣 |

  小計：16 案 × 2 種 shell 共 32 次，全部 exit 0、寫入等於原文、沒有標記檔、B 倉完好。
- **歸檔按鈕真跑**：4 個條目 × 2 種 shell 共 8 次。條目分別是 `"x --cwd <B 倉> y it’s \`touch PWN_A01\` $(touch PWN_A02)…`（帶一行延續）、前 48 字含反引號與 `$()` 的三行條目、含 `/api/v2` 與 `a\\b` 的單行條目、帶彎引號的置頂條目。每一次都是 exit 0、活躍檔等於原檔去掉該條、歸檔含標籤行與全部延續行、沒有標記檔、B 倉完好。
- **貼上等價的根據**：使用者把指令貼進終端，等價於餵給 shell 的 stdin。同一條 `a\\b` 指令改由原生 node 經 `bash -c` 交出，寫進去的是 `a\b`——那是 Git Bash 讀原生父程序參數時折半反斜杠，與指令無關（見 P2）。
- **CLI 邊界**：壞 JSON、空標準輸入、非物件 JSON、`type` 不合法都 exit 1 並帶 `error`；JSON 裡的 `from` 給 `../escape.md` 或絕對路徑都被擋；`--match-file` 指向不存在的文件報錯；同時給 `--fact` 與 `--stdin-json` 時以標準輸入為準。
- **判定**：R1 已修。修復票點名的七類載荷（彎引號、反引號、`$()`、單雙引號、`--cwd` 誘餌、`/api`、`a\\b`）都在表裡。

### 3.2 R2 —— 測試真跑、出貨路徑、`pluginFile`、`replaced_by`、`--ci`

| 項目 | 結果 | 證據 |
|---|---|---|
| Bash 半不再空轉 | ✅ | 本機 `findGitBash()` 經 `EXEPATH`、`SHELL`、`git --exec-path` 找到 Git Bash；兩條 shell 用例都執行（Git Bash 344 ms、PowerShell 1,112 ms），套件 `skipped 0` |
| 找不到時留痕 | ✅ | 變異 Mg：探測一律回 null → `pass 9 / skipped 1`，跳過的正是 Bash 用例 |
| 測出貨路徑——add | ✅ | `evalViewerInDom` 跑的是生成的 HTML 裡的內聯腳本；Mb、Mc-c′、Md-c、Mh、Mi 五個變異都被殺 |
| 測出貨路徑——歸檔 | ❌ | Ma、Mc-s、Md-s 存活，見 Q1 |
| `pluginFile` 取入口 | ✅ | `tests:31`；`installedStateTests()` 的清單含 `memory-p0p1.test.mjs` |
| `replaced_by` 斷言 | ✅ | 變異 Mf 被殺 |
| `--ci` 輸出含 M 面 | ✅ | 變異 Me 被殺（沙箱裡把主流程的 `checkMemoryAudit()` 刪掉，D3 用例紅） |

- **變異檢驗合計**：第一輪 9 個變異裡 7 個紅、1 個顯式跳過、1 個存活（Ma）。但 Mc 的紅來自寫壞的變異（語法錯誤），Mc、Md 又同時動了兩處副本，說明不了是哪一半被殺。第二輪把兩處副本分開動：頁面內聯那半的 Mc-c′、Md-c 被殺；伺服器端的 Ma、Mc-s、Md-s 存活，確認沒人守的是歸檔這一半。
- **D3 守衛的代價**（Q3 的證據）：`tests:449-454` 起子行程跑整個 `healthcheck --ci`。本機實測這條用例 9,602 ms——它連 project-guardrails 的 79 條 bash 套件也跑了一遍。全套單測從上一筆的 1,330 ms 變成 11,461 ms；體檢從上一輪量到的 11 秒變成本輪的 21.4 秒（本機面）。嵌套的 G 面會再起一次 `node --test`，是 Node 自己的保護擋住的：`node:test run() is being called recursively within a test file. skipping running files.`，0.058 秒退出。實作者環境裡 `bash` 不在 PATH，bash 套件立刻失敗，所以那邊量到的是 1,806 ms。
- **判定**：R2 部分修。四項落地，歸檔那一半的守衛補上即可結案。

### 3.3 R5 —— 九面說明

`README.md:32`、`:193`，`README.en.md:32`、`:193`，`CONTRIBUTING.md:27`，`.zcode/skills/plugin-update-acceptance/SKILL.md:18`、`:46`，`scripts/healthcheck.mjs:12` 都已是九面並列出「记忆审计」。在根 README 中英文、`CONTRIBUTING.md`、`AGENTS.md`、`healthcheck.mjs`、上述技能與插件 README 裡搜「八面」「eight-surface」「8 面」，0 處。判定：已修。

### 3.4 版本、推送狀態、密鑰、vendor

- **版本**：`plugins/memory-loop/.zcode-plugin/plugin.json`、根 `marketplace.json`、`README.md` 與 `README.en.md` 的插件表都是 1.2.0。鏡像仍是 1.1.3（見 0.2 第 18 行）。
- **推送狀態**：遠端 `main` 是 `0b310fc`；本地領先 4、落後 0。
- **密鑰**：`0b310fc..HEAD` 的新增行裡，各家 token 前綴與 Bearer 的完整形態 0 命中。關鍵詞掃描有 1 行命中，出自上一份複審報告自己的那句掃描說明（列的是樣式名），不是憑證。
- **vendor 與兄弟插件**：`1537c71` 沒有動 `skills/`、`docs/upstream/`、另外三個插件與 `subagents/`。
- **重複內容**：`295bdc3..1537c71` 改動的文件按 blob 雜湊分組，沒有重複。
- **語言清單**：倉裡沒有追蹤；安裝態 `~/.agents/skills/jtstudio-code-review/references/` 下 9 份都在。
- **忽略規則**：`git check-ignore -v --no-index docs/review/ZCODE_REREVIEW_261230_r1r2.md` 無輸出。

## 4. 回歸檢查

### 4.1 範圍與行為變更

- **範圍**：`1537c71` 動了 13 個文件。代碼是 `project.mjs`、`viewer.mjs`、測試與 `healthcheck.mjs` 的一行頭注；文檔是根 README 中英文、`CONTRIBUTING.md`、插件 README、`plugin-update-acceptance` 技能；其餘是留檔。
- **未動區域**：`memory-ops.mjs`、`store.mjs`、`recall-memory.mjs` 與鉤子配置都沒改，所以門檻預警、原子寫入、排序、D2 的解析器現狀不變；它們由同一份測試裡其餘 8 條用例守著（本輪都過），本輪沒有重跑前輪的那組探針。
- **行為變更**（相對 `295bdc3`）：
  - 複製指令：載荷從 argv 改走標準輸入 JSON；非 ASCII 與 `'` 一律 `\uXXXX`；PowerShell 選項的標籤註明 here-string。
  - 歸檔匹配片段從首行前 32 字放寬到前 48 字（`viewer.mjs:93`）；仍是首個子串命中。
  - `add` 新增 `--stdin-json`，`archive` 新增 `--stdin-json` 與 `--match-file`；舊的 `--fact`／`--match`／`--reason` 入口保留。
  - 檢視器：指令面板不再預設展開；每張記憶卡片多帶兩段預算好的歸檔指令，本倉檔案從 24,648 B 變成 36,920 B。
  - 測試：9 條變 10 條（全套 168 → 169）；D3 用例從直調函數改成實跑 `healthcheck --ci`。

### 4.2 重跑

| 項目 | 指令 | 時間 | 結果 |
|---|---|---|---|
| 全套測試 | `node --test tests/*.test.mjs` | 22:32:58 | 169 條：168 過／1 敗／0 跳過，11,461 ms；敗的是 `tests/subagents.test.mjs:43` |
| 單文件 | `node --test tests/memory-p0p1.test.mjs` | 22:30 前後 | 10 條全過、0 跳過，11,266 ms |
| 文檔鏈接 | `node scripts/check-md-links.mjs .` | 22:33；22:42 寫完本報告後重跑 | 87 個全部可達（29 個文件）；重跑 87 個全部可達（30 個文件，多出的是本報告） |
| 體量閘 | `python -B ~/.agents/skills/doc-protocol/assets/check-doc-budget.py --root .` | 22:33 | exit 0；數字見 0.2 第 14 行 |
| healthcheck 本機 | `node scripts/healthcheck.mjs` | 22:33:10 | FAIL（16 硬失敗），21.4 秒；M 面有輸出；G 面 bash 套件 79 條全過 |
| healthcheck `--ci` | `node scripts/healthcheck.mjs --ci` | 22:33:32 | FAIL（1 硬失敗），20.9 秒；A 跳過激活口徑、C `0 ERROR / 1 WARN`、M 有、H 87 |

### 4.3 本倉產物（只讀）

`.agents/memory/.viewer.html`：36,920 B，mtime 22:11:49；payload 的 `cliPath` 與 `root` 是本倉絕對路徑；13 條都帶 `archiveCmd.bash` 與 `archiveCmd.pwsh`，兩者合計 10,516 字元；沒有 `$ML`、0 個 CDN 引用、沒有 `<details open>`。

## 5. 建議與觀察

### 建議

**Q2 add 指令仍是兩份實作，外加一份死代碼。**
- `buildAddCliCommand`（`viewer.mjs:57-63`）沒有呼叫方，測試也不再导入它。
- 頁面內聯的 `safeJsonLine`（`:281-282`）與伺服器端的 `serializePayloadJson`（`:31-34`）是同一段正則；`addHead`（`:158-161`）與 `buildStdinJsonCommand` 的頭部是同一種拼法。
- 修復票寫的是「頁面內聯或伺服器端算好指令只留一份」。歸檔做到了；add 的 JSON 行與框架仍在頁面上另寫一遍。方向：刪掉沒人用的 builder；或者讓 `addHead` 連框架一起帶上，頁面只填 JSON。

**Q3 D3 接線守衛代價大，而且靠 Node 的遞迴保護。**
- 證據見 3.2。方向：給 healthcheck 一個只跑指定面的開關（例如 `--only M`），或讓守衛用例用環境變量跳過 G、H 兩面；斷言的對象是「主流程會呼叫 M 面」，不需要連 bash 套件一起跑。

**Q4 找 Git Bash 的邏輯有兩份，體檢那份沒修。**
- 測試裡的 `findGitBash()`（`tests/memory-p0p1.test.mjs:49-74`）已多來源探測；`scripts/healthcheck.mjs:412-417` 的 `findBash()` 仍只探 `C:/Program Files/Git`，找不到就退回 PATH。實作者在 PowerShell 環境裡量到的「G 面 bash exit 127」就是它。
- 測試的候選清單裡寫死了 `D:/Env/Git/bin/bash.exe`（`tests:72`），是本機路徑；前三個來源在這台機器上本來就找得到。方向：探測函數放進 `tests/support/` 兩邊共用，本機路徑改成環境變量或刪掉。

**Q5 文件、註釋與可讀性。**
- 註釋與代碼不符：`viewer.mjs:26-30` 與頭注 `:6-7` 說只跳脫 `'` 與彎引號，`:33` 的正則跳脫全部非 ASCII（這正是為了 PS 5.1 管線編碼，值得寫明）。
- `add --stdin-json` 沒寫進插件 README（只有 `:87` 的 archive 那行帶 `--stdin-json`），也沒寫進 `project.mjs:112-128` 的入口頭注。
- 複製出的歸檔指令裡，匹配片段與原因都是 `\uXXXX`，人看不出它歸的是哪一條；原因是佔位文字，要改就得手改 JSON。功能正確，可用性比上一版差，值得在檢視器上寫一句說明。

### 觀察

- **P1 安裝態的 CLI 在本機靜默空跑（既有，非這幾筆引入）。** `~/.zcode` 現在是指向 `D:\IDE\zcode-cache\.zcode` 的 junction。`project.mjs:300` 用 `resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))` 判斷「本文件被直接執行」；經註冊表路徑（`C:\Users\…\.zcode\cli\plugins\cache\…`）調用時，Node 把主模塊解析成真實路徑，兩個字符串不相等，腳本什麼都不做就 exit 0。實測安裝態 1.1.3：註冊表路徑 `status` 無輸出、exit 0；真實路徑輸出 JSON。`1537c71` 的同一行沒改，`plugins/skill-forge/scripts/skill-budget.mjs:436` 是同一種寫法。影響：經註冊表路徑調用 CLI 的每個子命令都不落盤（`/memory-add` 走的就是這條），檢視器也生成不了——R1 修得對，但在本機裝了用不上。推斷（未在 1.2.0 安裝態上實跑）：更新後驗收腳本的 C 面重跑這份測試時，兩條 shell 用例也會因為同一原因紅。方向：判定兩側先取 `realpath`。
- **P2 對上一份報告的更正。** `ZCODE_REREVIEW_261230_memory_fix.md` 的 R4 與 O2 把連寫反斜杠的折半算成「Git Bash 調原生程序時的轉換」，位置錯了。實測：bash 內部造出的兩個反斜杠交給原生程序原樣到達；折半發生在原生程序把命令行交給 bash.exe 時，bash 讀自己的 argv 就把 `\\` 折成 `\`。上一輪的探針用 `bash -c` 交指令，所以把啟動方式造成的假象記成了缺陷；本倉 `MEMORY.md` 裡「Bash 工具会吃掉一层反斜杠」那句是對的。以 `/` 開頭的參數被轉成 Windows 路徑那一條屬實。該報告已入 commit，所以沒有改它。
- **P3 數字隨環境。** 單文件 11,266 ms 對實作者 1,806 ms、全套 11,461 ms 對 2,052 ms，差在 D3 用例有沒有跑到 bash 套件；healthcheck 本機 16 對 17，與前兩輪同源。
- **P4 未驗證。** PowerShell 7、真實終端的貼上（以 `-EncodedCommand` 等價模擬）、瀏覽器裡的剪貼簿、遠端 CI；倉根或插件路徑裡含非 ASCII 字符時兩種 shell 的表現。
- **P5 版本號。** 鏡像現在是 1.1.3，沒有任何帶 1.2.0 的快照，這一筆不需要再 bump。鏡像一旦拍到 1.2.0，`plugins/memory-loop/` 下再動文件就要再 bump。
- **P6 多做但無害。** 匹配片段 32 → 48 字；`--match-file` 與標準輸入入口都做了（修復票寫的是「檔案或標準輸入」）；`<details open>` 撤回。
- **P7 審查者本輪自我更正。** 第一版頁面內聯的 PowerShell 變異寫錯，產生的是語法錯誤而不是注入，重寫後才拿到有效結論；第一版行為探針重複 import 同一個模組，拿到的是未變異的代碼，改用帶查詢串的 URL 重跑；標記檔起初只掃沙箱倉，漏了 shell 的工作目錄，補掃後才看到 `PWN_X` 與 `PWN_X2`。結論以第二次為準。
- **P8 `--match-file` 接受任意路徑**（`project.mjs:252-255`），文件內容會出現在「未匹配到含「…」」的錯誤裡。只有操作者本人能傳，且檢視器不產生這個旗標。
- **P9 工作區裡有兩樣不屬於評審對象的東西。** 一是 `.zcode/skills/regression-proof/SKILL.md` 的未提交改動（用戶授權的沉澱，+29／−3）；二是 `.agents/memory/inbox/` 下 4 條記憶候選（已被 `.gitignore:44` 忽略，待蒸餾）。

## 6. 結論與 push 裁決

- **裁決：可送審，可 push。`6ea28f6`、`49a3b65`、`295bdc3`、`1537c71` 沒有阻擋項。** 上一輪的阻擋 R1 已修並在兩種 shell 上做實；唯一的應修 Q1 是歸檔指令的測試缺口，產品代碼本身經 8 次真跑是對的。
- **這一輪已經做實、不必再審的部分**：R1（52/52：4 項基本事實、32 次 add、8 次歸檔、8 項 CLI 邊界）；R2 落地的四項（多來源探測與顯式跳過、add 出貨路徑、`replaced_by`、`--ci` 含 M 面，各有變異被殺或可見跳過為證；`pluginFile` 取入口屬實）；R5；169 條裡 168／1／0、87／29、doc-budget 與實作者數字相符；版本四處、鏡像仍 1.1.3、vendor 零改、語言清單未入倉、無密鑰、未 push。
- **建議順序**：
  1. 先修 P1（判定兩側取 `realpath`，`skill-forge` 那份一併看）。不修的話，push 並在 GUI 更新之後，這個插件的命令行在本機仍然什麼都不做。
  2. 同一筆收 Q1：誘餌放進前 48 字，補三條斷言。Q2 到 Q5 可以一起，也可以另開票。
  3. 動了 `plugins/memory-loop/` 之後記得：鏡像若已拍到 1.2.0，就要再 bump 一次。
  4. push 後在 GUI 更新插件，按 `plugin-update-acceptance` 走一遍；C 面重跑這份測試時，兩條 shell 用例的紅綠要以 P1 修沒修來判讀。
- **未驗證清單**：見 P4。
