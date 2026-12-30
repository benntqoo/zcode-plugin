# zcode-plugin「S6 安裝態修復」審查（2026-12-30）

- **Project**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`，`main`，HEAD `c7c2f1e`，ahead 1）
- **審查對象**：
  - commit `c7c2f1e` docs(tasks): record S6 install-state repair task and report（2 檔，+109／−0）—— 任務檔 `tasks/antigravity/261230_1607_s6_install_state_repair.md` 與報告 `…_report.md`
  - 該報告所述的本機安裝態變更（不入 commit）：doc-protocol 重裝、四份子智能體安裝、architecture-diagram 出處查核
- **對照文件**：S6 任務檔、S6 報告；前次審查 `docs/review/ZCODE_REVIEW_261230_plugin_update.md`（S6 原文）與複審 `docs/review/ZCODE_REREVIEW_261230_suggestions_fix.md`；本次派工 `tasks/zcode/261230_1712_review_s6_repair.md`
- **審查方式**：讀 commit diff 與對照文件；對 doc-protocol 四檔、四份子智能體定義做工作樹／HEAD blob／安裝態三方位元組比對（SHA-256 與去 CR 正規化）；重跑 `node --test tests/*.test.mjs`、`node scripts/healthcheck.mjs`；以 GitHub API 取 architecture-diagram 疑似上游的 blob 雜湊與 `LICENSE`，與安裝態做 git blob 雜湊比對；API 核遠端頭與 CI；密鑰掃描；按 `subagents/README.md`「裝完先驗收」並行派發兩個評審子智能體做功能性探針。
- **開工四項**：專案名 `zcode-plugin` ✅、工作目錄 ✅；codegraph MCP 工具已掛載但**本倉不可查**（倉根與上兩級皆無 `.codegraph/`；`D:\Code\JTStudio\_incoming\261230_1541_codegraph_install_report.md` 記載 15:41 裝了 server 1.6.7、未對任何專案 `codegraph init`）；`~/.zcode/agents/` 四份子智能體**已被本會話載入**（Agent 工具新增四種類型）。
- **操作紅線**：未修改程式碼、未 commit、未 push；倉內唯一新增檔是本報告（未追蹤）。取證輸出與下載的上游檔放在倉外暫存目錄，審查結束已刪除。探針派出的兩個子智能體皆為只讀角色。
- **結論**：**`c7c2f1e` 可 push；S6 暫不結案**。阻擋 0、應修 1、建議 4、觀察 6。a（doc-protocol 重裝）與 b（architecture-diagram 只查不改）屬實且可結；c（子智能體）定義已裝、點名可派，但按任務自己引用的 README 口徑差「並入路由片段」一步，且本輪收尾的賬本／日誌段未做。
- **本報告狀態**：未追蹤，待留存 commit

---

## 0. 總覽

### 0.1 派工四項結論

| # | 驗證項 | 判定 | 關鍵證據 |
|---|---|---|---|
| 1 | doc-protocol 安裝態 4 檔與倉內逐檔一致；4 份子智能體在 `~/.zcode/agents` 且與 `subagents/` 一致；排除 README／AGENTS 正確 | ✅ 屬實 | 八檔安裝態與工作樹逐位元組相同、與 HEAD blob 去 CR 後相同；`subagents/README.md:7`、`:25` 明文排除兩份非定義檔 |
| 2 | 重跑核 157／1／0；D 面與 F 面 doc-protocol／子智能體轉綠；既有紅面無新增 | ✅ 屬實 | 17:17 重跑：158 條 157 過／1 敗／0 跳；D 面 exit 0；F 面五條 ✅；紅面集合不變 |
| 3 | architecture-diagram 出處判定（Cocoon AI／MIT／v1.1、缺 LICENSE 全文與上游 URL）；不入倉結論 | ✅ 證據成立、結論正確；「缺口」現可補齊（A2） | 安裝態兩檔的 git blob 雜湊與上游 `Cocoon-AI/architecture-diagram-generator` 現行 blob 40 位全同 |
| 4 | 最新 commit 只含任務檔＋報告、未 push、無密鑰；前序 push 報告未被誤納 | ✅ 屬實 | 2 檔 +109；遠端 main＝`6fdef66`；密鑰模式 0 命中；該報告仍未追蹤 |
| 5 | 分級、結案與 push 裁決 | 見第 6 節 | 應修 1、建議 4、觀察 6 |

### 0.2 實作者聲明核對表

| # | S6 報告聲明 | 判定 | 核對方法 |
|---|---|---|---|
| 1 | doc-protocol 四檔 raw SHA256 與 LF 正規化 SHA256 一致 | ✅ | 重算八個雜湊前 12 碼，與報告表格逐格相同 |
| 2 | 既有 7 個目錄均為實體複製、無 symlink 慣例 | ✅ | `~/.agents/skills/` 下 8 個目錄皆 `drwxr-xr-x`，深度 3 內 0 個符號連結 |
| 3 | 四份子智能體安裝齊全、排除 README／AGENTS、F 面全綠 | ✅（安裝部分） | 位元組比對＋healthcheck F 面；但 README 的安裝口徑還有第二半（A1） |
| 4 | `SKILL.md` 第 10 行記載 Cocoon AI／MIT／Version 1.1；`template.html` 無額外宣告 | ✅ | 讀原檔；關鍵字掃描只命中字體與 CDN 連結 |
| 5 | 本機其他位置無副本；倉內歷史只有本輪提及 | ✅ | 九個候選根皆無（`~/.gemini/config/skills/` 存在但無此技能）；pickaxe 命中 `ac57954`、`1e9af22`、`9b2c2d8`、`6fdef66`、`c7c2f1e` |
| 6 | 授權判定：缺 LICENSE 全文與上游 repo URL | ✅ 對安裝態自身屬實 | 本審查另證：上游可查且位元組相同（3.3） |
| 7 | `node --test` 157 過／1 敗／0 跳 | ✅ | 重跑（17:17:46） |
| 8 | D 面 exit 0（ledger 1473 B／3 行／3 活躍／0 死行／最長行 382 B）；F 面五條轉綠 | ✅ | 重跑，逐字相同 |
| 9 | 既有紅面 12 項未動 | ⚠️ 數字隨環境 | 本機 11 項（差在 G 面 bash）；紅面集合相同、無新增 |
| 10 | 「ZCode 需開新會話才會讀取新增定義」 | ⚠️ 與本會話觀察不完全一致 | 見 B2 |
| 11 | 只提交任務檔與報告、未 push、前序 push 報告不納入 | ✅ | `git show --stat`、API、`git status` |
| 12 | AGENTS.md 寫的安裝位已與實際一致、無需修改 | ✅ | doc-protocol 與四份定義確在 AGENTS.md 所寫路徑 |

### 0.3 新發現表

| ID | 等級 | 摘要 |
|---|---|---|
| A1 | 應修 | S6 第 2 項只做了一半：路由片段未並入任何 AGENTS.md，報告記「完成」 |
| A2 | 建議 | architecture-diagram 出處已查實，vendor 與否由 owner 拍板 |
| A3 | 建議 | 本輪收尾欠 HANDOFF 日誌段與賬本對賬 |
| A4 | 建議 | `.gitattributes` 作為換行符偽影（前次 S8）的根因解法候選 |
| A5 | 建議 | 「倉內有源、本機未裝」仍是靜默跳過；doc-protocol 消失的根因未查 |

## 1. 阻擋

無。

## 2. 應修

**A1 —— 子智能體「只裝定義、未配路由」。** 證據：`subagents/README.md:27`「裝完還要照下一節把路由片段並進你的 AGENTS.md —— 只裝定義不配路由，多數會話仍派 `general-purpose`」，`:35-43` 把路由片段稱為安裝的「第二半」；現況 `~/.zcode/AGENTS.md` 不存在、倉內 `AGENTS.md` 無「子 agent 派發」段，片段只在母本 `subagents/AGENTS.md`。S6 任務第 2 項寫的是「照 subagents/README 安裝方式裝」，報告第 16 行記 ✅ 完成、第 45 行只引了 README 第 27 行的第一句。情境：HANDOFF 賬本第 3 項要驗的「讓主 agent 自發並行派兩軸」在並入前不會過；點名派發則已可用（3.5）。Spec 軸探針獨立得出同一條。方向：owner 選定目標（用戶級 `~/.zcode/AGENTS.md` 全局生效，或某倉根 AGENTS.md 只該倉生效），把母本從 `# 子 agent 派發` 起整段複製過去，再作案頭第 3 項的驗證。這不影響 `c7c2f1e` 可否 push，但結案前要做或由 owner 明確延後。

## 3. 逐項檢查

### 3.1 項 1 —— doc-protocol 四檔與四份子智能體

doc-protocol（`skills/doc-protocol/` ↔ `~/.agents/skills/doc-protocol/`，兩側各 4 檔，無多無缺）：

| 檔 | 工作樹＝安裝態 | CR 數 | HEAD blob | SHA-256 原始／去 CR（前 12 碼） |
|---|---|---|---|---|
| `SKILL.md` | 30,897 B 相同 | 369 | 30,528 B | `c07524ddeaed`／`8bb74facb628` |
| `assets/check-doc-budget.py` | 35,437 B 相同 | 712 | 34,725 B | `4974be1f8723`／`3362c838ec8f` |
| `references/evidence.md` | 19,168 B 相同 | 264 | 18,904 B | `77c8efdfec8a`／`90b9e04efc1c` |
| `references/stock-agent.md` | 12,895 B 相同 | 127 | 12,768 B | `55da4240597c`／`ccd0861ef6b9` |

四檔安裝態去 CR 後皆與 HEAD blob 相同。

四份子智能體（`subagents/` ↔ `~/.zcode/agents/`）：

| 檔 | 工作樹＝安裝態 | HEAD blob | SHA-256 原始／去 CR（前 12 碼） |
|---|---|---|---|
| `implementer.md` | 1,381 B 相同 | 1,350 B | `67cddb886f11`／`9bd3f127f836` |
| `researcher.md` | 1,710 B 相同 | 1,674 B | `cce8106eb5e1`／`4eddb1878940` |
| `spec-reviewer.md` | 1,397 B 相同 | 1,367 B | `8f5bb5ed1fad`／`56490c0e2940` |
| `standards-reviewer.md` | 3,679 B 相同 | 3,635 B | `281d132ffe82`／`8662409106c0` |

- 倉內 `subagents/` 6 檔，安裝態 4 檔；只存在於倉內的是 `AGENTS.md` 與 `README.md`。`subagents/README.md:7`「除本文件與 AGENTS.md 外，這個目錄裡的每個 `.md` 都是一個子智能體」、`:25`「別寫成 `subagents/*.md`」—— 排除正確 ✅。
- 四份定義皆有 `injectAgentsMd: true`，皆無 `model`／`thoughtLevel`／`effort` 行（分發源不釘模型）；安裝態與分發源完全相同，未多出本機設置行。
- 安裝態目錄 mtime 2026-12-30 17:10，四檔 mtime 2026-12-28 18:57（複製保留了來源時間戳）。

### 3.2 項 2 —— 重跑

| 指令 | 時間 | 結果 |
|---|---|---|
| `node --test tests/*.test.mjs` | 17:17:46，1,203 ms | 158 條：157 過／1 敗／0 跳，exit 1 |
| 失敗項 | — | `tests/subagents.test.mjs:43`（CRLF 檢出，既有） |
| 原先跳過的 7 條 | — | 3 條「Python 真源閘…」＋4 條「跨側…」全部轉為通過 |
| `node scripts/healthcheck.mjs` | 17:17:58 | FAIL（11 硬失敗），與修復前本機的 11 項同一集合 |

healthcheck 面別：

| 面 | 結果 |
|---|---|
| A | 4/4 綠 |
| B | ❌ 4：memory-loop 9、skill-forge 10、project-guardrails 12、impeccable 70（既有，純換行符差異） |
| C | 0 ERROR／1 WARN |
| D | ✅ exit 0 —— `ledger: 1473 B / 3 行 / 3 活跃 / 0 死行 / 最长行 382 B`（修復前為「本機未裝 doc-protocol，跳過」） |
| F | ✅ doc-protocol、implementer.md、researcher.md、spec-reviewer.md、standards-reviewer.md 五條「分發源＝安裝態」（修復前皆為跳過）；❌ 6：codebase-design 3、domain-modeling 3、grilling 1、jtstudio-code-review 9、tdd 3、writing-for-agents 2（既有） |
| G | ❌ node --test exit 1；✅ bash 79 條 |
| H | 80 個全部可達（23 檔） |

「既有紅面無新增」✅：轉綠的只有 D 面與 F 面五條；其餘紅面逐項同前。

### 3.3 項 3 —— architecture-diagram 出處

實作者報告的證據覆核：

- `SKILL.md:10`：`> **Version 1.1** · MIT License · Authored by [Cocoon AI](mailto:hello@cocoon-ai.com)` ✅；frontmatter 只有 `name`、`description`，無 `license`／來源欄。
- `resources/template.html`：關鍵字掃描只命中第 7–9 行的字體與 CDN 連結（`html2canvas`、`jspdf`，帶 SRI），無作者／版權／授權宣告 ✅。
- 其他副本：`~/.zcode/skills`、`~/.claude/skills`、`~/.codex/skills`、`~/.cursor/skills`、`~/.gemini/antigravity/skills`、`~/.zcode/cli/skills` 皆不存在；`~/.gemini/config/skills/` 存在但無此技能；`D:\Code\JTStudio` 深度 2 內無同名目錄 ✅。
- 倉內歷史：`git log --all -S "architecture-diagram"` 命中 `ac57954`、`1e9af22`、`9b2c2d8`、`6fdef66`、`c7c2f1e`，全是本輪任務與審查文件 ✅。

本審查補證（GitHub API，17:19，一手來源，皆 HTTP 200）：

| 項 | 上游事實 |
|---|---|
| 倉庫 | `Cocoon-AI/architecture-diagram-generator`，預設分支 `main`，SPDX `MIT` |
| `architecture-diagram/SKILL.md` | blob `1d19a61ef259ae87944baa4147fcfa70b5ce982a`，8,383 B |
| `architecture-diagram/resources/template.html` | blob `9b6a2d923a5ebed423f1ebb3fb22b3318270d9a0`，17,492 B |
| 最後觸及 `architecture-diagram/` 的提交 | `d02a6f2df62ac1557496773830d0e90197c952bc`（2026-05-09T02:05:01Z） |
| 根目錄 `LICENSE` | blob `a48e990ef73cb9aff2d684f2ca643c343906b7f0`，1,066 B，17 行，`Copyright (c) 2025 Cocoon AI`，含完整 MIT 許可聲明 |

- 位元組同一性：安裝態兩檔（皆 0 個 CR）的 git blob 雜湊，經本機計算，與上表兩個 blob **40 位全同**。本機副本就是上游原件，一字節未改。
- 判定：實作者「Cocoon AI／MIT／v1.1、不入倉、不刪除」的結論**正確**——在其當時的證據下，缺上游 URL 與 LICENSE 全文就不該入公開倉。「缺口」現在補齊了，見 A2。

### 3.4 項 4 —— commit 範圍／未 push／密鑰

- `c7c2f1e`（2026-12-30 17:10:59）：`git diff --name-status 6fdef66..c7c2f1e` → `A tasks/antigravity/261230_1607_s6_install_state_repair.md`、`A …_report.md`，+109／−0；不觸 `.agents/`（HANDOFF 最後一次改動仍是 `4de6bf8` 第 49 段）。
- 未 push：GitHub API 遠端 main＝`6fdef66fab82729a4b3231313b40346c252a9a87`（2026-12-30T08:35:48Z）＝本地 `origin/main`；`git rev-list --left-right --count @{u}...HEAD` 為 `0 1`。
- 前序 push 報告未誤納：`tasks/antigravity/261230_1635_archive_rereview_and_push_report.md` 仍未追蹤，且其自述「依任務第 4 點不入倉」；`c7c2f1e` 未帶上它 ✅。
- `git check-ignore -v` 對兩個已入庫檔與本報告路徑皆無輸出（exit 1）。
- 密鑰掃描（commit diff）：密鑰模式 0 命中、金鑰名賦值 0；新增行中的 email 只有 `hello@cocoon-ai.com` ×2 —— 上游作者的公開聯絡方式，作為出處證據引用，非憑證。

### 3.5 功能性探針 —— 兩軸子智能體

按 `subagents/README.md:59-76`「裝完先驗收」執行，結論作為旁證，裁決仍以本審查自己的量測為準。

| 步驟 | 做法 | 結果 |
|---|---|---|
| 第二步：真任務 | 同一條消息並行派 `standards-reviewer` 與 `spec-reviewer`，審 `c7c2f1e` | 兩個皆完成並返回，形態符合定義（分組、帶位置與依據、400 字內） |
| 第一步：工具表 | 續問三行自報 | spec 軸 `TOOLS=Bash, Read, RespondToCoordinator`；standards 軸 `TOOLS=Bash, CompatRead… (Read), CompatRespondToCoordinator…`；兩者 `AGENTSMD=# AGENTS.md — zcode-plugin`、`SKILL=no` |

- 工具表與定義一致：兩個評審角色的 `tools` 皆為 `Read`、`Bash`，加宿主的 `RespondToCoordinator`；AGENTS.md 已注入；無 `Skill` 工具。
- 探針發現的採納情況：spec 軸 1 條（路由片段未並入）→ 採納為 A1；standards 軸 4 條（無日誌段、待辦未入表、狀態快照入文、同一結論重複）→ 前兩條歸入 A3（根因是任務檔限定只入兩檔，實作者照辦），後兩條記為 B6。
- 這是 HANDOFF 賬本第 3 項（驗證子 agent 路由）的一半：**點名派發可用**已證；**自發路由**未配置，見 A1。

## 4. 回歸檢查

- **意圖重述**（審查者自述）：把前次審查點名的三件安裝態欠賬補上 —— doc-protocol 重裝讓體量閘與跨側測試恢復、四份子智能體定義裝進 `~/.zcode/agents/`、查清 architecture-diagram 的出處但不入倉；倉內只留任務檔與報告。
- **安全性所繫的一個事實**：「裝進去的就是倉裡的那一份」—— 八檔以位元組比對證明（3.1）。
- **行為變更摘要**：本機多了 doc-protocol 技能與四個子智能體類型（本會話可見）；體檢 D 面由跳過轉為執行，F 面五條由跳過轉綠；7 條測試由跳過轉為執行並通過。倉內無程式碼、配置、文檔內容變更。
- **未動區域**：`plugins/`、`marketplace.json`、`skills/`、`subagents/`、`scripts/`、`tests/`、`.agents/`、vendor 11 條。
- **範圍蔓延**：無。
- **情境分析**：安裝態是有狀態的變更，走一遍：

| 情境 | 現況 |
|---|---|
| 正常 | 體檢五條轉綠、7 條測試轉跑，已證 |
| 重複安裝（冪等） | 從同一工作樹再複製一次結果相同（位元組比對的對象就是工作樹） |
| 分發源變更後 | 需重新複製；F 面會報紅，已有守衛 |
| 安裝態目錄被整體重建 | 12-30 14:58–15:05 發生過一次，體檢只打 ⏭️ 不報紅 —— A5 |
| 子智能體可見時機 | 既有對話下一輪即可見，無需新開對話 —— B2 |

## 5. 建議與觀察

### 建議

**A2 architecture-diagram：出處已查實，待 owner 拍板。** 上游倉、提交、兩檔 blob、MIT `LICENSE` 全文都已在 3.3 列出。兩面：入倉 → 換機器可用、F 面可比對，照 `docs/upstream/mattpocock-skills/` 的做法登記來源／許可／雜湊清單，並隨附版權與許可聲明；不入倉 → 維持本機專有，現狀不變。方向：無論入不入，把上游 URL 與提交號記到一處（賬本或來源說明），下次不必再查。

**A3 本輪收尾欠賬。** S6 任務檔限定「倉內只入任務檔與報告」，實作者照辦，所以 HANDOFF 仍止於第 49 段、賬本 3 行裡沒有本輪的任何一項；報告第五節與正文裡的待辦（開新會話驗證、vendor 決定、既有紅面、`.gitattributes`）只在正文。方向：下一次收尾動作補日誌段（做了什麼＋證據＋提交號），並把 A1、A2、A4、A5 入賬本。

**A4 `.gitattributes` 作為換行符偽影的根因解法候選。** 實作者報告第 96 行提出 `* text=auto eol=lf`。本審查贊成另立任務評估：它能同時消掉 B 面四項與 F 面四項的純 CRLF 差異、以及 `tests/subagents.test.mjs:43` 在 Windows 的恆紅。代價：一次性的工作樹重正規化（`git add --renormalize .` 後重新檢出），以及日後安裝態複製出來的就是 LF 版。是否採納由 owner 定。

**A5 「倉內有源、本機未裝」仍是靜默跳過。** doc-protocol 為何在 12-01 之後從安裝態消失，本輪沒有查；體檢 F 面與 D 面對這種缺席只打 ⏭️、不計硬失敗，今天若不是審查順跑 healthcheck 就不會被發現。方向：小任務評估讓「自研技能倉內有源、本機未裝」報 warning 或失敗；至少在賬本記一條重開觸發線。

### 觀察

- **B1 安裝態是 CRLF 版。** 八檔安裝態與 autocrlf 工作樹逐位元組相同，帶 CR（doc-protocol 四檔 369／712／264／127 個；四份定義 31／36／30／44 個），與 HEAD blob 去 CR 後相同。對 Python 與 Markdown 無功能影響，D 面與跨側測試均過；若採 A4，重裝即為 LF。
- **B2 可見時機。** 四份定義裝於 17:10:15，本對話（用戶未新開）的下一輪 Agent 工具即列出四種類型；doc-protocol 技能同時出現在技能清單。`subagents/README.md:14`、`:27` 寫「會話啟動時讀取／裝完開新會話」，S6 報告沿用。宿主是否在對話恢復時重讀定義，本審查無法區分，僅記錄現象。
- **B3 工具名暴露不一致。** 同一宿主下，spec 軸自報的工具有乾淨名，standards 軸看到的 `Read` 與 `RespondToCoordinator` 帶 `Compat…` 前綴。功能相同，僅記錄。
- **B4 硬失敗總數隨環境。** 報告 12 項含其環境的 `bash` exit 127；本機 Git Bash 下 11 項。紅面集合相同。
- **B5 前序事項已結。** `6fdef66` 的 `health` 工作流為 success（run 52713140451，2026-12-30T08:36:04Z 起），結掉前次複審 R4 的「推後核 CI」；minimax 遠端 master＝`e2cf988`。
- **B6 報告文風。** 同一結論重複出現（四份子智能體的 F 面結論寫了四遍）；「未 push」等狀態寫進時點報告 —— 與本倉既有審查／任務報告的留檔口徑一致（owner 已接受），僅記錄。

## 6. 結案與 push 結論

- **`c7c2f1e`：可 push。** 純記錄、兩檔、無密鑰、未被忽略；內容屬實，僅第 2 項「完成」措辭高估（A1）與硬失敗總數隨環境（B4）兩處。
- **S6：暫不結案。**
  - a（doc-protocol 重裝）✅ 可結：四檔一致、D 面恢復、7 條測試轉跑。
  - b（architecture-diagram 只查不改）✅ 可結：判定正確；後續決定見 A2。
  - c（子智能體）⏳：定義已裝、點名可派已證；按 README 口徑還差並入路由片段（A1）。
- 建議順序：
  1. push `c7c2f1e`（owner 決定）；本報告與本次派工檔留存 commit。
  2. A1：選定目標並把路由片段從母本複製進 AGENTS.md，然後做 HANDOFF 賬本第 3 項的驗證。
  3. A3：補日誌段與賬本對賬，A2、A4、A5 入表。
  4. 之後再結 S6。
- 未驗證清單：實作者環境的 `bash` exit 127（本機可跑，79/79 過）；宿主在對話恢復時是否重讀子智能體定義（B2）；doc-protocol 消失的根因（A5）。
