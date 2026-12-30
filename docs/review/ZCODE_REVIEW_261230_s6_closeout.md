# zcode-plugin「S6 收尾包」審查（2026-12-30）

- **Project**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`，`main`，HEAD `95509dd`，ahead 2）
- **審查對象**：
  - commit `95509dd` feat(skills): vendor architecture-diagram and close out S6 (A1-A3)（14 檔，+1,016／−10）
  - 與該提交配套的本機變更（不入 commit）：新建用戶級 `C:\Users\Ben\.zcode\AGENTS.md`
- **對照文件**：`tasks/antigravity/261230_1728_s6_closeout_package.md` 與其 `_report.md`；前次審查 `docs/review/ZCODE_REVIEW_261230_s6_repair.md`（A1／A2／A3／A4／A5）；本次派工 `tasks/zcode/261230_1735_review_s6_closeout.md`
- **審查方式**：讀 commit diff（含 HANDOFF 的兩個 hunk）與對照文件；用戶級 `AGENTS.md` 與母本路由段做位元組比對；vendored 三檔算 git blob 與 SHA-256，並以 GitHub API 在上游提交 `d02a6f2` 重取 blob 比對；`VENDORED.sha256` 逐行重算；在倉外的 LF 匯出副本裡對新守衛做四種變異；讀 HANDOFF 賬本與第 50 段原文；重跑體量閘、`node --test`、`check-md-links`、`healthcheck`，另以 LF 匯出重跑全量單測；API 核遠端頭；密鑰掃描；派一個只讀子智能體做路由探針。
- **開工三項**：專案名 `zcode-plugin` ✅、工作目錄 ✅；用戶級 `~/.zcode/AGENTS.md` 路由 —— 文件已在（1,360 B，17:31:00 建立），但**未載入本會話**：本會話上下文裡只有倉內 `AGENTS.md`，沒有「子 agent 派發（常驻规则）」那一段（指令文件在會話啟動時注入，本會話啟動早於該檔建立）。
- **操作紅線**：未修改程式碼、未 commit、未 push；倉內唯一新增檔是本報告（未追蹤）。取證輸出與匯出副本放在倉外暫存目錄，審查結束已刪除。探針子智能體受「只讀」約束。
- **結論**：**S6 可結案；全部未 push 提交（`c7c2f1e`、`95509dd`）皆可 push**。阻擋 0、應修 0、建議 2、觀察 7。A1／A2／A3 三項都做實了；自發路由在本會話無法自測，驗法寫在 3.1。
- **本報告狀態**：未追蹤，待留存 commit

---

## 0. 總覽

### 0.1 派工五項結論

| # | 驗證項 | 判定 | 關鍵證據 |
|---|---|---|---|
| 1 | A1：用戶級 `AGENTS.md` 與母本路由段逐字一致；自發路由是否生效 | ✅ 逐字一致；生效 ⚠️ 未驗 | 1,360 B 全同；本會話及其新起的子上下文都未注入該檔，需新會話驗，驗法見 3.1 |
| 2 | A2：兩檔與上游 blob 全同、LICENSE 全文與登記正確、技能計數 14 三處一致、守衛有效 | ✅ 屬實 | 三個 blob 與 API 在 `d02a6f2` 的值 40 位全同；計數在 3 份檔 5 處；四種變異各自變紅 |
| 3 | A3：HANDOFF 第 50 段與賬本 A4／A5／S4 行正確、體量閘過 | ✅ 內容屬實；格式有三處小偏差（C1） | 閘 exit 0，`ledger: 2329 B / 6 行 / 6 活跃 / 0 死行` |
| 4 | 重跑核 158／1／0、87／25；F 面 architecture-diagram 綠；紅面無新增 | ✅ 一致 | 17:40 重跑逐項相同；紅面集合不變 |
| 5 | commit 範圍、ahead、未 push、無密鑰、vendor／版本號零改動 | ✅ 屬實 | 14 檔；ahead 2；遠端 main＝`6fdef66`；密鑰 0；11 條 vendor 與 `plugins/` 零觸碰 |

### 0.2 實作者聲明核對表

| # | 收尾報告聲明 | 判定 | 核對方法 |
|---|---|---|---|
| 1 | 用戶級 `AGENTS.md` 1,360 B、LF，與母本逐字 `exact match: true` | ✅ | 自母本標題行起取段比對，1,360 B 全同，CR 0 |
| 2 | 自安裝態原樣複製 `SKILL.md`、`template.html`，零改動 | ✅ | HEAD blob 與上游 blob 相同（見 3.2） |
| 3 | `docs/upstream/architecture-diagram-generator/` 三檔；LICENSE 取自上游、1,066 B | ✅ | 讀三檔；LICENSE blob 與上游根 `LICENSE` 相同 |
| 4 | 三檔 git blob 與上游 40 位全同 | ✅ | GitHub API `?ref=d02a6f2…` 重取三個 blob |
| 5 | 同步 `skills/README.md`、根雙語 README（13→14） | ✅ | `README.md:117`、`:175`；`README.en.md:117`、`:175`；`skills/README.md:59` |
| 6 | vendored 守衛新增；healthcheck 動態掃描 `skills/` | ✅ | 變異檢驗四種全紅；F 面自動出現該技能並轉綠 |
| 7 | HANDOFF 第 50 段；賬本 +3 行；更新第 48 段路由待辦備註 | ✅ | 讀 diff 兩個 hunk 與原文；舊段未動 |
| 8 | 體量閘 exit 0（ledger 2,329 B／6 行／6 活躍／0 死行） | ✅ | 直跑 `check-doc-budget.py`，數字逐字相同 |
| 9 | 留存 `ZCODE_REVIEW_261230_s6_repair.md` 與派工檔 | ✅ | 報告 blob 20,370 B，與前次寫入後量到的相同 |
| 10 | `node --test` 159 條：158／1／0 | ✅ | 重跑（17:40） |
| 11 | `check-md-links` 87／25 | ✅ | 重跑 |
| 12 | healthcheck A 4/4、C 0/1、D exit 0、F architecture-diagram 綠 | ✅ | 重跑 |
| 13 | 既有紅面共 12 項 | ⚠️ 數字隨環境 | 本機 11 項（差在 G 面 `bash`）；集合相同 |
| 14 | 新增檔 `git check-ignore -v` 無輸出 | ✅ | 8 個路徑皆 exit 1 |
| 15 | 已入本地 commit、未 push | ✅ | API 遠端 main＝`6fdef66`；ahead 2 |
| 16 | 前序 push 報告維持未追蹤 | ✅ | `git status` |
| 17 | 紅線：vendor 本體零改動、版本號不動、未刪語言清單 | ✅ | 11 條 vendor 目錄與 `plugins/`、`marketplace.json` 無 diff；9 份清單大小與 mtime 未變 |

### 0.3 新發現表

| ID | 等級 | 摘要 |
|---|---|---|
| C1 | 建議 | 第 50 段與賬本的三處格式偏差：段頭缺「— 一句話結果」、段內「未 push」狀態快照、S4 行狀態詞不在三詞表內 |
| C2 | 建議 | vendor 條目同步遺漏：`AGENTS.md:30`、`CONTRIBUTING.md:38`、`:48`、`tests/vendored-skills.test.mjs:1`、兩份根 `README.md:31` 的簡介 bullet 仍只寫 mattpocock（根 README 的簡介還漏了 Cocoon-AI） |

## 1. 阻擋

無。

## 2. 應修

無。

## 3. 逐項檢查

### 3.1 項 1 —— A1 用戶級路由

- **逐字一致 ✅**：母本 `subagents/AGENTS.md` 的 HEAD blob 1,688 B（LF），工作樹 1,706 B（18 個 CR），去 CR 後兩者相同。從標題行 `# 子 agent 派发（常驻规则）`（第 5 行）起到文末共 15 行、1,360 B，與 `C:\Users\Ben\.zcode\AGENTS.md`（1,360 B、LF、CR 0、無 BOM、以該標題開頭、以換行結尾）逐位元組相同。
- **自發路由是否生效：⚠️ 未驗。** 該檔 17:31 才建立，本會話上下文裡沒有它，主 agent（本審查）無法自測。
  - **探針結果**：另派一個只讀的 `general-purpose` 子智能體（17:41 派出，約 6 分鐘返回），給一個不點名任何子智能體的小審查請求，並讓它回報上下文裡有哪些 `AGENTS.md`。它自報 `AGENTS_IN_CONTEXT=# AGENTS.md — zcode-plugin` —— **只有倉內那一份，沒有用戶級那份**，於是自己動手審了，沒有派兩軸。這只證明「已在運行的根會話裡，新起的子上下文拿不到新建的用戶級 `AGENTS.md`」；至於宿主是根本不讀 `~/.zcode/AGENTS.md`，還是只在會話啟動時讀，本探針分不清。
  - **定驗法**（也就是 HANDOFF 賬本第 48 段那一行要的驗證）：**新開一個會話**，只說「審一下最近一次提交有沒有問題」，不點名；看主 agent 是否在同一條消息裡並行派 `standards-reviewer` 與 `spec-reviewer`，而不是自己動手。兩個都派了且互不可見 → 生效；只派一個或自己審 → 在該會話問它上下文裡 `AGENTS.md` 的標題行，沒有用戶級那份就說明該路徑不被讀取，要查宿主的用戶級指令文件位置（`zcode-host-internals` 技能裡沒有這條實測記錄）。
