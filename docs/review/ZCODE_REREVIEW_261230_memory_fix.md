# zcode-plugin「memory-loop 審查 D1／D2／D3＋S5／S7 修復」複審（2026-12-30）

- **Project**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`）
- **審查對象**：`295bdc3` fix(memory-loop): address review D1/D2/D3 and S5/S7 findings（13 檔，+787／−159）；連同前面兩筆待推送的提交 `6ea28f6`、`49a3b65` 一起給 push 裁決
- **對照文件**：派工 `tasks/zcode/261230_2123_rereview_memory_fix.md`；修復票 `tasks/antigravity/261230_2112_memory_fix_d1d2d3.md` 與實作者報告 `tasks/antigravity/261230_2112_memory_fix_d1d2d3_report.md`；真源 `docs/review/ZCODE_REVIEW_261230_memory_p0p1.md`
- **審查方式**：讀修復票、實作者報告、`295bdc3` 的全量 diff，以及改後的 `memory-ops.mjs`、`viewer.mjs`、`project.mjs`、`store.mjs`、`recall-memory.mjs`、測試文件全文；並行派 `standards-reviewer` 與 `spec-reviewer` 兩軸。寫入類驗證全部在 `%TEMP%` 沙箱（假 git 倉，結束後已刪）：把檢視器頁面自己的腳本跑在替身 DOM 上，取按鈕實際產生的複製指令，到 Git Bash 5.3.20（UCRT64）與 Windows PowerShell 5.1.26100 真跑；對插件與測試的沙箱副本做變異檢驗；重跑 tests、link、healthcheck（本機、`--ci`、假 home）、doc-budget。本倉 `.agents/memory/` 只讀。
- **操作紅線**：未修改程式碼、未 commit、未 push、未對本倉跑鉤子或 CLI；只寫本報告。ahead 3，遠端 `main` 仍是 `0b310fc`。
- **結論**：**退回**。阻擋 1、應修 1、建議 4、觀察 10。D2、D3 修對了，D1 的 Bash 格式也修對了；擋住的是這次修復自己新增的 PowerShell 格式——它仍會把記憶文字當 shell 程式碼執行（兩個載荷實跑出命令執行），還能把歸檔指到別的倉。收掉 PowerShell 選項、或讓載荷改走標準輸入之後即可 push。
- **本報告狀態**：未追蹤，待留存 commit

---

## 0. 總覽

### 0.1 前次發現逐項結論

| ID | 前次等級 | 本輪判定 | 證據 |
|---|---|---|---|
| D1 | 阻擋 | **部分修復** | Bash 格式已修並做實：26 個載荷裡 25 個原樣、零執行，`$ML` 絕跡。修復票的驗收口徑是「正確單引號跳脫，bash 與 PowerShell 皆驗證」，PowerShell 半不成立，見 R1 |
| D2 | 應修 | **已修**，有邊角殘留 | 巢狀子項、無縮進惰性延續、星號列表、CRLF、`topics/` 來源、檔尾條目都是整段移出、整段歸檔、零孤兒；本倉檢視器 13 條全含 29 行延續。殘留見 R3 |
| D3 | 應修 | **已修** | `--ci` 與「未裝 doc-protocol」兩種跑法都輸出 `M] memory-loop 审计` |
| S1 | 建議 | 部分緩解 | 尾行改為最多列 3 個主題（`memory-ops.mjs:320`）；輸出封頂與 `[pin]` 的保證沒動 |
| S2 | 建議 | 未修 | 修復票未列 |
| S3 | 建議 | 未修 | 修復票未列；「首個子串命中即歸檔」在檢視器上做實了，見 R3 |
| S4 | 建議 | 未修 | 沙箱裡 `view --out` 仍把記憶目錄外的 `IMPORTANT.txt` 覆蓋成 HTML |
| S5 | 建議 | 票面列的 6 項**已修**；票面沒列的 2 類未動 | 見 3.4 |
| S6 | 建議 | 未修 | `recall-memory.mjs:26-28` 沒動 |
| S7 | 建議 | 部分修 | 排序測試有了鑑別力，`--` 與多行有守衛；Bash 半在本機空轉、出貨路徑沒測試、`replaced_by` 斷言被刪，見 R2 |

### 0.2 實作者聲明核對表

| # | 實作者聲明 | 判定 | 核對方法與結果 |
|---|---|---|---|
| 1 | D1：`import.meta.url` 取 `project.mjs` 絕對路徑，並帶 `--cwd` | ✅ | `viewer.mjs:12`、`:39`、`:51`。沙箱檢視器的 `cliPath` 與 `CLI_ABS_PATH` 相等、文件存在；指令在沙箱外的空目錄執行，仍寫進正確的倉 |
| 2 | D1：`quoteShellArg` 依 shell 做單引號跳脫，前端有 Bash／PowerShell 切換 | ⚠️ | 實作在（`viewer.mjs:29-33`、`:210-213`）。Bash 正確；PowerShell 不正確，見 R1 |
| 3 | D1：注入文案與檢視器全面去除 `$ML` | ✅ | 檢視器 HTML、`formatInboxHint` 的省略行、鉤子輸出、兩個 builder 的輸出都沒有 `$ML` |
| 4 | D1：「新增實機測試……在真實 Git Bash 與 PowerShell 5.1 執行皆原樣寫入」 | ❌ | PowerShell 半確實在跑。Bash 半在本機沒有跑：`tests/memory-p0p1.test.mjs:47-53` 的 `findGitBash()` 只探 `C:/Program Files/Git/…`，本機 Git 在 `D:/Env/Git`，回 null，`:231` 的 `if (bash)` 整段跳過且不留 skip 記號（套件顯示 `skipped 0`）。變異 M2 證實：把 Bash 分支退回前次 D1 的錯誤寫法，9 條照綠 |
| 5 | D2：解析器三處共用，整段移出整段歸檔，零孤兒 | ✅ | `memory-ops.mjs:136-194`、`:517-547`、`viewer.mjs:58`；沙箱 A1–A4、D1、E1–E2、F1 全過 |
| 6 | D2：本倉檢視器 17,072 → 24,648 B，13 條含 29 行延續 | ✅ | 實測 24,648 B、items 13、延續行 29；13 條的文字逐條等於 `MEMORY.md` 對應行 |
| 7 | D3：`checkMemoryAudit` 移出 `checkBudget`，主流程呼叫，自帶 try/catch，`--ci` 與未裝 doc-protocol 都跑 | ✅ | `healthcheck.mjs:230`、`:484`；實跑見 3.3 |
| 8 | `AGENTS.md:67` 同步補 `M 记忆审计（含 --ci）` | ✅ | 讀檔案確認 |
| 9 | S5 五項文件修改 | ✅ | 逐項見 3.4 |
| 10 | S7：測試補齊至 9 條 | ⚠️ | 9 條屬實。鑑別力用變異檢驗量：10 個變異殺 6 個、活 4 個，見 3.5 |
| 11 | `memory-p0p1.test.mjs` 9/9（432 ms） | ✅ | 本機 9/9、0 跳過、445 ms |
| 12 | 全套 168 條：167／1／0（1,294 ms） | ✅ | 本機 21:27:14：168 條，167 過／1 敗／0 跳過，1,330 ms。唯一失敗是 `tests/subagents.test.mjs:43`（既有的 CRLF 檢出） |
| 13 | link：87 個全部可達（28 個文件） | ✅ | 本機 87／28 |
| 14 | doc-budget exit 0 | ✅ | `exit 0`；`handoff 1783 行 / 188827 B`、`instructions 90 行 / 8728 B / 22 条指令`、`ledger 2354 B / 6 行 / 6 活跃 / 0 死行 / 最长行 382 B`；violations 與 warnings 都是空 |
| 15 | `--ci`：A 跳過激活口徑、C `0 ERROR / 1 WARN`、M 面執行、H 87、G 面 2 項既有失敗 | ⚠️ | 前四項屬實。G 面在本機只有 `node --test` exit 1 一項（`bash` exit 127 是實作者環境多出來的），合計 1 硬失敗 |
| 16 | 本機 healthcheck 17 項硬失敗（16 既有 + A 面 1 項） | ⚠️ | 隨環境。本機 16 項，A 面 `memory-loop manifest 1.2.0 = marketplace 1.2.0 ≠ 激活 1.1.3` 在列；與前次 O1 是同一個差額 |
| 17 | 版本維持 1.2.0；鏡像仍 1.1.3，無需再升版 | ✅ | 鏡像 `plugins/memory-loop/.zcode-plugin/plugin.json` 是 1.1.3，鏡像 `hooks/lib/` 只有 io、project、store 三個 12-28 的舊文件，鏡像目錄 mtime 與 `known_marketplaces.json` 的 `lastUpdated` 都是 14:57:21。沒有任何帶 1.2.0 的快照，倉規「拍到半成品才再 bump」的前提不成立 |
| 18 | vendor 零改、語言清單未刪未入倉、未 push | ✅ | 見 3.6 |

### 0.3 新發現表

| ID | 等級 | 摘要 |
|---|---|---|
| R1 | 阻擋 | PowerShell 格式的跳脫不正確：彎引號能跳出字串執行命令（兩個載荷實跑）、`"` 切開參數能把歸檔指到別的倉；另有靜默截斷與解析錯誤 |
| R2 | 應修 | D1 測試在本機空轉 Bash 半、而且測不到出貨路徑；新測試沒用 `pluginFile` 取入口；`replaced_by` 斷言被刪；D3 接線沒有守衛 |
| R3 | 建議 | D2 邊角：條目內含空行會留下看不見也刪不掉的孤兒；緊貼條目的圍欄、`####`、`+` 項被一併歸檔；前 32 字相同時歸錯條；子項過時不上卡片 |
| R4 | 建議 | Git Bash 下以 `/` 開頭與連寫 `\\` 兩種事實仍被改寫（MSYS 行為，不是跳脫的錯） |
| R5 | 建議 | 文件漂移與未修項：體檢已是九面，7 處仍寫八面、healthcheck 頭注沒有 M；PowerShell 選項零文件 |
| R6 | 建議 | 同一事實寫了多份：頁面內聯 `quoteArg`、`DEFAULT_CLI_PATH` 與 `CLI_ABS_PATH`、路徑歸一化五處、省略行手拼指令 |
| O1–O10 | 觀察 | 見第 5 節 |

