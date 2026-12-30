# zcode-plugin「P1＋Q1 修復」快速複審（2026-12-30）

- **Project**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`）
- **審查對象**：`c1d7f5e` fix(plugins): use realpath for junction-safe CLI entry (P1), bump skill-forge 1.2.3, and harden archive test (Q1)（11 檔，+451／−68；代碼只有 `project.mjs`、`skill-budget.mjs`、四處版本號與測試文件）；連同前四筆待推送的提交一起給 push 裁決
- **對照文件**：派工 `tasks/zcode/261230_2300_quick_rereview_p1q1.md`；修復票 `tasks/antigravity/261230_2253_memory_fix_p1q1.md` 與實作者報告 `tasks/antigravity/261230_2253_memory_fix_p1q1_report.md`；真源 `docs/review/ZCODE_REREVIEW_261230_r1r2.md` 的 P1 與 Q1
- **審查方式**：讀修復票、實作者報告、`c1d7f5e` 的 diff 與改後的測試文件全文；並行派 `standards-reviewer` 與 `spec-reviewer` 兩軸。寫入類驗證全部在 `%TEMP%` 沙箱（假 git 倉與指向倉庫目錄的 junction，結束後已刪）：新代碼經 junction 調用 `status`、`add`、`skill-budget`；舊代碼（安裝態 1.1.3 與 1.2.2）經註冊表路徑與真實路徑對照；路徑大小寫、相對路徑、只 import 不執行；`rmSync` 對含 junction 的目錄遞迴刪除；對沙箱副本做變異抽查；重跑 tests、link、doc-budget、healthcheck（`--ci`、本機）。本倉 `.agents/memory/` 只讀。
- **操作紅線**：未修改程式碼、未 commit、未 push；只寫本報告。本地領先 5，遠端 `main` 仍是 `0b310fc`。倉裡沒有 `.codegraph/` 索引，只審模式下不建。
- **結論**：**可送審，可 push**。阻擋 0、應修 0、建議 4、觀察 12。P1 與 Q1 都已修並做實：入口判定兩側取 `realpath`，經 junction 調用三個入口都有輸出且只寫沙箱；歸檔誘餌進了匹配片段，上一輪存活的 3 個變異現在都被殺。代碼修好了，但安裝態要等 GUI 更新才生效（U1）。
- **本報告狀態**：未追蹤，待留存 commit

---

## 0. 總覽

### 0.1 前次發現逐項結論

| ID | 前次等級 | 本輪判定 | 證據 |
|---|---|---|---|
| P1 | 觀察 | **代碼層已修；安裝態待更新** | `plugins/memory-loop/hooks/lib/project.mjs:299-308`、`plugins/skill-forge/scripts/skill-budget.mjs:436-444` 兩側先 `realpathSync` 再比對。沙箱 11/11，見 3.1。安裝態仍是舊代碼，見 U1 |
| Q1 | 應修 | **已修** | 誘餌在出貨匹配片段內（`tests/memory-p0p1.test.mjs:326`、`:387`）；變異抽查 Ma、Mc-s、Md-s 全部轉紅，見 3.2 |
| Q2–Q5 | 建議 | 未處理 | 修復票未列；現狀不變，仍是建議 |

### 0.2 實作者聲明核對表

| # | 實作者聲明 | 判定 | 核對方法與結果 |
|---|---|---|---|
| 1 | P1①：兩處入口判定改 `isDirectEntry`，兩側 `realpathSync`，失敗回退 `resolve` | ✅ | 兩份逐字相同；`project.mjs:299-308`、`skill-budget.mjs:436-444` |
| 2 | P1②：新增實機 junction 用例，`status` 有 JSON、`add` 寫入沙箱收件箱、`skill-budget --json` 有輸出 | ✅ | `tests/memory-p0p1.test.mjs:446-480`，本機真跑通過；主審獨立探針 A1–A5 同向 |
| 3 | Q1①：`$()` 與反引號移進條目首行前 48 字 | ✅ | 出貨片段實測：Bash 條目整行 45 字、片段 45 字，兩個誘餌都在裡面；PowerShell 條目片段 48 字，兩個誘餌都在裡面 |
| 4 | Q1②：`--cwd` 誘餌條目與保留條目獨立放置 | ✅ | `tests:327-328`、`:389-390` |
| 5 | Q1③：PowerShell 用例加中文首行條目歸檔 | ✅ | `tests:388`，歸檔 `:420-424`，斷言 `:436` |
| 6 | Q1④：斷言「工作目錄與倉根無 `PWN_*`」「本倉活躍檔**精確**移除目標條目」「歸檔檔含**完整**多行內容」「別倉完好」 | ⚠️ | 標記檔（`tests:361-364`、`:425-428`）與別倉（`:373`、`:438`）屬實。「精確移除」與「完整」在代碼裡是關鍵字包含，不是等值比對，見 T2 |
| 7 | 版本：memory-loop 維持 1.2.0；skill-forge 升 1.2.3 四處同步 | ✅ | 四處都是 1.2.3（`plugins/skill-forge/.zcode-plugin/plugin.json:3`、`marketplace.json:10`、`README.md:51`、`README.en.md:51`）；鏡像判斷屬實，見 U2 |
| 8 | 沉澱未納入本 commit；未 push | ✅ | 提交的 11 個文件裡沒有 `regression-proof` 與 `memory/inbox`；技能改動仍是未提交的 +29／−3；遠端 `main` 是 `0b310fc` |
| 9 | 單文件 11/11（0 失敗／0 跳過，6,226 ms） | ⚠️ | 條數與結果屬實。耗時本機 11,990.81 ms，見 U4 |
| 10 | 全套 170 條：169／1／0（2,901 ms） | ⚠️ | 本機 170 條：169 過／1 敗／0 跳過，12,209.11 ms；敗的是 `tests/subagents.test.mjs` 的 CRLF 用例 |
| 11 | link 87 個全部可達（30 個文件） | ✅ | 本機 87／30 |
| 12 | doc-budget exit 0 | ✅ | `exit 0`；`handoff 1783 行 / 188827 B`、`instructions 90 行 / 8728 B / 22 条指令`、`ledger 2354 B`、`segments 32`，violations 與 warnings 都空 |
| 13 | `--ci`：A 面 4/4、C `0 ERROR / 1 WARN`、M 面正常 WARN、H 87、G 面 2 項既有失敗 | ⚠️ | 前四面屬實。G 面本機只有 `node --test` exit 1 一項，bash 套件 79 條全過；合計 1 硬失敗 |
| 14 | 本機 healthcheck 18 項（16 既有 + 2 項 A 面） | ⚠️ | 隨環境。本機 17 項：A 2、B 4、F 10、G 1 |
| 15 | vendor 零改；語言清單 9 份在安裝態、未入倉 | ✅ | `c1d7f5e` 沒動 `skills/`、`docs/upstream/`、另兩個插件與 `subagents/`；倉內追蹤 0 份，安裝態 9 份 |

### 0.3 新發現表

| ID | 等級 | 摘要 |
|---|---|---|
| T1 | 建議 | junction 用例把連結直指倉庫真源目錄，清理只靠 `rmSync` 的語義 |
| T2 | 建議 | Q1 的「歸對條」「歸檔完整」只做關鍵字包含，誤刪標題行仍會綠 |
| T3 | 建議 | `isDirectEntry` 兩份逐字相同但沒導出，沒有 parity 測試 |
| T4 | 建議 | 註釋與小處：測試頭注漏 P1／Q1、一處守衛沒註釋、`ln -s` 不查退出碼 |
| U1–U12 | 觀察 | 見第 5 節；U1 是安裝態仍是舊代碼 |

### 0.4 兩軸子智能體結論的採納

| 來源 | 子智能體的發現 | 主審處置 |
|---|---|---|
| Standards | memory-loop 1.2.0 之後又改 `project.mjs` 未 bump，需核實有沒有 1.2.0 快照 | 核實：鏡像與安裝緩存都只有 1.1.3，沒有 1.2.0 快照，**合規**，見 U2 |
| Standards | `isDirectEntry` 兩份逐字相同；跨插件自包含合規，但「導出成可測 helper」那半句沒做 | 核實，採納為 T3 |
| Standards | junction 用例清理安全，但連結直指真源，建議先 `unlinkSync` 再遞迴；`ln -s` 不查退出碼 | 核實並實測 `rmSync` 語義（D1–D2），採納為 T1 與 T4 |
| Standards | 測試頭注漏 P1／Q1；`skill-budget.mjs:444` 守衛無註釋；兩條 shell 用例的代碼塊平行重複；「P1」一詞兩義 | 核實，歸 T4 與 U10、U11 |
| Spec | 「本倉活躍檔等於原檔去掉該條」只斷言關鍵字，報告裡的「精確移除」「完整」在代碼裡沒有對應 | 核實，採納為 T2 |
| Spec | PowerShell add 載荷補了反引號與 `--cwd` 誘餌，票面沒寫 | 核實，無害且關掉上一輪的缺口，歸 U7 |
| Spec | P1 兩處、三項驗證、誘餌位置、bump 四處都與規格一致 | 與主審實測一致 |

## 1. 阻擋

無。

## 2. 應修

無。

## 3. 逐項檢查

### 3.1 P1 —— 入口判定兩側取 realpath

- **改動**：`isDirectEntry(argv1, metaUrl)`：`argv1` 為空回 false；兩側各過一次 `realpathSync`，拋錯回退 `resolve`；相等才算直接執行。全倉帶這種守衛的安裝態入口只有這兩處（`scripts/healthcheck.mjs:480` 與 `scripts/accept-plugin-update.mjs:498` 是倉內開發腳本，用戶級鉤子沒有這種寫法）。
- **沙箱探針**（新代碼取自倉庫源；junction 建在 `%TEMP%`，指向 `plugins/memory-loop/hooks/lib` 與 `plugins/skill-forge/scripts`；`--cwd` 一律指沙箱倉）：

| 編號 | 情境 | 結果 |
|---|---|---|
| A1 | 經 junction 調 `project.mjs status` | exit 0，JSON 378 B，`memory.exists = true` |
| A2 | 經「junction 指向 junction」兩層鏈調 `status` | exit 0，JSON 378 B |
| A3 | 經 junction 調 `add` | `added: true`；沙箱收件箱 1 個文件，內含寫入的事實 |
| A4 | 經 junction 調 `skill-budget.mjs --json --root <沙箱> --home <沙箱>` | exit 0，JSON 21,244 B，`total = 10061` |
| A5 | 本倉真實收件箱前後 | 4 條對 4 條，未動 |
| C | 路徑寫法：junction、原路徑、目錄全大寫、小寫盤符加正斜杠、相對路徑、`./` 開頭 | 6 種都有 JSON 輸出；`skill-budget` 原路徑與目錄全大寫也都有 |
| C2 | 只 import 不執行（`--input-type=module -e` 動態 import） | 兩個文件都只印探針自己的標記，沒有 CLI 輸出 |
| D1–D2 | 對「含 junction 的父目錄」做 `rmSync(recursive)` | 父目錄刪掉，目標裡的文件完好（lstat 把 junction 判成符號鏈接，不走進去） |

  小計 25/25（含 3.2 的 E 組 3 項）。
- **舊代碼對照**（安裝態，屬實陳述不是缺陷）：memory-loop 1.1.3 與 skill-forge 1.2.2 經註冊表路徑（`C:\Users\Ben\.zcode\…`，realpath 落到 `D:\IDE\zcode-cache\.zcode\…`）調用：exit 0、輸出 0 B；同一個文件經真實路徑調用有輸出。修復還沒裝進去，見 U1。
- **清理安全性**：D2 證明正常收尾不會波及目標；本機跑完單文件與全套之後，`%TEMP%` 下 `memloop-*` 目錄 0 個、`PWN_*` 標記 0 個，`git status` 沒有任何刪除。殘留風險只在「用例中途被殺」這一種情況，見 T1。
- **判定**：P1 已修。

### 3.2 Q1 —— 歸檔誘餌與斷言

- **誘餌位置**（對測試文件自己的種子條目生成檢視器，取 `archiveCmd` 的 JSON 行解回來看）：

| 用例 | 條目 | 去掉 `- ` 後的首行長度 | 匹配片段長度 | 片段裡的誘餌 | JSON 行是否純 7-bit |
|---|---|---|---|---|---|
| Git Bash | 含 `$()` 與反引號的多行條目 | 45 | 45 | `$(touch PWN_A1)`、`` `touch PWN_A2` `` | 是 |
| Git Bash | `--cwd` 誘餌條目 | 87 | 48 | 無（路徑類誘餌本來就不靠片段守） | 是 |
| PowerShell | 含 `$()` 與反引號的條目 | 53 | 48 | `$(New-Item PWN_PA1)`、`` `New-Item PWN_PA2` `` | 是 |
| PowerShell | 中文首行條目 | 55 | 48 | 片段含非 ASCII | 是 |

- **變異抽查**（沙箱副本，只跑兩條 shell 用例）：

| 變異 | 結果 | 紅的用例 |
|---|---|---|
| 對照：原樣 | 2 過 0 敗，2.3 秒 | — |
| Ma：伺服器端 `serializePayloadJson` 不做 `\u` 跳脫 | **被殺**，1.7 秒 | PowerShell 5.1 |
| Mc-s：伺服器端 PowerShell 改雙引號 here-string | **被殺**，1.7 秒 | PowerShell 5.1 |
| Md-s：伺服器端 Bash heredoc 不帶引號 | **被殺**，2.2 秒 | Git Bash |
| Mk（對照）：頁面內聯 `safeJsonLine` 不做 `\u` 跳脫 | 被殺，1.5 秒 | PowerShell 5.1 |

  上一輪存活的 Ma、Mc-s、Md-s 現在都轉紅。第一次跑時對照組也紅了（沙箱少拷了測試文件頂部 import 的 `scripts/`），補齊後重跑才是有效結果。
- **斷言覆蓋**：標記檔在倉根與工作目錄都不存在（`tests:361-364`、`:425-428`）；目標條目的關鍵字從活躍檔消失、保留條目還在（`:365-367`、`:429-431`）；歸檔含關鍵字（`:368-372`、`:432-437`）；別倉逐字相等（`:373`、`:438`）。
- **判定**：Q1 已修。等值比對的缺口另記 T2。

### 3.3 版本號

- **skill-forge 1.2.3 四處同步**：屬實（0.2 第 7 行）。倉內剩下的 `1.2.2` 只在時點記錄裡，見 U3。
- **bump 是否必要**：必要。鏡像 `plugins/skill-forge/.zcode-plugin/plugin.json` 是 1.2.2，鏡像裡的 `skill-budget.mjs`（21,783 B，12-28）不含 `isDirectEntry`。不 bump 的話這次修復到不了安裝態。
- **memory-loop 不 bump 是否合規**：合規。鏡像與安裝緩存都只有 1.1.3。
- **有沒有半成品快照**：沒有。鏡像根目錄與 `known_marketplaces.json` 的 `lastUpdated` 都停在 14:57:21，早於這一筆。

### 3.4 推送狀態、密鑰、vendor、沉澱

- **推送狀態**：遠端 `main` 是 `0b310fc`；本地領先 5、落後 0。
- **密鑰**：`1537c71..HEAD` 的新增行裡，各家 token 前綴與 Bearer 的完整形態 0 命中。關鍵詞掃描 1 行命中，出自隨本筆入庫的上一份複審報告自己的那句掃描說明（列的是樣式名），不是憑證。
- **vendor 與兄弟插件**：`c1d7f5e` 沒有動 `skills/`、`docs/upstream/`、`impeccable`、`project-guardrails` 與 `subagents/`。
- **沉澱未納入**：屬實（0.2 第 8 行）。
- **入庫的上一份報告**：與主審定稿逐字節相同（28,835 B）。
- **忽略規則**：`git check-ignore -v --no-index docs/review/ZCODE_REREVIEW_261230_p1q1.md` 無輸出。

## 4. 回歸檢查

### 4.1 範圍與行為變更

- **範圍**：11 個文件。代碼是 `project.mjs`（+11／−3 行）與 `skill-budget.mjs`（+10／−2 行）；四處版本號；`tests/memory-p0p1.test.mjs`（+144／−59 行）重寫兩條 shell 用例並新增 junction 用例；其餘是留檔。
- **未動區域**：`viewer.mjs`、`memory-ops.mjs`、`store.mjs`、鉤子配置、`scripts/` 都沒改。
- **行為變更**（相對 `1537c71`）：
  - 兩個 CLI 入口在「經 junction 或符號鏈接調用」時從靜默 exit 0 變成正常執行；其餘路徑寫法行為不變。
  - skill-forge 版本 1.2.2 → 1.2.3。
  - 測試 10 條變 11 條（全套 169 → 170）；歸檔誘餌換了位置，PowerShell 的 add 載荷多了反引號與 `--cwd` 誘餌。
- **回歸風險**：入口判定只會比舊寫法更寬（多認 junction 一種情況），C2 證明被 import 時仍然零副作用。沒有發現回歸。

### 4.2 重跑

| 項目 | 指令 | 時間 | 結果 |
|---|---|---|---|
| 單文件 | `node --test tests/memory-p0p1.test.mjs` | 23:09:03 | 11 條：11 過／0 敗／0 跳過，11,990.81 ms |
| 全套測試 | `node --test tests/*.test.mjs` | 23:09:15 | 170 條：169 過／1 敗／0 跳過，12,209.11 ms；敗的是 `tests/subagents.test.mjs` 的「分发源：恰好四个文件…」 |
| 文檔鏈接 | `node scripts/check-md-links.mjs .` | 23:09:38 | 87 個全部可達（30 個文件） |
| 體量閘 | `python -B ~/.agents/skills/doc-protocol/assets/check-doc-budget.py --root .` | 23:09:38 | exit 0；數字見 0.2 第 12 行 |
| healthcheck `--ci` | `node scripts/healthcheck.mjs --ci` | 23:09:38 | FAIL（1 硬失敗），21 秒；A 4/4 綠（含 `skill-forge 1.2.3 = marketplace 1.2.3`）、C `0 ERROR / 1 WARN`、M WARN、H 87／30、G 的 bash 套件 79 條全過 |
| healthcheck 本機 | `node scripts/healthcheck.mjs` | 23:10:14 | FAIL（17 硬失敗），22 秒；A 2（兩個插件安裝態落後）、B 4、F 10、G 1 |
- **跑完之後**：`%TEMP%` 下 `memloop-*` 目錄 0 個；倉庫 `plugins/memory-loop/hooks/lib/` 5 個文件與 `plugins/skill-forge/scripts/skill-budget.mjs` 都在；`git status` 只有原本的沉澱改動與 3 個未追蹤文件。
- **本倉 A、B 兩面紅是正確信號**：1.2.0 與 1.2.3 都還沒裝，不要為了變綠去動緩存。

## 5. 建議與觀察

### 建議

**T1 junction 用例把連結直指倉庫真源目錄，清理只靠 `rmSync` 的語義。**
- `tests/memory-p0p1.test.mjs:452-455` 建的兩個 junction 指向 `plugins/memory-loop/hooks/lib` 與 `plugins/skill-forge/scripts`（帶 `ACCEPT_INSTALLED=1` 時指向安裝緩存），`:478` 用 `rmSync(recursive)` 收尾。
- 正常收尾是安全的（3.1 的 D1–D2）。風險在用例中途被殺：`%TEMP%` 會留下一個指向真源的 junction，之後若有工具沿著 junction 清理臨時目錄，刪掉的就是倉庫文件。
- 方向：`finally` 裡先對兩個連結 `unlinkSync`，再刪父目錄；或者把兩個入口文件拷進臨時目錄、讓 junction 指向那份拷貝。

**T2 Q1 的「歸對條」與「歸檔完整」只做關鍵字包含。**
- `tests:366-367`、`:430-431` 斷言活躍檔「不含三個關鍵字、含保留條目」；`:370-372`、`:434-437` 斷言歸檔「含幾個關鍵字」。誤刪 `<!-- memory-loop -->` 與 `## 坑`、留下殘渣、或歸檔丟了延續行，都還是綠。
- 方向：活躍檔逐行等於「原檔去掉目標條」；歸檔含標籤行與全部延續行。上一輪主審探針就是這樣比的，可以直接搬。

**T3 `isDirectEntry` 兩份逐字相同，但沒導出，也沒有 parity 測試。**
- `project.mjs:299-305` 與 `skill-budget.mjs:436-442`。倉規對自包含拷貝的要求是「同語義，並把純函數導出成可測 helper」；前半句做到了，後半句沒有。行為本身有 junction 用例守著，缺的是防止日後兩份各自漂移。
- 方向：兩邊 `export`，在 `tests/skill-parity.test.mjs` 加一條「兩份函數源碼逐字相同」的斷言。

**T4 註釋與小處。**
- `tests/memory-p0p1.test.mjs:1-5` 的頭注沒列 P1 與 Q1。
- `skill-budget.mjs:444` 的守衛沒有註釋，`project.mjs:307` 有且與代碼一致。
- `tests:457-458` 的 `ln -s` 不查退出碼，與 `:452-455` 的 `mklink` 不一致（非 Windows 分支，本機未驗證）。

### 觀察

- **U1 安裝態仍是舊代碼。** memory-loop 1.1.3 與 skill-forge 1.2.2 經註冊表路徑調用仍然靜默空跑（3.1 的 B 組）。push 之後要在 GUI 更新到 1.2.0 與 1.2.3，修復才生效；更新後按 `plugin-update-acceptance` 走 B 面（安裝緩存逐字節）與 C 面。上一份報告 P1 裡「C 面兩條 shell 用例會紅」的推斷，在 P1 隨同一版裝進去之後不再成立。
- **U2 版本號判斷屬實。** 鏡像停在 1.2.2 的舊文件、`lastUpdated` 14:57:21；skill-forge 升 1.2.3 必要，memory-loop 維持 1.2.0 合規。鏡像一旦拍到 1.2.3 或 1.2.0，對應插件目錄下再動文件就要再 bump。
- **U3 殘留的 `1.2.2`。** 只在時點記錄裡：`.zcode/skills/plugin-update-acceptance/SKILL.md:137` 與 HANDOFF 日期段，不是版本宣告。
- **U4 數字隨環境。** 單文件 11,990.81 ms 對實作者 6,226 ms、全套 12,209.11 ms 對 2,901 ms，差在 D3 用例有沒有跑到 bash 套件；本機 healthcheck 17 對 18，與前兩輪同源。
- **U5 未驗證。** 非 Windows 分支（`ln -s`）；8.3 短檔名（本盤未啟用，短名等於長名）；1.2.0 與 1.2.3 安裝態上的 junction 用例與註冊表路徑（C 面）；遠端 CI。
- **U6 M 面另有一處斷徑警告，與本筆無關。** `MEMORY.md` 引用的 `.mimosa/security-policy.json` 現在不存在；`.mimosa/` 根目錄的 mtime 是 15:59，早於本輪所有提交。記憶裡「已調好」那句對不上了，Mimosa 門禁現在走的不是調過的策略。
- **U7 多做但無害。** PowerShell 的 add 載荷補了反引號與 `--cwd` 誘餌（`tests:399-400`），關掉上一輪規格軸點的缺口。
- **U8 審查者補核。** 上一份報告只點了兩處入口。本輪全倉搜 `argv[1]`：`plugins/impeccable/hooks/design-hook.mjs:38` 是註釋裡的詞，不是守衛；用戶級鉤子沒有這種寫法。兩處就是全部。
- **U9 前次建議 Q2–Q5 未處理**（add 指令兩份實作、D3 守衛代價、`findBash` 兩份、文件與註釋漂移），票面未列，維持建議。
- **U10「P1」一詞兩義。** `tests:446` 的 P1 是複審編號，`tests:1` 的 P0+P1 是功能批次。
- **U11 兩條 shell 用例的代碼塊平行重複。** `runCwd` 的 try／finally（`tests:330`、`:392`）與歸檔斷言塊（`:365-372`、`:429-437`），一條手動展開、一條循環。
- **U12 工作區。** `.zcode/skills/regression-proof/SKILL.md` 的沉澱改動（+29／−3）與 `.agents/memory/inbox/` 的 4 條候選仍未提交，合規；前序兩份未追蹤的 push 報告仍在。

## 6. 結論與 push 裁決

- **裁決：可送審，可 push。`6ea28f6`、`49a3b65`、`295bdc3`、`1537c71`、`c1d7f5e` 沒有阻擋項，也沒有應修項。** P1 與 Q1 都已修並在沙箱做實：25/25 的探針、4 個變異全被殺、170 條裡 169／1／0。
- **這一輪已經做實、不必再審的部分**：realpath 兩處；經 junction 的 `status`、`add`、`skill-budget`；`rmSync` 清理語義；只 import 零副作用；誘餌在前 48 字；變異抽查；skill-forge 1.2.3 四處與鏡像判斷；沉澱未納入；無密鑰；vendor 零改；未 push。
- **建議順序**：
  1. push，然後在 GUI 把 memory-loop 更新到 1.2.0、skill-forge 更新到 1.2.3；B 面綠了再跑 `node scripts/accept-plugin-update.mjs`。
  2. 更新後實測一次註冊表路徑：`node ~/.zcode/cli/plugins/cache/zcode-plugin/memory-loop/1.2.0/hooks/lib/project.mjs status --cwd <任一倉>` 應該有 JSON。這是 U1 留下的唯一未驗證項。
  3. T1 到 T4 可以併成一票；T2 最小、收益最直接。
  4. U6 與本筆無關，但值得單獨看一眼。
- **未驗證清單**：見 U5。