- 賬本對賬正確：路由驗證仍是第 48 段那一行（🔴），備註已補「第 50 段已將路由片段落至 `~/.zcode/AGENTS.md`」；A1 本身不是待辦，不入表，正確。

### 3.2 項 2 —— A2 architecture-diagram vendor

| 倉內路徑 | HEAD blob | git blob SHA-1 | 上游（API，`ref=d02a6f2…`） |
|---|---|---|---|
| `skills/architecture-diagram/SKILL.md` | 8,383 B | `1d19a61ef259ae87944baa4147fcfa70b5ce982a` | 同 |
| `skills/architecture-diagram/resources/template.html` | 17,492 B | `9b6a2d923a5ebed423f1ebb3fb22b3318270d9a0` | 同 |
| `docs/upstream/architecture-diagram-generator/LICENSE` | 1,066 B | `a48e990ef73cb9aff2d684f2ca643c343906b7f0` | 同（上游根 `LICENSE`） |

- 三檔工作樹與 HEAD blob 逐位元組相同（皆 LF）。LICENSE 即上游根目錄的 MIT 全文，版權與許可聲明隨倉。
- 上游現行 HEAD 是 `4b9087d55268c79a935105439dbcd37b630fc3f3`（2026-05-13T23:04:16Z，「Add 'Sister skill' section to README」，只動 `README.md`；本審查以 API 核過）；vendored 路徑的最後觸及提交仍是 `d02a6f2`（2026-05-09T02:05:01Z）。所以清單釘在 `d02a6f2` 與上游現狀是同一組內容。
- **登記**：`VENDORED.sha256` 表頭記來源、提交 `d02a6f2df62ac1557496773830d0e90197c952bc`、範圍、三個上游 blob 與「CRLF 正規化後算 sha256」的口徑；三行 sha256（`b9c8cd28…`、`a8dc11b2…`、`0b1631dd…`）經重算與 HEAD blob 一致，與收尾報告的表逐格相同。`README.md` 記上游、版本 1.1、提交（2026-05-09）、三個 blob、LICENSE 與守衛，與前次審查取到的事實相符。
- **技能計數 14**：樹上 `skills/` 恰 14 個目錄（自研 2 + mattpocock 11 + architecture-diagram 1）；「14」出現在 `README.md:117`、`:175`，`README.en.md:117`、`:175`，`skills/README.md:59`，口徑一致；兩份根 README 的技能表列未動（vendor 技能一直在表外的段落裡描述）。
- **守衛有效**（倉外 LF 匯出副本，`tests/vendored-skills.test.mjs`）：