### 0.4 兩軸子智能體結論的採納

| 來源 | 子智能體的發現 | 主審處置 |
|---|---|---|
| Standards | PowerShell 分支跳脫有洞：`"` 把 `--match` 切成兩個參數，後半的 `--cwd` 覆蓋原值 | 沙箱兩個倉實跑重現：B 倉的 `MEMORY.md` 被改。採納為 R1 的第二個證據 |
| Standards | `a"b c` 這種「引號先於空白閉合」會被切成兩個參數 | **未重現**。同一形態四個載荷（Q1–Q4）經頁面腳本在 PowerShell 5.1 實跑都原樣；重現的是尾部 `\"` 吞掉下一個旗標（Q5）。只採納後者 |
| Standards | 尾部反斜杠、尾部 `\"`、空字串三種形態失真 | 前兩種重現（K06、K07、Q5）；空字串在頁面上到不了（空正文會換成佔位文字），不計 |
| Standards | D1 測試的 Bash 半在本機是死代碼；測的是 Node 端 builder，不是頁面內聯副本；新測試沒用 `pluginFile` | 全部核實，併入 R2 |
| Standards | 註釋寫「縮進延續行」，代碼收任何非空行；空行後的縮進列表項變成分節前言；過期掃描仍逐行 | 沙箱全部重現，併入 R3 |
| Standards | 體檢面清單的頭注、`CONTRIBUTING.md`、`plugin-update-acceptance` 技能仍寫八面；M 面不看 `MEMORY_LOOP_*` | 採納：前者歸 R5，後者歸 O4 |
| Standards | 版本號規則不構成違規 | 與主審獨立查到的鏡像狀態一致，維持 ✅ |
| Spec | S5 有兩類未動：不存在的 topic 靜默回 0、檢視器簡化版 | 核實屬實，且修復票沒列；歸 R5 |
| Spec | `detectChangedPaths` 仍是 0 測試；I/O 失敗路徑仍無測試；上輪已有的 `replaced_by` 斷言被刪 | 核實（`git diff 49a3b65..295bdc3` 刪掉 `replacedBy: "新条目"` 與對應斷言）；斷言被刪歸 R2，其餘歸 R2 的未列項 |
| Spec | 以 `/` 開頭的事實在 Git Bash 被改寫 | 主審用真實的檢視器指令重現，歸 R4 |
| Spec | confidence：規格寫「預設 high」，修復改的是文案 | 屬既有偏離，歸 O10 |
| Spec | `<details open>` 沒人要求 | 核實（diff `:<details>` → `:<details open>`），歸 O6 |

