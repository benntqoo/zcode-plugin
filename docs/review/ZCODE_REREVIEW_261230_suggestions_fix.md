# zcode-plugin／minimax-code-plugin「審查建議 S1／S2／S7 補修＋審查報告留存」複審（2026-12-30）

- **Project**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`，`main`，HEAD `9b2c2d8`）；第二倉 `minimax-code-plugin`（`D:\Code\JTStudio\minimax-code-plugin`，`master`，HEAD `e2cf988`）
- **審查對象**：
  - zcode-plugin `9b2c2d8` docs: address review suggestions S2/S7 and archive 261230 review report（7 檔，+352／−3）
  - minimax-code-plugin `e2cf988` docs: fix plugin count in install.ps1 and repo path in mcode-plugin-dev skill（2 檔，+2／−2）
- **對照文件**：前次審查 `docs/review/ZCODE_REVIEW_261230_plugin_update.md`（S1–S8、O1–O5）；任務檔 `tasks/antigravity/261230_1607_review_suggestions_fix.md`；實作者報告 `tasks/antigravity/261230_1607_review_suggestions_fix_report.md`；本次派工 `tasks/zcode/261230_1613_rereview_suggestions_fix.md`
- **審查方式**：讀兩個 commit 的完整 diff 與三份對照文件；對五個被改檔做父／子 blob 的位元組差比對（BOM、換行、UTF-8 有效性、確切變動位元組）；以 Windows PowerShell 5.1 解析 `install.ps1` 並傾出字串字面量；重跑 zcode `node --test`、`check-md-links`、`healthcheck` 與 minimax 三件套，另以 LF 匯出重跑全量單測；GitHub API 核遠端頭與基線 CI；再掃 minimax 同類殘留。codegraph MCP：工具已掛載，但本倉未索引（無 `.codegraph/`），呼叫即拒，未用它取證。
- **操作紅線**：未修改程式碼、未 commit、未 push；zcode-plugin ahead 3、minimax-code-plugin ahead 2。本報告是本次在倉內唯一新增的檔案（未追蹤）；取證輸出放在倉外暫存目錄，審查結束已刪除。
- **結論**：**可併入，兩倉皆可 push**。阻擋 0、應修 0、建議 3（皆為前次未處理項的延續：S4、S6、S8）、觀察 4（新增）。前次 S1、S2、S7 三條已修且無回歸；S3、S5 由 owner 拍板結案。兩個提交的改動精確落在點名的五行，沒有多動一個位元組。
- **本報告狀態**：未追蹤，待留存 commit

---

## 0. 總覽

### 0.1 派工五項結論

| # | 驗證項 | 判定 | 關鍵證據 |
|---|---|---|---|
| 1 | minimax `e2cf988`：install.ps1 四個插件、mcode-plugin-dev 路徑補 JTStudio；diff 僅此兩處；編碼／BOM 未破壞 | ✅ 屬實 | 2 檔各 1 行；`install.ps1` 僅 3 位元組變動、BOM 保留；PowerShell 5.1 解析 0 錯誤、中文字面量無亂碼 |
| 2 | zcode `9b2c2d8`：skills/README 改 `~/`、upstream README 與 subagents/AGENTS 同步、報告與派工檔已追蹤；無 vendor 本體、無版本號、無語言清單入倉 | ✅ 屬實 | 三個修改檔各 1 行；四個新增檔即留檔；`plugins/`、vendor、`"version"` 行、語言清單全零觸碰 |
| 3 | 重跑核對 150／1／7、80／22、445／0、28／28 | ✅ 一致 | 16:21 重跑，四組數字逐一相同 |
| 4 | 兩倉 ahead 數與未 push、無密鑰 | ✅ 屬實 | GitHub API：main＝`8c15414`、master＝`243e6e3`；ahead 3／2；密鑰模式 0 命中 |
| 5 | 分級與裁決 | 見第 6 節 | 阻擋 0、應修 0、建議 3、觀察 4 |

### 0.2 前次發現逐條對賬

| ID | 前次等級 | 狀態 | 證據 |
|---|---|---|---|
| S1 minimax 同類殘留 2 處 | 建議 | ✅ 已修 | `e2cf988`：`scripts/install.ps1:134`「三」→「四」；`.minimax/skills/mcode-plugin-dev/SKILL.md:82` 補 `JTStudio\`。再掃：舊路徑 0 處，「三個插件」餘 7 處皆為歷史帳本或「三個機制插件」語義 |
| S2 `skills/README.md:68` 作者本機絕對路徑 | 建議 | ✅ 已修 | 60 位元組的 `C:\Users\Ben\…` 換成 49 位元組的 `~/.agents/skills/jtstudio-code-review/references/`，其餘未動 |
| S3 9 份語言清單在安裝態成孤兒 | 建議 | ⚖️ owner 拍板結案（保留不刪） | 任務檔第 5 行明示；安裝態 9 檔大小與 mtime（2026-08-21）未變 |
| S4 4 個短語觸發詞在 250 字元窗口外 | 建議 | ⏳ 未處理，仍為建議 | `skills/jtstudio-code-review/SKILL.md` 不在本次 diff 內 |
| S5 `docs/review/` 與 `docs/reviews/` 並存 | 建議 | ⚖️ owner 拍板結案（維持並存、不挪位） | 任務檔第 10 行明示；`doc-budget.json` 原就不宣告任何 `docs/` 路徑，兩目錄處境相同 |
| S6 後續任務（doc-protocol／architecture-diagram／子智能體） | 建議 | ⏳ 已排隊、未執行 | 任務檔 `tasks/antigravity/261230_1607_s6_install_state_repair.md` 已立（未追蹤），三項覆蓋前次的 a／b／c |
| S7 兩處舊路由文字 | 建議 | ✅ 已修 | `docs/upstream/mattpocock-skills/README.md:84` 改指 `jtstudio-code-review` 並註明二選一；`subagents/AGENTS.md:10` 補 JTStudio 流程一句 |
| S8 體檢 B／F 面換行符偽影 | 建議 | ⏳ 未處理，仍為建議 | `scripts/` 不在本次 diff 內；healthcheck 仍 B 4、F 6、G 1 |
| O1–O5 | 觀察 | 不變 | O4 再添兩筆英文主題的提交 |

### 0.3 新發現表

| ID | 等級 | 倉 | 摘要 |
|---|---|---|---|
| R1 | 觀察 | — | 實作者報告稱 codegraph「可用」；本會話實測為掛載但本倉未索引、不可查 |
| R2 | 觀察 | zcode-plugin | 留存的前次審查報告內文仍寫「未追蹤，待留存 commit」，已被 `9b2c2d8` 取代；檔案逐位元組未動是對的 |
| R3 | 觀察 | zcode-plugin | 實作者報告未記 zcode 的提交雜湊（報告本身在該提交內，不可能自記）；以 `git log` 為準：`9b2c2d8` |
| R4 | 觀察 | zcode-plugin | CI 預期轉綠（LF 匯出全量 151／0／7），但遠端 CI 要 push 後才跑，未驗證 |

## 1. 阻擋

無。

## 2. 應修

無。

## 3. 逐項檢查

### 3.1 項 1 —— minimax `e2cf988`

範圍：`git show --stat e2cf988` → 2 檔，+2／−2（`scripts/install.ps1`、`.minimax/skills/mcode-plugin-dev/SKILL.md`），各恰 1 行。

父子 blob 位元組比對：

| 檔 | 父提交 `fd700ed` | `e2cf988` | 位元組差 |
|---|---|---|---|
| `scripts/install.ps1` | 6,617 B，有 BOM，CR 0／LF 136 | 6,617 B，有 BOM，CR 0／LF 136 | 公共前綴 6,378、公共後綴 236；中段 3 位元組 `e4b889`（三）→ `e59b9b`（四） |
| `.minimax/skills/mcode-plugin-dev/SKILL.md` | 14,651 B，無 BOM，CR 0／LF 112 | 14,660 B，無 BOM，CR 0／LF 112 | 只插入 9 位元組 `JTStudio\` |

- 兩檔父子皆為有效 UTF-8（fatal 解碼器通過）；`git ls-files --eol` 皆 `i/lf w/crlf`（索引 LF，工作樹為 autocrlf 檢出）。
- Windows PowerShell 5.1.26100.10248：`Parser.ParseFile` 錯誤數 0；傾出 114 個字串字面量，第 111 個為「     确认四个插件都出现且没有扫描诊断。」、第 104 個為「全部插件已安装。」，解碼無亂碼 → BOM 有效，編碼未破壞。
- 同類殘留再掃（49 個文字檔）：舊路徑 `D:\Code\minimax-code-plugin` 0 處；「三個插件」餘 7 處 —— `.agents/HANDOFF.md:260`、`:261`、`:410`、`:485`（歷史帳本）、`NOTICE.md:40`（「与这三个插件有关」指三個機制插件）、`plugins/memory-loop/hooks/lib/project.mjs:36` 與 `plugins/skill-forge/hooks/lib/project.mjs:14`（三個機制插件共用標記表）。語義皆正確，非殘留。
- 判定 ✅。

### 3.2 項 2 —— zcode `9b2c2d8`

範圍（`git diff --name-status 1e9af22..9b2c2d8`）：

| 狀態 | 檔 | 變動 |
|---|---|---|
| A | `docs/review/ZCODE_REVIEW_261230_plugin_update.md` | 258 行，留檔 |
| M | `docs/upstream/mattpocock-skills/README.md` | 1 行 |
| M | `skills/README.md` | 1 行 |
| M | `subagents/AGENTS.md` | 1 行 |
| A | `tasks/antigravity/261230_1607_review_suggestions_fix.md` | 14 行，任務檔 |
| A | `tasks/antigravity/261230_1607_review_suggestions_fix_report.md` | 54 行，實作者報告 |
| A | `tasks/zcode/261230_1536_review_plugin_update.md` | 23 行，前次派工檔 |

三個修改檔的位元組差（父 `1e9af22` 對 `9b2c2d8`，換行數皆不變）：

| 檔 | 舊 | 新 |
|---|---|---|
| `skills/README.md:68`（LF 82） | 60 位元組 `C:\Users\Ben\.agents\skills\jtstudio-code-review\references\` | 49 位元組 `~/.agents/skills/jtstudio-code-review/references/` |
| `docs/upstream/mattpocock-skills/README.md:84`（LF 132） | 190 位元組（對到「用户级 `code-quality-review`」） | 263 位元組（「自研 `jtstudio-code-review`｜**二选一**…JTStudio 流程已改用…不安装上游 `code-review` 与 `pr`」），三欄表格列完整 |
| `subagents/AGENTS.md:10`（LF 18） | — | 插入 97 位元組「；JTStudio 流程改用 `jtstudio-code-review` 作主审裁决，两轴子 agent 作并行辅助」，括號內補註，句子仍通順 |

- 與既有敘述一致：`skills/README.md:76`（二選一）、`subagents/README.md:80`（主審裁決）。路由片段母本沒有安裝副本需要同步：`~/.zcode/AGENTS.md` 不存在。
- 留檔：`git ls-files` 顯示審查報告與派工檔已追蹤，`git log --diff-filter=A` 指向 `9b2c2d8`。報告 blob 28,665 B、LF、258 行、與工作樹逐位元組相同 —— 與前次寫入後量到的 28,665 B 相符，即原件。`git check-ignore -v` 對留存檔與本報告路徑皆無輸出（exit 1）。
- 紅線：`git diff --name-only 1e9af22..HEAD -- plugins/ marketplace.json` 為空；diff 內無 `"version"` 行變動；`git diff --name-only 1e9af22..HEAD -- 'skills/*/'` 排除 jtstudio-code-review 後為空（vendor 11 條本體零改動）；`git ls-tree -r HEAD skills/jtstudio-code-review` 仍 2 檔；九個語言清單檔名全倉 0 命中。
- 判定 ✅。

### 3.3 項 3 —— 重跑與報告數字

| 指令 | 時間 | 結果 | 對報告數字 |
|---|---|---|---|
| zcode `node --test tests/*.test.mjs` | 16:21:14，970 ms，Node v24.15.0 | 158 條：150 過／1 敗／7 跳，exit 1 | 150／1／7 ✅ |
| 失敗項 | — | `tests/subagents.test.mjs:43`（CRLF 檢出），與前次相同 | ✅ |
| LF 匯出全量（`git -c core.autocrlf=false archive HEAD`） | 16:22 | 158 條：151 過／0 敗／7 跳，exit 0 | CI 單測步驟的預期（R4） |
| zcode `node scripts/check-md-links.mjs .` | 16:21:58 | 80 個全部可達（22 檔），exit 0 | 80／22 ✅ |
| zcode `node scripts/healthcheck.mjs`（派工未要求，順跑） | 16:21:58–16:22:09 | FAIL（11 硬失敗）：B 4、F 6、G 1；與前次逐面相同 | 無回歸 |
| minimax `node scripts/validate.mjs` | 16:21:16 | 4/4「全部通过」，exit 0 | ✅ |
| minimax `node scripts/contract-check.mjs` | 16:21:16 | 「445 项检查，0 项不符」，exit 0 | 445／0 ✅ |
| minimax `node scripts/test-hooks.mjs` | 16:21:16 | 「28/28 通过」，exit 0 | 28／28 ✅ |
| Windows PowerShell `Parser.ParseFile` 對 `install.ps1` | 16:19 | 錯誤 0 | ✅ |

### 3.4 項 4 —— ahead／未 push／密鑰

- 遠端（GitHub API，16:21:20）：`zcode-plugin` main＝`8c1541429524ead23fa0c22a361ba719be7eef71`、`minimax-code-plugin` master＝`243e6e33863c040ae8b442b0dec40a67b20efd92`。本地 `git rev-list --left-right --count @{u}...HEAD` 為 `0 3`、`0 2`。未 push 的提交：zcode-plugin `ac57954`、`1e9af22`、`9b2c2d8`；minimax `fd700ed`、`e2cf988` ✅。
- 基線 CI（16:24 查詢）：zcode-plugin main 最近一次 `health` 在 `8c15414` 為 success（2026-12-28T13:28:58Z），沒有新執行。
- 密鑰掃描：兩個新提交的完整 diff 跑密鑰模式（`AKIA|ghp_|gho_|github_pat_|sk-|xox?-|AIza|PRIVATE KEY|glpat-|eyJ…`）0 命中；金鑰名賦值 0；新增行無 email、無 IP。本機路徑只出現在留存的審查報告與 `tasks/` 檔（owner 已接受的事項）；`skills/README.md` 已無。
- S3 保留：安裝態 `~/.agents/skills/jtstudio-code-review/references/` 仍 10 檔，9 份語言清單大小與 mtime（2026-08-21）未變；`SKILL.md`、`report-template.md` 的 mtime 仍為 15:32:30，未被改寫。
- 工作樹：zcode-plugin 僅 2 個未追蹤檔（S6 任務檔、本次派工檔），minimax 乾淨。

## 4. 回歸檢查

- **意圖重述**（審查者自述）：把前次審查點名的幾處小修補上（minimax 兩處、zcode 三份文件各一處），並把審查報告與派工檔留檔；vendor、版本號、語言清單不動。
- **安全性所繫的一個事實**：改動只落在點名的那五行，沒有順手動到別的 —— 以五個檔案父子 blob 的位元組差證明（3 位元組／插入 9 位元組／60→49 位元組／190→263 位元組／插入 97 位元組），每檔恰一處。
- **行為變更摘要**：純文件；`install.ps1` 只改一行 `Write-Host` 文案，無邏輯變動。
- **未動區域**：`plugins/`、`marketplace.json`、zcode `scripts/`、`tests/`、`.agents/`、vendor 11 skill、`skills/jtstudio-code-review/` 本體、`skills/doc-protocol/`、minimax `plugins/*/`。
- **範圍蔓延**：無。
- **情境分析**：不適用（純文件）。

## 5. 建議與觀察

### 建議（延續前次，無新證據，不重述細節）

- **S4**（未處理）：`skills/jtstudio-code-review/SKILL.md` 的 description 中 4 個短語觸發詞仍在 250 字元窗口之外。低優先，可隨下次改該技能時處理。
- **S6**（已排隊）：任務檔已立，三項對應前次的 a（doc-protocol 重裝）、b（architecture-diagram 出處）、c（子智能體安裝）。該任務檔目前未追蹤，隨其報告一併提交即可；完成後 D 面體量閘與 7 條跨側測試才會恢復。
- **S8**（未處理）：體檢 B／F 面在本機恒紅的換行符偽影，仍建議另立任務評估比對口徑。

### 觀察（新增）

- **R1 codegraph 掛載 ≠ 可查。** 實作者報告寫「可用（已掛載）」；本會話實測呼叫返回「項目未索引，從該目錄向上找不到 `.codegraph/`」。要讓它可查得由 owner 決定是否在倉內 `codegraph init`。
- **R2 留存報告的狀態行已被取代。** `docs/review/ZCODE_REVIEW_261230_plugin_update.md` 內文仍寫「本報告狀態：未追蹤，待留存 commit」，事實上已由 `9b2c2d8` 入庫。實作者未改一字是對的（時點文件不留改）；以後看這份報告以 `git log` 為準。
- **R3 提交雜湊不可能自記。** 實作者報告第 12 行只寫「見 `git log -1`」，因為報告本身就在那個提交內。zcode 的雜湊以 `git log` 為準：`9b2c2d8`。
- **R4 CI 未驗證。** LF 匯出全量 151／0／7 是對 CI 單測步驟的預測；遠端 CI 只在 push 後跑。推完請看一眼 `health` 工作流的結果（記憶裡有過 CI 紅了一夜沒人發現的事）。

## 6. 併入結論與建議順序

- **zcode-plugin**（`ac57954`＋`1e9af22`＋`9b2c2d8`）：**可併入、可 push**。阻擋 0、應修 0。
- **minimax-code-plugin**（`fd700ed`＋`e2cf988`）：**可併入、可 push**。阻擋 0、應修 0。
- 建議順序：
  1. 兩倉 push（owner 決定）；推後核一次 `health` 工作流（R4）。
  2. 本報告與本次派工檔留存 commit。
  3. 執行已排隊的 S6 任務（doc-protocol 重裝優先）。
  4. S4、S8 另立評估。
- 未驗證清單：遠端 CI（未 push）；實作者環境的 `bash` exit 127（本機兩種 shell 皆可跑，79/79 過）。