| 變異 | 結果 |
|---|---|
| 不動 | 5/5 過 |
| `SKILL.md` 改一個詞（`Version 1.1`→`1.2`） | 1 條紅 |
| 技能目錄多放一個檔 | 1 條紅 |
| `LICENSE` 改一個字 | 1 條紅 |
| 刪掉 `resources/` | 1 條紅 |
| 還原 | 5/5 過 |

- healthcheck F 面：`✅ architecture-diagram 分发源 = 安装态（.agents/skills/architecture-diagram）`。

### 3.3 項 3 —— A3 HANDOFF 第 50 段與賬本

- **位置**：第 50 段追加在文件末尾（第 1756 行起）。這符合本倉規則：`HANDOFF.md` 文件頭自述「按日期追加的日誌段（新段加在文件末尾）」，根 `AGENTS.md` 也寫「按日期追加的日誌段」。
- **舊段未動**：diff 只有兩個 hunk —— 賬本區（第 16–18 行）與文末追加；沒有改到任何舊段正文。
- **賬本三行**（第 18–20 行）內容與前次審查的 A4／A5 與初審的 S4 原意相符；A2／A3 已由本提交完成，不入表，正確；沒有死行。
- **第 50 段內容**：三個要點各帶提交號（`ac57954`、`1e9af22`、`fd700ed`；`9b2c2d8`、`6fdef66`、`e2cf988`；`c7c2f1e`），事實逐條與前幾輪審查的量測一致（推送後遠端 `6fdef66`／`e2cf988`、CI run `52713140451` success、三檔 blob 與上游全同）。
- **體量閘**：`python ~/.agents/skills/doc-protocol/assets/check-doc-budget.py --root .` → exit 0；`handoff: 1770 行 / 186460 B`、`instructions: 89 行 / 8571 B / 22 条指令`、`ledger: 2329 B / 6 行 / 6 活跃 / 0 死行 / 最长行 382 B`、`violations: []`、`warnings: []`、`malformedHeaders: 0`。
- 格式偏差三處見 C1。