## 1. 阻擋

**R1 檢視器的 PowerShell 格式仍會把記憶文字當 shell 程式碼執行，並能把歸檔指到別的倉。**

- **位置**：`plugins/memory-loop/hooks/lib/viewer.mjs:31`（`quoteShellArg` 的 pwsh 分支）、`:249-252`（頁面內聯的 `quoteArg`，同一套規則）、`:210-213`（PowerShell 選項）。檔頭 `:4` 與插件 `README.md:88` 都寫「絕不把記憶文字當 shell 程式碼執行」「安全單引號 CLI 複製」。
- **成因**：跳脫假設「PowerShell 單引號字串裡只有 `'` 是特殊字符」。實跑不是這樣：PowerShell 把 U+2018、U+2019、U+201B 也當成單引號定界符，一個 `’` 就關閉字串，其後的文字變成 PowerShell 程式碼。另外 PS 5.1 把參數交給原生命令時不跳脫內嵌的 `"`，`:31` 的 `\"` 預跳脫只救得了「`"` 之後還有空白」的形態。（成因以實驗為據，未查官方文檔。）
- **實跑**（沙箱；取頁面腳本對「複製 add 指令」「複製歸檔指令」輸出的指令原文，用 `-EncodedCommand` 交給 PowerShell 5.1，等價於貼進終端；`-Command` 方式另跑 21 案，結論逐案相同）：

| 載荷 | PowerShell 5.1 | 同一載荷在 Git Bash |
|---|---|---|
| 事實 `K22 it’s a pitfall`（U+2019） | 解析錯誤 `The string is missing the terminator: '`，exit 1，什麼都沒寫 | 原樣 |
| 事實 `K23 ‘单弯引号对’ 结束` | exit 0，收件箱裡只有 `K23` | 原樣 |
| 事實 `K27 ‛low‛ end`（U+201B） | exit 0，收件箱裡只有 `K27` | 原樣 |
| 事實 `K13 中文「引号」‘’“”与 emoji 😀 …` | exit 0，`‘` 被吃掉，寫成 `…「引号」’“”与…` | 原樣 |
| 事實 `K25 it’ $(New-Item PWN_P25) ‘rest` | exit 0，**`PWN_P25` 被建立**，收件箱裡是 `K25 it` | 原樣，零執行 |
| 事實 `K26 x’; New-Item PWN_P26; ‘y` | exit 0，**`PWN_P26` 被建立**，收件箱裡是 `K26 x` | 原樣，零執行 |
| 歸檔按鈕，條目首行 `K30 it’s a pitfall; …` | 解析錯誤，exit 1 | 正常歸檔 |
| 歸檔按鈕，條目首行 `"x --cwd d1e2 y 诱饵条目` | exit 0；檢視器所在倉的誘餌條目沒動，**另一個倉 `d1e2` 的 `MEMORY.md` 被改**，它的 `受害条目 "x 标记` 進了歸檔 | 正常歸檔誘餌條目，另一個倉沒動 |
| `--match '"x --cwd <另一倉絕對路徑>'`（builder 輸出） | 同上，另一個倉被改 | exit 1「未匹配」，另一個倉沒動 |
| 事實 `K06 路径 C:\dir\ 以反斜杠结尾\` | exit 0，寫成 `…结尾"` | 原樣 |
| 事實 `K07 \"quoted\" and \"` | exit 0，寫成 `\quoted\ and \"` | 原樣 |
| 事實 `K54 PS " " 要写成 \"`，另帶 `--evidence ev-unique-54` | exit 0，`--evidence ev-unique-54` 被吞進事實，evidence 欄消失 | 原樣 |
| 其餘 22 案：反引號、`$(…)`、`${HOME}`、`$HOME`、`$env:`、直單引號（含 `'\''`）、直雙引號、引號串、換行、`! & \| ; > <`、前導橫線、`“”`、emoji 與組合字符、近上限長度、CRLF | 原樣，零執行 | 原樣，零執行 |

- **數字**：PowerShell 格式共 31 個 add 載荷，22 個原樣、9 個被改，其中 2 個執行了命令。歸檔按鈕 4 個條目裡 1 個正常、1 個解析錯誤、1 個改到別的倉、1 個匹配文字被改成 `K31`、碰巧因標籤唯一而歸對。
- **本倉資料**：`MEMORY.md` 現在沒有彎引號（U+2018／2019／201B 與 U+201C／D 都是 0 個），所以今天的 13 張卡片在 PowerShell 格式下不會出事。但威脅模型與前次 D1 相同——記憶檔隨 git 走，內容來自任何一台機器或受提示注入影響的代理；模型寫的英文裡 `’` 很常見。
- **為什麼算阻擋**：這是前次 D1 的同一缺陷類別，由修復提交自己引入；修復票 D1 的驗收口徑寫明「正確單引號跳脫，bash 與 PowerShell 皆驗證」，PowerShell 半的「零執行」不成立；倉庫公開。範圍只在 PowerShell 格式，Bash 格式已過關（見 3.1）。
- **方向**（二選一）：
  1. **最小收法**：這一輪先拿掉 PowerShell 選項（`:210-213`、`:31` 的 pwsh 分支、測試的 PowerShell 半），Bash 格式單獨結案，PowerShell 支持另開票。
  2. **正式收法**：載荷不要再走字串字面量。`add` 已經支援不帶 `--fact` 時從標準輸入讀正文（`project.mjs:266`）：Bash 用 `<<'EOF'`、PowerShell 用 `@'…'@` 管進去，兩邊都不再解析記憶文字；`archive` 的 `--match` 與 `--reason` 需要補一個檔案或標準輸入入口（例如 `--match-file`）。改走標準輸入同時消掉 R4。
  - 無論哪種：測試補一條含 `’` 的載荷與一條 `"x --cwd` 的匹配文字。

## 2. 應修

**R2 D1 的回歸測試在擁有者機器上空轉，而且守不到出貨路徑；另有兩處測試覆蓋在這一筆裡變弱。**

- **Bash 半被靜默跳過**。`tests/memory-p0p1.test.mjs:47-53` 只探 `C:/Program Files/Git/bin/bash.exe` 與 `…/usr/bin/bash.exe`；本機兩個路徑都不存在（Git 在 `D:/Env/Git`），`findGitBash()` 回 null，`:231` 的 `if (bash)` 把 add 與 archive 的 Bash 斷言整段跳過。套件輸出 `skipped 0`，9/9 照綠。
  - 修復票寫的是「補測試：……複製指令在 bash 原樣寫入、不執行」，這條測試在本機沒有執行過。
  - 變異 M2：把 `quoteShellArg` 的 Bash 分支退回 `JSON.stringify`（即前次 D1 的錯誤），9 條照綠。
  - 方向：再多探幾個來源（`process.env.EXEPATH`、`SHELL`、`git --exec-path`、`where bash`）；找不到就 `t.skip(...)`，讓套件顯示 `skipped 1`，不要靜默通過。
- **測的不是出貨路徑**。按鈕實際用的是頁面內聯的 `quoteArg`（`viewer.mjs:249-252`、`:287-315`），測試測的是 Node 端的 `buildAddCliCommand`／`buildArchiveCliCommand`（`:36-54`）。兩份現在逐字等價（本輪 42/42 逐字相同），但沒有測試守著。
  - 變異 M1b：只把內聯副本改成不跳脫 `'`，9 條照綠。
  - `:35`、`:47` 的註釋「供检视器与单元测试共用」與事實不符。
  - 方向：只留一份——要麼讓頁面從 `DATA` 取伺服器端算好的指令，要麼在測試裡把生成的 HTML 的內聯腳本抽出來跑（本輪探針就是這樣做的）。
- **新測試按路徑 spawn 入口，卻沒用 `pluginFile`**。倉規 `AGENTS.md:57`：「新寫『按路徑 spawn 鉤子入口』的測試，入口用 `tests/support/plugin-file.mjs` 的 `pluginFile(import.meta.url, …)` 取——驗收腳本的 C 面靠這個調用形式找到它們、跑在安裝態上」。D1 用例 spawn 的 `project.mjs` 路徑取自 `CLI_ABS_PATH`（`viewer.mjs:12` 的 `new URL`），測試文件裡沒有 `pluginFile(` 調用，`scripts/accept-plugin-update.mjs` 的 `installedStateTests()` 永遠選不到它。方向：`cliPath: pluginFile(import.meta.url, "../plugins/memory-loop/hooks/lib/project.mjs")`。
- **`replaced_by` 的斷言被刪**。`git diff 49a3b65..295bdc3` 顯示舊用例裡的 `replacedBy: "新条目"` 與 `replaced_by: 新条目` 斷言一併移除，新文件 0 處；行為還在（`memory-ops.mjs:531`），`--replaced-by` 現在沒有覆蓋。方向：補回。
- **D3 的接線沒有守衛**。`tests/memory-p0p1.test.mjs:311-317` 只在臨時目錄上直調 `checkMemoryAudit(root)`，不經主流程；變異 M5（刪掉 `healthcheck.mjs:484` 的呼叫）9 條照綠。把呼叫搬回 `checkBudget()` 正是前次 D3 的成因其一。方向：至少讓「`--ci` 的輸出含 `M]`」有一條斷言。

## 3. 逐項檢查

### 3.1 D1 —— Bash 格式

- **路徑與落點**：頁面腳本給的指令是 `node '<project.mjs 絕對路徑>' add --cwd '<倉根>' …`，Bash 形態正斜杠、PowerShell 形態反斜杠（`viewer.mjs:37`、`:39`、`:253`）。沙箱檢視器 payload 的 `cliPath` 是 `D:\Code\JTStudio\zcode-plugin\plugins\memory-loop\hooks\lib\project.mjs`，與 `CLI_ABS_PATH` 相等；所有真跑的 shell 工作目錄都設在沙箱外的空目錄，落點仍靠 `--cwd` 進到正確的倉。
- **頁面與 builder 一致**：21 個載荷 × 2 種 shell，頁面腳本的輸出與 `buildAddCliCommand` 的輸出逐字相同（42/42）。
- **26 個 add 載荷在 Git Bash**：25 個原樣、0 次執行。清單：反引號、`$(touch …)`、`${HOME}`、`$HOME`、`$IFS`、`$$`、`'\''`、直雙引號、`'"'"'` 引號串、尾反斜杠、`\"`、換行、`! & | ; > < ( ) { }`、`;; <<`、前導 `--cwd`、PowerShell 語法、``` `` ```、中文全角引號、emoji 與組合字符、POSIX 路徑（不在開頭）、584 字元、單一 `'`、cmd 元字符、換行加引號、CRLF、evidence／supersedes／confidence 三個欄位、以及 5 個彎引號載荷。唯一被改的是 `K17 \\ \\ \\`，寫成單反斜杠，成因在 R4。
- **歸檔按鈕在 Git Bash**：條目 ``K20 条目 `touch PWN_A01` $(touch PWN_A02) it's "引号" 第一行`` 帶一行延續與一個子項——exit 0、零孤兒、鄰條完好、歸檔含標籤行加 2 行延續、無執行痕跡。另 3 個條目同樣正常。
- **`$ML`**：檢視器 HTML、`formatInboxHint`、鉤子輸出、builder 輸出都沒有；只剩 `commands/memory-loop.md:20` 與插件 `README.md` 定義它的地方。
- **判定**：Bash 格式已修。修復票要求的「bash 與 PowerShell 皆驗證」只成立了 Bash 半。