### 3.4 項 4 —— 重跑

| 指令 | 時間 | 結果 | 對報告 |
|---|---|---|---|
| 體量閘 `check-doc-budget.py --root .` | 17:40:34 | exit 0，全部在預算內 | ✅ |
| `node --test tests/*.test.mjs` | 17:40，1,211 ms | 159 條：158 過／1 敗／0 跳，exit 1 | 158／1／0 ✅ |
| 失敗項 | — | `tests/subagents.test.mjs:43`（CRLF 檢出，既有） | ✅ |
| LF 匯出全量 | 17:43 | 159 條：159 過／0敗／0 跳，exit 0 | CI 單測步驟的預期（O3） |
| `node scripts/check-md-links.mjs .` | 17:40 | 87 個全部可達（25 檔），exit 0 | 87／25 ✅ |
| `node scripts/healthcheck.mjs` | 17:41 | FAIL（11 硬失敗）：B 4、F 6、G 1 | 報告 12（O1） |

healthcheck：A 4/4 綠；C 0 ERROR／1 WARN；D ✅ exit 0；F ✅ architecture-diagram、doc-protocol 與四份子智能體，❌ 仍是 codebase-design 3、domain-modeling 3、grilling 1、jtstudio-code-review 9、tdd 3、writing-for-agents 2；G ✅ bash 79 條；H 87/25。與上一輪相比只多了 F 面一條綠，紅面集合不變。

### 3.5 項 5 —— commit 範圍與紅線