### 3.2 D2 —— 多行條目

沙箱 24 項檢查：15 過、8 項是邊角殘留、1 項（B4）沒有逼出超限裁剪，不計。

| 情境 | 結果 | 判定 |
|---|---|---|
| 條目帶縮進延續、巢狀子項、孫項、無縮進惰性延續 | `removedLines=5`；活躍檔等於原檔去掉那 5 行；歸檔為標籤行加 4 行延續，惰性行補了兩空格、孫項縮進原樣 | ✅ |
| 以延續行文字命中 | 整條移出（2 行） | ✅ |
| 星號列表、`topics/` 來源、檔尾無換行的條目 | 正常；歸檔標籤標註 `from: topics/plans.md` | ✅ |
| CRLF 檔 | 歸檔後仍是純 CRLF，零孤兒 | ✅ |
| 檢視器 | items 文字含全部延續行；行號範圍 `6-8`／`9-10`／`14-14` 正確；`data-match` 取首行前 32 字 | ✅ |
| 檢視器歸檔指令真跑（Git Bash） | exit 0、零孤兒 | ✅ |
| 排序超限裁剪 | 被選條目的延續行隨行，被裁條目的延續行不落單 | ✅ |
| **條目內含空行**（父項、子項、空行、縮進子項） | 歸檔父項後 `  空行后的缩进孤儿D2` 留在活躍檔；它不進檢視器的 items；`archive --match 孤儿D2` 回「未匹配到含…的列表条目」 | ❌ R3 |
| **欄首圍欄緊貼條目**（中間無空行） | `removedLines=4`，代碼塊隨條目一起進歸檔；前面有空行的圍欄不受影響 | ❌ R3 |
| **緊貼條目的 `####` 標題與 `+` 項** | `removedLines=3`，兩行都隨條目進歸檔 | ❌ R3 |
| **兩條前 32 字相同** | 點第二張卡片的歸檔按鈕，歸檔的是**第一條** | ❌ R3 |
| 過期掃描 | audit 報出子項（第 5 行）與另一條（第 6 行）；檢視器儀表板計 2，卡片只有 1 張標出過時 | ❌ R3 |
| 圍欄裡的 `##` 與 `-` 行 | 被當成分節與條目（既有行為） | 觀察 O10 |

- **本倉真實資料**（只讀）：`parseMemoryEntries` 解析出 4 節、13 條；檔案是 CRLF；上表四種殘留形態在真實檔案裡都是 0 次（空行後縮進行、緊貼圍欄、緊貼 `####`、`+` 項），圍欄內也沒有列表樣的行。今天的資料不會踩到。
- **判定**：D2 已修；殘留歸 R3（建議）。

### 3.3 D3 —— healthcheck 的記憶審計

| 跑法 | D 面 | M 面 | 總結果 |
|---|---|---|---|
| `node scripts/healthcheck.mjs`（本機 21:27） | 有 | `M] memory-loop 审计（体量 / 断径 / 积压；WARN 不阻挡）` → `⚠️ MEMORY.md 3487/4000 (87%)`、1 處斷徑 WARN | FAIL（16 硬失敗，都是既有的 A／B／C／F／G） |
| `node scripts/healthcheck.mjs --ci` | 不出現（設計如此） | 同上，有 | FAIL（1 硬失敗 = G 面） |
| `USERPROFILE`／`HOME` 指向空目錄（模擬未裝 doc-protocol） | `[D] … ⏭️ 本机未装 doc-protocol 技能，跳过` | **同上，有** | FAIL（1 硬失敗） |

- `healthcheck.mjs:230` 匯出 `checkMemoryAudit`，自帶 try/catch；`:484` 在主流程裡無條件呼叫，不再被 `checkBudget()` 的兩個提早返回帶走。`AGENTS.md:67` 已補 `M 记忆审计（含 --ci）`。
- 判定：已修。面清單在別處的漂移見 R5；接線沒有測試守衛見 R2。

### 3.4 S5 —— 文件

| 前次 S5 條目 | 修復票是否列出 | 現狀 | 判定 |
|---|---|---|---|
| 注入文案與檢視器寫 `node "$ML"` | 是 | 已去除（`memory-ops.mjs:124-125`、`recall-memory.mjs:78`） | ✅ |
| 「已 gitignore」只對本倉成立 | 是 | `commands/memory-loop.md:43` 改為「其它仓库请自行将…加入 .gitignore 或 .git/info/exclude」；插件 `README.md:36`、`:47` 同步 | ✅ |
| 檢視器寫「confidence（默认 high）」而代碼無預設 | 是 | `viewer.mjs:228` 改為「confidence（可选，不填则不写入）」 | ✅ |
| README 入庫表缺 `topics/`、`archive/` | 是 | 插件 `README.md:44-45` 補上，`:47` 補 `.viewer.html`／`.MEMORY.md.bak` | ✅ |
| 六個旗標零文件 | 是 | 插件 `README.md` 的腳本段列出 `--max-chars`、`--threshold`、`--max-age`、`--stale-days`、`--out`；`--content` 在 `write-memory` 行 | ✅（只有簽名，沒有單位與預設值） |
| `--topic` 與 `--include-archive`；以 `--` 開頭的詞 | 是 | `README.md:72`、`:86`、`commands/memory-loop.md:42` 註明；`--` 已實作並有測試 | ✅ |
| 不存在的 topic 靜默回 0 | 否 | 沙箱：`search 分层 --topic nope --json` → `{"query":"分层","count":0,"hits":[]}`，沒有 error 欄 | 未修，R5 |
| 檢視器是簡化版（無點擊展開、無取代鏈、健康篩選兩項、無被截斷條目數） | 否 | `viewer.mjs:206-209` 仍是兩項，`:270-275` 沒有截斷數 | 未修，R5 |
| 蒸餾流程兩處軟措辭 | 是 | `commands/memory-loop.md:60-61`、`:63`、`:68` 改為「必須」 | ✅ |

### 3.5 S7 —— 測試鑑別力（變異檢驗）

把插件的 `hooks/lib/*.mjs`、`scripts/healthcheck.mjs`、測試文件複製到沙箱，逐個植入變異，再跑那份測試副本。

| 變異 | 植入的缺陷 | 結果 |
|---|---|---|
| 對照 | 不改 | 9/9，如預期 |
| M1 | 伺服器端 pwsh 分支去掉 `"` → `\"` 的預跳脫 | 被殺（D1 用例紅） |
| M1b | 只動頁面內聯 `quoteArg` 的 Bash 分支，不再跳脫 `'` | **存活** |
| M2 | 伺服器端 Bash 分支退回 `JSON.stringify` 雙引號 | **存活**（本機 Bash 半不跑） |
| M3 | 解析器不收延續行 | 被殺（D2 用例紅） |
| M4 | `archive` 只移首行 | 被殺（D2 用例紅） |
| M5 | 主流程不呼叫 `checkMemoryAudit()` | **存活** |
| M7 | `parseArgs` 不認 `--` | 被殺 |
| M8 | 排序不看 `changedPaths` | 被殺 |
| M10 | 原子寫入去掉落盤校驗 | **存活** |
| M11 | `archive --from` 不擋 `..` | 被殺 |

- 10 個變異：殺 6、活 4。
- **前次 S7 第 1 條（排序測試不具鑑別力）已修**：M8 被殺；`[pin]` 條目改放在「雜項」下，與「## 核心」分開驗；`:166` 有長度斷言，上限放寬 60 字元且夾具只有單行條目。
- **前次 S7 第 2、3 條部分修**：`.tmp` 加查 `archive/`；`main()` 經過 search、audit、view、archive、write-memory；多行與 `--` 有守衛。仍缺：`detectChangedPaths`（測試目錄裡 0 處引用）、I/O 失敗路徑（M10、歸檔第二步失敗）、以及 R2 列的四項。

### 3.6 版本、文件、vendor、推送狀態、密鑰

- **版本**：`plugins/memory-loop/.zcode-plugin/plugin.json`、根 `marketplace.json`、`README.md` 與 `README.en.md` 的插件表都是 1.2.0。鏡像仍是 1.1.3（見 0.2 第 17 行），安裝態也是 1.1.3。
- **體檢面數**：現在是 A、B、C、D、M、E、F、G、H 九面。仍寫八面的地方：`README.md:32`（「8 面体检脚本」）、`:193`（「八面体检」）；`README.en.md:32`、`:193`；`CONTRIBUTING.md:27`；`.zcode/skills/plugin-update-acceptance/SKILL.md:18`、`:46`；`scripts/healthcheck.mjs:7-16` 的頭注清單沒有 M。
- **vendor 與兄弟插件**：`git diff --name-only 0b310fc..HEAD -- skills docs/upstream plugins/impeccable plugins/project-guardrails plugins/skill-forge subagents` 輸出為空。
- **推送狀態**：`git ls-remote origin refs/heads/main` → `0b310fc`；本地領先 3、落後 0；工作區只有 3 個既有未追蹤文件（兩份 push 報告與本派工票）。
- **密鑰**：`0b310fc..HEAD` 的新增行裡，憑證樣式（`ghp_`、`github_pat_`、`sk-`、`AKIA`、`xox?-`、`Bearer `）0 命中；通用詞只有調研與審查報告裡的 `token`、`secret`、`passwd`（後兩個是穿越測試的路徑樣本）。
- **重複內容**：範圍內改動的文件按 blob 雜湊分組，沒有重複。
- **語言清單**：`skills/jtstudio-code-review/` 只追蹤 `SKILL.md` 與 `references/report-template.md`；安裝態 `~/.agents/skills/jtstudio-code-review/references/` 下 9 份語言清單（css、golang、java、javascript、kotlin-android、python、react-native、swift-ios、typescript）都在，未入倉。
- **忽略規則**：`git check-ignore -v --no-index docs/review/ZCODE_REREVIEW_261230_memory_fix.md` 無輸出。

## 4. 回歸檢查

### 4.1 範圍與行為變更

- **範圍**：`295bdc3` 動了 13 個文件。代碼是 `memory-ops.mjs`、`viewer.mjs`、`project.mjs`、`recall-memory.mjs`、`healthcheck.mjs` 與測試；文檔是 `AGENTS.md`、插件 `README.md`、`commands/memory-loop.md`；其餘是留檔的任務與報告。
- **未動區域**：排序的評分與預算、audit 的過濾規則、`--out` 的處理、環境變量解析、`store.mjs`、`io.mjs`。本輪重跑確認它們的行為與前次一致（S4 與 S5 的 topic 兩條殘留照舊重現，`--from` 的穿越防護照舊生效）。
- **行為變更**（相對 `49a3b65`）：
  - 複製指令：`node "$ML"` → `project.mjs` 絕對路徑加 `--cwd`；`JSON.stringify` → 單引號跳脫；新增 PowerShell 選項；指令面板預設展開。
  - 注入文案：`$ML` 移除；topics 提示改為 `/memory-loop search`；裁剪尾行最多列 3 個主題。
  - 條目模型：`archive` 與檢視器改用多行解析器。副作用是「空行之後的縮進列表項」從前次被當成獨立條目，變成只屬於分節前言——檢視器看不到、`archive` 匹配不到、超限裁剪時丟棄（R3）。
  - healthcheck：M 面獨立成面，本機多一段輸出，`--ci` 也跑。
  - `parseArgs`：`--` 之後不再當旗標。
  - 測試：7 條 → 9 條（全套 166 → 168）。