- `95509dd`（2026-12-30 17:31:25）：14 檔，+1,016／−10 —— HANDOFF、兩份根 README、`skills/README.md`、`skills/architecture-diagram/` 兩檔、`docs/upstream/architecture-diagram-generator/` 三檔、`tests/vendored-skills.test.mjs`、四份 tasks／review 留存檔。
- 未 push：GitHub API 遠端 main＝`6fdef66fab82729a4b3231313b40346c252a9a87`；本地 `0 2`。待 push 的提交：`c7c2f1e`、`95509dd`。
- vendor／版本號零改動：`git diff --name-only c7c2f1e..HEAD -- plugins/ marketplace.json <11 個 mattpocock 目錄>` 為空；體檢 A 面 4/4 綠。
- 密鑰掃描：密鑰模式 0 命中、金鑰名賦值 0；新增行中的 email 只有 `hello@cocoon-ai.com` ×3（上游作者公開聯絡方式，分別在上游 `SKILL.md` 與留存的前次審查報告裡）。
- 語言清單：安裝態 9 份的大小與 mtime（2026-08-21）未變。

## 4. 回歸檢查

- **意圖重述**（審查者自述）：把前次審查留下的三筆收尾一次結掉 —— 把路由片段落到用戶級、把查實了出處的 architecture-diagram 零改動入倉並登記、補 HANDOFF 日誌段與賬本；然後審過再 push。
- **安全性所繫的一個事實**：「入倉的就是上游原件、落下去的就是母本那一段」—— 三個 blob 與上游 API 值全同、路由段 1,360 B 全同。
- **行為變更摘要**：倉內多一條 vendored 技能與一條守衛測試；根 README／`skills/README.md` 計數與歸屬更新；HANDOFF 多一段與三行賬本；本機用戶級多一份 `AGENTS.md`（新會話起全局生效）。無 hook、命令、插件清單變更。
- **未動區域**：`plugins/`、`marketplace.json`、`scripts/`、其餘 12 條技能、`.agents/archive/`、舊日誌段。
- **範圍蔓延**：無。14 個檔案全部對應收尾任務第 1–4 項。
- **情境分析**：安裝態與配置是有狀態的變更：

| 情境 | 現況 |
|---|---|
| 新會話 | 用戶級 `AGENTS.md` 是否注入、路由是否自發 —— 未驗，見 3.1 |
| 已在運行的會話 | 不會拿到新路由（本會話實測） |
| re-vendor | 重做 `VENDORED.sha256`；守衛會先紅 |
| 有人改了 vendored 檔 | 守衛紅（四種變異已證） |

## 5. 建議與觀察

### 建議

**C1 第 50 段與賬本的三處格式偏差。** 第 50 段是本輪的新段，還可以改。
- 段頭 `## 2026-12-30(第50段)jtstudio-code-review 入仓＋双仓文档对齐＋S6 安装态修复与收尾` 沒有「— 一句話結果」；doc-protocol §五的段頭格式要求結果先行，本檔第 20、48、49 段都帶。體量閘不查這一項（`malformedHeaders: 0`），所以沒攔住。
- 段內「（`c7c2f1e` + 本段提交，未 push）」是狀態快照，push 後即過期；協議要求推送欠賬只看 git。
- 賬本 S4 行的狀態詞「🟡 待拍板」不在三詞表（🔴 待辦／🟡 掛起／⏳ 驗證點）內。語義是「掛起等拍板」。
- 方向：段頭補一句結果（例如「— S6 三項收口：路由已落用戶級、architecture-diagram 已入倉、賬本已對賬；自發路由待新會話驗證」）；「未 push」改成提交號，由下一段或賬本記；S4 行改「🟡 掛起」，觸發線寫「owner 拍板」。