### 4.2 重跑

| 項目 | 指令 | 時間 | 結果 |
|---|---|---|---|
| 全套測試 | `node --test tests/*.test.mjs` | 21:27:14 | 168 條：167 過／1 敗／0 跳過，1,330 ms；敗的是 `tests/subagents.test.mjs:43` |
| 單文件 | `node --test tests/memory-p0p1.test.mjs` | 21:27 | 9 條全過，0 跳過，445 ms |
| 文檔鏈接 | `node scripts/check-md-links.mjs .` | 21:27；本報告寫入後 22:01:59 再跑一次 | 87 個全部可達；掃描文件 28 個，寫入本報告後 29 個（本報告不含相對鏈接） |
| 體量閘 | `python -B ~/.agents/skills/doc-protocol/assets/check-doc-budget.py --root .` | 21:27；22:01:59 再跑一次 | exit 0；數字見 0.2 第 14 行 |
| healthcheck 本機 | `node scripts/healthcheck.mjs` | 21:27:17 | FAIL（16 硬失敗），M 面有輸出 |
| healthcheck 假 home | `USERPROFILE`／`HOME` 指向空目錄 | 22:01:59（本輪稍早另跑過一次，未記時間戳） | D「未装 doc-protocol 技能，跳过」，M 照跑 |
| healthcheck `--ci` | `node scripts/healthcheck.mjs --ci` | 22:02:10（本輪稍早另跑過一次，未記時間戳） | A「--ci：跳过激活口径」、C `0 ERROR / 1 WARN`、M 有、H 87、G 1 項紅；合計 1 硬失敗 |

### 4.3 前輪探針要點在新代碼上重跑（沙箱）

| 類別 | 項數 | 結果 |
|---|---|---|
| 門檻預警文案：未達門檻、達條數、達天數、清單 ≤800（實測 761，整段 1051）、省略行帶絕對路徑且無 `$ML` | 5 | 全過 |
| 鉤子：未超限注入全文（含延續行）、達門檻帶預警、超限走相關性裁剪 | 3 | 全過 |
| 原子寫入：成功且備份為寫前內容、空內容拒、缺標記拒、失敗後仍是上次成功內容 | 4 | 全過 |
| search 基本檢索、`--` 後的詞、`--from` 的穿越與絕對路徑被拒 | 3 | 全過 |
| 檢視器：內嵌 JSON 無原始 `</script>`、條目文字完整、零 CDN、無 `<script src=`／`<img src=x` 原文 | 2 | 全過 |
| `view --out` 覆蓋記憶目錄外的既有非 HTML 檔 | 1 | 仍會覆蓋（S4 未修） |
| 超限時 `##` 分節標題下的說明行 | 1 | 被丟掉；本倉沒有這種行（O10） |

### 4.4 本倉產物（只讀）

- `.agents/memory/.viewer.html`：24,648 B，生成於 21:15；payload 的 `root` 與 `cliPath` 是本倉絕對路徑；items 13、延續行 29、逐條與 `MEMORY.md` 第 `line`–`endLine` 行相同；無 `$ML`、0 個 CDN 引用；audit 為 3,487／4,000／0.872、斷徑 1、過時 0、topics 0、archive 0、inbox 0。
- `.agents/memory/MEMORY.md`：3,487 字元、13 條、CRLF。`rankAndSelectMemory` 在上限 3,900 與 3,600 時不裁剪；3,000 時裁掉 2 條（協作口徑、相關倉庫），輸出 2,996 字元，首行標記、首節引言與置頂條目都在。

## 5. 建議與觀察

### 建議

**R3 D2 的邊角。**
- **條目內含空行**（`memory-ops.mjs:177-183`）：空行切斷條目，其後的縮進行落入分節前言。歸檔父項會留下孤兒；這一行在檢視器裡沒有卡片、`archive` 匹配不到、超限裁剪時不輸出（`:313-318` 只輸出標題與條目）。Markdown 的列表項允許內含空行。方向：空行之後的縮進行延續同一條目。
- **緊貼條目的非列表行**：註釋（`:131`）寫「縮進延續行」，代碼收任何非空行。欄首圍欄、`####` 標題、`+` 項緊跟條目時都算進條目，歸檔時一併移走（內容進歸檔，不丟，但不是操作者要歸檔的東西）。方向：遇到欄首圍欄或 `#` 開頭的行結束條目，或改註釋。
- **前 32 字相同就歸錯條**（`viewer.mjs:356`、`memory-ops.mjs:519`）：兩條開頭相同的條目，第二張卡片的按鈕歸檔第一條。這是前次 S3「首個子串命中」在檢視器上的實例。方向：按鈕帶行號（例如 `--line`），或多處命中時報錯。
- **過期標記不上卡片**（`memory-ops.mjs:411` 逐行掃、`viewer.mjs:75` 只比首行）：子項帶舊日期時，儀表板計 2、卡片只標 1。方向：過期掃描也用同一個解析器。

**R4 Git Bash 下兩種事實仍不是原樣（MSYS 行為）。**
- 以 `/` 開頭的事實：`/api/v2 的超时` 寫成 `D:/Env/Git/api/v2 的超时`。指令前面加 `MSYS2_ARG_CONV_EXCL='*'` 或 `MSYS_NO_PATHCONV=1` 就原樣。
- 連寫反斜杠：`a\\b` 寫成 `a\b`，加那兩個前綴也一樣。子進程眼裡的原始命令行就是 `"a\b"`（`GetCommandLineW` 實測），同一組參數由 node 直接交給 python 是 `a\\b`。
- 這兩種與跳脫無關，是 Git Bash 呼叫原生程式時的轉換；只有載荷不走 argv 才躲得掉（見 R1 的方向 2）。至少文件寫明。

**R5 文件漂移與未修項。**
- 九面說明的 7 處舊字與 healthcheck 頭注（見 3.6）。
- PowerShell 選項在插件 `README.md`、根 README、`commands/` 裡 0 處提及；插件 `README.md:88` 的「安全單引号 CLI 复制」對 PowerShell 不成立。
- 未修的前次建議：不存在的 topic 靜默回 0；檢視器簡化版；`--out` 無邊界（S4）；環境變量三處兩種語義（S6）；audit 的誤報漏報（S2）。
- 複製出的歸檔指令原因是佔位文字 `请填写淘汰或取代原因`，原樣貼上即可執行，歸檔記錄裡的原因就是這句佔位文字。

**R6 同一事實多份。**
- 頁面內聯 `quoteArg`（`viewer.mjs:249-252`）與 `quoteShellArg`（`:29-33`）；`memory-ops.mjs:14` 的 `DEFAULT_CLI_PATH` 與 `viewer.mjs:12` 的 `CLI_ABS_PATH` 是同一個路徑的兩份定義；Bash 路徑歸一化出現在 `viewer.mjs:37`、`:39`、`:49`、`:51`、`:253`。
- `memory-ops.mjs:125` 的省略行手拼 `node '<路徑>' pending`，路徑沒跳脫 `'`；這一行加在 800 字元預算之外（清單 761、整段 1051）。倉規「同一事實不要寫兩遍」。

### 觀察

- **O1 數字隨環境。** healthcheck 本機 16、實作者 17；差的是實作者環境的 `bash` exit 127，與前次 O1 同源。
- **O2 「吃一層反斜杠」的根因在 MSYS。** 本倉 `MEMORY.md` 記的是「Bash 工具会吃掉一层反斜杠」。本輪繞開 ZCode 的 Bash 工具，由 node 直接 spawn `bash.exe` 再呼叫 python／node，`\\` 照樣折成 `\`；原始命令行在 MSYS 這一層就已經是單反斜杠。至少有一層與 ZCode 無關。這是一條可修正現有記憶的事實，本輪受「只寫報告」約束沒有寫入。
- **O3 審查者本輪自我更正。** 探針有三處自己的錯，都在同一輪內改掉重跑：歸檔行號差一格（把正確的歸檔判成 FAIL）、行數統計把檔尾空行與 `#` 標題算錯（A3、G1、G2、J1）、斷言條件寫反（H1）。另有一次標記檔沒清乾淨造成的假 FAIL。變異 M12 原本當對照，後發現只轉義 `>` 就足以阻止 `</script>`，它不是有效變異，已剔除不計。結論以第二次為準。
- **O4 M 面不看環境變量。** `healthcheck.mjs:238` 用預設門檻呼叫 `auditMemory`，而 CLI 與鉤子看 `MEMORY_LOOP_*`；設了環境變量時，體檢的百分比與實際注入上限對不上。
- **O5 未驗證。** PowerShell 7（本機沒裝；按它的預設傳參規則，`\"` 預跳脫多半會多出一個反斜杠）、cmd.exe（選項本來就沒標支持）、真實終端的貼上行為（以 `-EncodedCommand` 等價模擬）、`.viewer.html` 在真實瀏覽器裡的剪貼簿、遠端 CI（`gh` 不在 PATH）。
- **O6 面板預設展開沒人要求。** `viewer.mjs:217` 的 `<details>` 改成 `<details open>`，不在修復票裡，無害。
- **O7 鏡像何時刷新查不到。** 現在是 1.1.3；一旦鏡像拍到 1.2.0，`plugins/memory-loop/` 下再動文件就要再 bump。
- **O8 G 面的計數顯示 `?`。** `healthcheck.mjs:431-436` 解析的是 TAP 的 `# pass N`，Node 24 的 spec reporter 印的是 `ℹ pass N`，所以顯示「通过 ? / 失败 ?」。既有問題，與本筆無關。
- **O9 PowerShell 的彎引號處理未查官方文檔。** 本報告的成因敘述以 5.1 的實跑為據。
- **O10 既有行為，與本筆無關。** 圍欄代碼塊裡的 `##` 與 `-` 行被當成分節與條目；`commands/memory-loop.md:2` 的 description 列了 `archive`，第 2 步沒有這個子模式；規格寫 confidence「預設 high」而實作不設預設，這次修的是文案；`##` 分節標題下的說明行在超限裁剪時被丟掉。

## 6. 結論與 push 裁決

- **裁決：退回。`6ea28f6`、`49a3b65`、`295bdc3` 不建議照現狀 push。** 擋住的只有 R1：修復自己新增的 PowerShell 格式仍會執行記憶文字裡的命令，還能把歸檔指到別的倉；修復票替 D1 定的驗收口徑「bash 與 PowerShell 皆驗證」只成立了 Bash 半。
- **這一輪已經做實、不必再審的部分**：D1 的 Bash 格式（絕對路徑、`--cwd`、26 個載荷零執行、`$ML` 絕跡）；D2 的常規形態（整段歸檔、零孤兒、檢視器含全部延續行、本倉 24,648 B 逐條對得上）；D3（`--ci` 與未裝 doc-protocol 都跑 M 面）；S5 票面 6 項；排序測試的鑑別力；`--` 的實作與測試；版本四處、鏡像仍是 1.1.3、vendor 零改、語言清單未入倉、無密鑰、未 push；167／1／0、87／28、doc-budget 與實作者數字逐項相符。
- **建議順序**：
  1. 收 R1：拿掉 PowerShell 選項（最小），或讓 `add`／`archive` 的載荷走標準輸入（正式，同時消掉 R4）。二選一之後 D1 即可結案。
  2. 同一輪收 R2：`findGitBash()` 找不到就 `t.skip`；D1 用例用 `pluginFile` 取入口；補回 `replaced_by` 斷言；給 D3 接線一條斷言。
  3. 修完後只需重審 R1、R2 與回歸；push 後在 GUI 更新插件，等鏡像拍到 1.2.0 之後別再動 `plugins/memory-loop/` 下的文件，動了就再 bump。
  4. R3 至 R6 可併入，也可另開票；其中九面說明的 7 處舊字與 healthcheck 頭注成本最低。
- **未驗證清單**：見 O5。