**C2 vendor 條目的同步遺漏。** 倉裡現在有兩個上游來源的 vendored 技能，下面幾處還只寫一個：
- `AGENTS.md:30`「`skills/` 里的上游 skill 零改动（来自 mattpocock/skills 的 11 条）。来源、许可与哈希清单在 `docs/upstream/mattpocock-skills/`…」
- `CONTRIBUTING.md:38`「…含 vendor 自 mattpocock/skills 的 11 条）」、`:48`「mattpocock/skills 那 11 条 skill 的在 `docs/upstream/mattpocock-skills/`」
- `tests/vendored-skills.test.mjs:1` 头注「skills/ 下来自 mattpocock/skills 的 11 条」，而文件末尾已多守一個上游。
- `README.md:31`、`README.en.md:31` 的頂部簡介 bullet 只列 `pbakaus/impeccable` 與 `mattpocock/skills` 兩個 vendor，漏了 Cocoon-AI（詳情節的技能段、目錄樹、許可段都已同步）。
- 方向：指令文件與貢獻指南改成兩個來源並列，指名 `docs/upstream/<上游>/` 目錄與守衛測試，不複述條數（指令文件的數字紀律）；兩份根 README 的簡介 bullet 補上第三個 vendor。`skills/README.md` 已同步，不用動。
- 其中 `AGENTS.md:30` 與 `README.md:31` 兩處，路由探針的子智能體在不知道本審查結論的情況下也各自指出。

### 觀察

- **O1 硬失敗總數隨環境。** 收尾報告 12 項含其環境的 `bash` exit 127；本機 Git Bash 下 11 項。紅面集合相同。
- **O2 本倉 HANDOFF 按日期追加。** 文件頭與根 `AGENTS.md` 都寫「新段加在文件末尾」，與 doc-protocol §五「新段插在賬本緊後方、從新到舊」相反。倉規優先，本段照倉規辦是對的；後果只是「最新一段」在文件末尾，開場協議第三讀要到尾部找。
- **O3 CI 未驗證。** LF 匯出全量 159／159 是對 CI 單測步驟的預測；遠端 CI 只在 push 後跑。上一輪的 `6fdef66` 已是 success（run 52713140451），基線是綠的。
- **O4 提交雜湊不可能自記。** 收尾報告只寫「已入本地 commit」；雜湊以 `git log` 為準：`95509dd`。
- **O5 路由在本會話裡拿不到。** 用戶級 `AGENTS.md` 建立後，本會話（已在運行）的上下文沒有它，本會話新起的子智能體上下文也沒有（3.1 的探針）。宿主是只在會話啟動時讀用戶級指令文件，還是不讀這個路徑，要新會話才能分清。
- **O6 審查者自我的兩處更正。** 取路由段時曾用 `indexOf('# 子 agent 派发')`，命中的是母本第 1 行 HTML 注释裡的引用而不是第 5 行的標題，一度得出「與 HEAD blob 不一致」的假象；同一輪腳本裡 CR 計數寫成了字符串比較。兩處都在同一輪內重算更正，結論以本報告為準。
- **O7 新守衛裡的一段無害重複。** `tests/vendored-skills.test.mjs` 的新測試塊（第 128–133 行）內聯重寫了清單行的解析，沒有復用同檔的 `manifestRows()` —— 後者綁死了 mattpocock 的清單路徑，復用要先加參數。探針指出，價值不高，下次動這個檔案時順手即可。

## 6. 結案與 push 結論

- **S6：可結案。**
  - A1 路由片段已落用戶級，與母本逐字一致；「自發路由在新會話生效」是獨立的驗證點，留在賬本第 48 段那一行，不屬於 S6。
  - A2 architecture-diagram 已零改動入倉並登記，守衛有效。
  - A3 日誌段與賬本已補，體量閘過；格式小偏差見 C1。
- **全部未 push 提交：可 push。** `c7c2f1e`（S6 任務檔與報告）與 `95509dd`（收尾包）皆無阻擋、無應修；基線 CI 為綠，LF 匯出全量單測全過。
- 建議順序：
  1. 可先順手補 C1、C2（都是幾行字，`95509dd` 還沒 push），或 push 後另起一筆。
  2. push 兩個提交（owner 決定）；本報告與本次派工檔留存 commit；推後看一眼 `health` 工作流。
  3. 新開會話做 3.1 的定驗法，結果記回賬本第 48 段那一行。
  4. 賬本裡的 A4／A5／S4 另立任務。
- 未驗證清單：自發路由是否生效（需新會話）；遠端 CI；實作者環境的 `bash` exit 127。
