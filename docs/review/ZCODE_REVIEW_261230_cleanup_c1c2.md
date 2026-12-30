# zcode-plugin「清理包＋C1／C2」審查（2026-12-30）

- **Project**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`，`main`，HEAD `70a4943`，ahead 3）
- **審查對象**：
  - commit `70a4943` docs: apply C1/C2 fixes and archive s6 closeout review & junction migration reports（12 檔，+357／−10，18:57:01）
  - 與該提交配套的本機變更（不入 commit）：全局 `C:\Users\Ben\.zcode\AGENTS.md`（5,024 B → 4,980 B，兩行）；`~/.zcode/skills/` 移走 `doc-protocol` 舊份
- **對照文件**：`tasks/antigravity/261230_1855_cleanup_c1c2.md` 與其 `_report.md`；前次審查 `docs/review/ZCODE_REVIEW_261230_s6_closeout.md`（C1、C2 的出處）；`tasks/antigravity/261230_1756_junction_migration.md` 與其 `_report.md`；本次派工 `tasks/zcode/261230_1858_review_cleanup_c1c2.md`
- **審查方式**：讀 6 個修改檔的全量 diff 與 6 個新增檔；全局 `AGENTS.md` 與 `.bak_261230` 做 `diff`、`file`；母本路由段（`subagents/AGENTS.md` 第 5 行起）與全局檔同段 `diff`；兩個技能根 `ls`；回收桶用 Shell API 讀原路徑、條目數與 `SKILL.md` 大小；F、B 兩面每個紅檔做三種位元組比對（工作樹對安裝態、去 CR 後、HEAD blob 對安裝態）；重跑 `node --test`（工作樹，另在關掉換行轉換的倉外匯出副本）、`check-md-links`、`check-doc-budget.py`、`healthcheck`；`git ls-remote` 核遠端頭；密鑰掃描（只數關鍵詞，不取值）；同一條消息並行派 `standards-reviewer` 與 `spec-reviewer`，結論由主審裁決。
- **開工三項**：專案名 `zcode-plugin` ✅、工作目錄 ✅、全局 `~/.zcode/AGENTS.md` 已載入 ✅（本會話啟動晚於該檔建立；載入的是 18:56 清理前的版本）。
- **操作紅線**：未修改程式碼、未 commit、未 push；倉內唯一新增檔是本報告（未追蹤，`git check-ignore -v --no-index` 無輸出）。取證用的匯出副本放倉外暫存目錄，兩次都已刪除。Python 以 `-B` 執行，不寫 `.pyc`。兩個子智能體受只讀約束。
- **結論**：**可送審**。阻擋 0、應修 1、建議 3、觀察 7。七個驗證項逐一屬實；應修的那條在提交之外（全局路由與母本分叉），三個提交本身可 push。
- **本報告狀態**：未追蹤，待留存 commit

---

## 0. 總覽

### 0.1 派工七項結論

| # | 驗證項 | 判定 | 關鍵證據 |
|---|---|---|---|
| 1 | 舊 `doc-protocol` 已回收、`~/.agents` 單份、其餘 7 條保留 | ✅ | `~/.zcode/skills/` 剩 7 個目錄（mtime 12-21 06:51 未變）；回收桶裡有 `doc-protocol`，原路徑 `C:\Users\Ben\.zcode\skills`，3 個條目，`SKILL.md` 30,528 B（舊版大小）；`~/.agents/skills/` 8 條，含 `doc-protocol` 30,897 B |
| 2 | 全局 AGENTS 路徑與路由對齊、備份存在 | ✅ 兩行如票；與母本分叉見 D1 | `diff` 只有第 3、89 兩行；`.bak_261230` 5,024 B（17:58）。母本 `subagents/AGENTS.md:10` 仍寫 `code-review` skill，與全局第 89 行逐字不同 |
| 3 | C1 三處 | ✅ | `.agents/HANDOFF.md:20`（🟡 挂起＋觸發=擁有者拍板）、`:1756`（段頭補結果句）、`:1764`（「未 push」改成提交號） |
| 4 | C2 六處兩上游 | ✅ 六處全改；倉裡還剩一處同類（S1） | `AGENTS.md:30-31`、`CONTRIBUTING.md:38`、`:48`、`README.md:31`、`README.en.md:31`、`tests/vendored-skills.test.mjs:1`；指令文件裡已無條數 |
| 5 | 留存文件入 commit、push 報告未入 | ✅ | 6 個新增檔全在 `70a4943`；`261230_1635_archive_rereview_and_push_report.md` 在任何提交裡都查不到，仍未追蹤 |
| 6 | 重跑核 158／1／0、87／26、紅面成因 | ✅ | 19:09 重跑 159 條 158／1／0；87 個連結／26 檔；紅面本機 15（實作者環境 16，差在它的 `bash` exit 127）；新增 4 條的 8 個檔，安裝態與 HEAD blob 逐位元組相同 |
| 7 | ahead、未 push、無密鑰、vendor 零改、版本未動 | ✅ | 遠端 `main` = `6fdef66`（`ls-remote`），本地 ahead 3；密鑰關鍵詞 0 命中；`70a4943` 不觸碰 `skills/`、`docs/upstream/`、`plugins/`、`marketplace.json`；A 面 4/4 |

### 0.2 實作者聲明核對表

| # | 清理報告聲明 | 判定 | 核對方法 |
|---|---|---|---|
| 1 | `doc-protocol` 舊份移入回收桶 | ✅ | 原路徑已不存在；回收桶有同名項，原路徑與 `SKILL.md` 大小都對得上舊份 |
| 2 | 其餘 7 個專屬 skill 保留 | ✅ | `ls`：7 個目錄、mtime 未變 |
| 3 | 全局 AGENTS 先備份 `.bak_261230` | ✅ | 5,024 B、17:58；與遷移報告記的合併輸出 5,024 B 一致 |
| 4 | 第 3 行路徑改為 `D:\Code\JTStudio\zcode-plugin` | ✅ | `diff`；`D:\Code` 下已無 `zcode-plugin` 條目 |
| 5 | 第 89 行路由對齊為 `jtstudio-code-review` 主審 | ✅ 改法如聲明 | `diff` 只有這一行；位元組差 −53 |
| 6 | C1 ①②③ | ✅ | 三處逐一讀原文（3.3） |
| 7 | C2 六處改兩上游 | ✅ | 六處逐一讀 diff（3.4） |
| 8 | 留存文件入 commit、push 報告維持未追蹤 | ✅ | `git show --name-status`、`git log --all`、`git status` |
| 9 | `node --test` 158／1／0 | ✅ | 19:09:40 重跑；唯一失敗 `tests/subagents.test.mjs:43`，斷言在 `:50` |
| 10 | `check-md-links` 87／26 | ✅ | 重跑 |
| 11 | `check-doc-budget.py` exit 0 及各項數字 | ✅ | 直跑，數字逐項相同 |
| 12 | healthcheck A 4/4、C 0/1、D exit 0、F 的 doc-protocol 與 architecture-diagram 及四份子智能體綠 | ✅ | 重跑 |
| 13 | 紅面共 16 項（B 4、G 2、F 10），新增 4 條是 CRLF 偽差異 | ✅ 成因屬實；總數隨環境 | 本機 15（B 4、G 1、F 10）；8 個檔做三種位元組比對（3.6） |
| 14 | 新增檔 `git check-ignore -v` 無輸出 | ✅ | 加 `--no-index` 對 6 個新增檔皆無輸出（不加時已追蹤檔一律不報，測不到東西） |
| 15 | 已入本地 commit、未 push | ✅ | `ls-remote` 遠端 `main` = `6fdef66`；ahead 3 |
| 16 | 紅線：vendor 零改、版本未動、9 份語言清單未刪、未 push | ✅ | 檔案清單、A 面、F 面「僅安裝態有」9 項 |

### 0.3 新發現表

| ID | 等級 | 摘要 |
|---|---|---|
| D1 | 應修 | 路由修正只改了安裝態；母本 `subagents/AGENTS.md:10` 與其 README 沒回流，兩邊逐字分叉，沒有守衛 |
| S1 | 建議 | C2 同類殘留：`CONTRIBUTING.md:87-88` 仍是「那 11 條」單上游；`AGENTS.md:31` 把引用清單守衛寫成兩上游共守 |
| S2 | 建議 | HANDOFF 與 MEMORY 沒跟上：沒有 junction 遷移記錄、`70a4943` 沒有錨點、`MEMORY.md:21`「`~/.zcode/skills/` 是空目錄」已不成立 |
| S3 | 建議 | 補一條守衛：同名 skill 同時出現在兩個技能根即報紅 |
| O1 | 觀察 | 紅面總數 16 對 15 對 11 的差都來自環境與遷移，紅面集合已逐項解釋 |
| O2 | 觀察 | F 面有一個真差異被「CRLF 偽紅」的說法蓋住：安裝態 `tdd/SKILL.md:38` 被本地改成指向 `jtstudio-code-review` |
| O3 | 觀察 | healthcheck G 面按 TAP 解析計數，Node v24.15.0 在這裡輸出的是另一種格式，所以顯示「通過 ? / 失敗 ?」 |
| O4 | 觀察 | `docs/review/` 與 `docs/reviews/` 並存；`AGENTS.md:88`、`CONTRIBUTING.md:26` 只認後者，今天起的審查報告都在前者 |
| O5 | 觀察 | 本會話是帳本第 17 行「路由在新會話生效」的一個數據點，但帶兩個混雜因素 |
| O6 | 觀察 | 審查者本輪三處自我更正 |
| O7 | 觀察 | 遠端 CI 本輪未查（`gh` 不在這個 shell 的 PATH 裡） |

### 0.4 兩軸子智能體結論的採納

| 來源 | 子智能體的發現 | 主審處置 |
|---|---|---|
| Standards | 路由片段繞過母本直接改安裝態 | 採納為 D1。它建議「push 前還原全局第 89 行」；主審改為二選一，因為還原會撤掉任務票要的那句話 |
| Standards | `AGENTS.md:31` 把引用清單守衛寫成兩上游共守 | 核對測試原始碼後採納，併入 S1 |
| Standards | 清理與 junction 遷移沒進日誌 | 核對（HANDOFF 全文「junction」0 命中）後採納為 S2，並補上 `MEMORY.md:21` |
| Standards | 報告落在 `docs/review/`，規範寫的是 `docs/reviews/` | 核對兩處規範行後採納為 O4（既有漂移，不是本提交引入） |
| Standards | C2 的修法仍是六處各寫一遍上游名 | 屬取捨，記在 3.4，不列發現 |
| Spec | `CONTRIBUTING.md:87-88` 殘留條數與單上游 | 採納為 S1 |
| Spec | 母本未動，逐字已分叉 | 與 D1 同一件事，合併 |
| Spec | 其餘只寫 mattpocock 的地方屬專屬指針，不算第七處 | 採納 |

## 1. 阻擋

無。

## 2. 應修

**D1 路由修正沒有回流母本，分發源與安裝態分叉。**

- **量測**：母本 `subagents/AGENTS.md` 第 5 行起的路由段 1,360 B；全局 `C:\Users\Ben\.zcode\AGENTS.md` 第 84 行起的同段 1,307 B（尾段實量 1,270 B，加標題行 37 B）。`diff` 只差段內第 6 行（全局文件第 89 行）：
  - 母本：`（`code-review` skill，或任何「审这段 diff / 这次改动」的请求；JTStudio 流程改用 `jtstudio-code-review` 作主审裁决，两轴子 agent 作并行辅助）`
  - 全局：`（`jtstudio-code-review` 主审，或任何「审这段 diff / 这次改动」的请求；两轴子 agent 作并行辅助）`
- **為什麼算應修**：
  1. 違反母本自述的程序。`subagents/AGENTS.md:3`：「改路由先改本文件，再同步到各机器的 AGENTS.md」；`subagents/README.md:43`：「改动先落这个母本文件，再同步到各机器 —— 别两处各改各的」。
  2. 上一輪 A1 的驗收口徑是「與母本路由段逐位元組相同」，這次改完不再成立；而倉裡沒有任何測試或體檢面比對這一段（`git grep` 只命中 skill-forge 的說明文字）。
  3. 回退路徑不是假設。任務票要修的那句話，源頭就是母本：今天的 junction 遷移任務 `261230_1756_junction_migration.md:10` 明寫「路由段更新為倉內 subagents/AGENTS.md 現行版」，17:58 才從母本覆蓋過一次全局檔。往後照 `subagents/README.md:41-43` 重同步，或再做一次同類遷移，第 89 行就退回 `code-review` 寫法。
  4. 任務票自己的驗收語「（與倉內 subagents/AGENTS.md 一致）」逐字不成立。
- **它不是功能問題**：`subagents/README.md:44-45` 寫明「没装它们片段也能用」；本會話載入的是舊寫法，仍然並行派了兩軸（O5，有混雜因素）。
- **方向（二選一，都是幾行）**：
  - A. 保留任務票的意圖：先改母本 `subagents/AGENTS.md:10` 成全局現行寫法，同步 `subagents/README.md:44-45`、`:81-83`（這三處還以 `code-review` 為預設），再核一次兩段逐字相同。倉內 `subagents/README.md:80` 與根 `README.md:131` 本來就把 `jtstudio-code-review` 定為主審、JTStudio 流程不裝 `code-review`；母本第 10 行是唯一還把 `code-review` 當預設的地方。
  - B. 以母本為準：把全局第 89 行還原成母本原文。
  - 主審傾向 A，它同時滿足任務票的意圖與倉規；B 會把票要求的那句話撤掉。
- **何時修**：D1 在三個提交之外，不改變它們能不能 push。可以先補一筆小提交再 push，也可以先 push 再補。

## 3. 逐項檢查

### 3.1 項 1 —— 技能根清理

- `~/.zcode/skills/` 現有 7 個目錄：`agent-reach`、`diagnosing-bugs`、`karpathy-skill`、`prototype`、`research`、`ui-ux-pro-max`、`wizard`，mtime 均為 2026-12-21 06:51；上層目錄 mtime 18:56，是移走 `doc-protocol` 那一下。
- 回收桶（Shell API）：項名 `doc-protocol`，原路徑 `C:\Users\Ben\.zcode\skills`，3 個條目，`SKILL.md` 30,528 B。與開工診斷時量到的舊份大小相同（現行版 30,897 B）。刪除日期屬性為空，時間以上層目錄 mtime 為準。
- `~/.agents/skills/` 8 條；`doc-protocol/SKILL.md` 30,897 B（12-28 18:57）；`assets/` 下只有 `check-doc-budget.py`，沒有 `__pycache__`。
- 舊份從哪來：是遷移帶回來的，不是記憶寫錯。`261230_1756_junction_migration_report.md:28` 記「Cache 獨有併入：`skills/` 60 檔，完整保留 8 個目錄」。舊 cache 裡一直有 12-04 那份，17:58 併進了 home。
- 體檢 F 面：`✅ doc-protocol 分发源 = 安装态（.agents/skills/doc-protocol）`。
- 未驗：新會話的技能清單是否只剩一條。本會話的清單是啟動時的快照，仍列著已移走的那條。

### 3.2 項 2 —— 全局 AGENTS.md

- 備份：`C:\Users\Ben\.zcode\AGENTS.md.bak_261230`，5,024 B，17:58。
- 改動：`diff` 恰兩行。第 3 行 +9 B，第 89 行 −53 B，合計 −44 B，與檔案大小差吻合。兩檔 `file` 都報 `Unicode text, UTF-8 text`（LF、無 BOM），換行與編碼未變。
- 第 3 行 ✅。第 89 行的改法如票；與母本的關係見 D1。

### 3.3 項 3 —— C1 三處

| 處 | 位置 | 現況 | 判定 |
|---|---|---|---|
| ① 段頭補一句話結果 | `.agents/HANDOFF.md:1756` | `— 双仓已对齐并推送，S6 路由/vendor/账本收尾就绪` | ✅ 屬實。「雙倉推送」有段內提交號佐證：`zcode-plugin` `origin/main` = `6fdef66`，本審查 `ls-remote` 復核；`minimax-code-plugin` `origin/master` = `e2cf988`，未直連核。「收尾就緒」沒提路由在新會話未驗，那一項在帳本第 17 行 |
| ② 去掉「未 push」快照 | `:1764` | `（c7c2f1e、95509dd 及本轮清理提交）` | ✅ 段內已無「未 push」。提交號不可能自記（上輪 O4）；「本輪清理提交」是時間相對詞，下一段補 `70a4943`（S2） |
| ③ S4 狀態詞 | `:20` | `🟡 挂起`，下一步欄首「触发=拥有者拍板（…）」 | ✅ 合 doc-protocol `SKILL.md:118`（挂起必須寫重開觸發線） |

體量閘：`ledger: 2354 B / 6 行 / 6 活跃 / 0 死行 / 最长行 382 B`，`malformedHeaders: 0`。

### 3.4 項 4 —— C2 六處

| 位置 | 現況 | 判定 |
|---|---|---|
| `AGENTS.md:30-31` | 兩上游並列；指向 `docs/upstream/<upstream>/` 與 `tests/vendored-skills.test.mjs`；「11 條」已去 | ✅ |
| `CONTRIBUTING.md:38` | 「含 vendor 自 mattpocock/skills 與 Cocoon-AI/architecture-diagram-generator 兩上游」 | ✅ |
| `CONTRIBUTING.md:48` | 兩上游、指向 `docs/upstream/<upstream>/` 與守衛測試 | ✅ |
| `README.md:31`、`README.en.md:31` | 簡介 bullet 補上第二上游，指向 `docs/upstream/` | ✅ |
| `tests/vendored-skills.test.mjs:1` | 頭注寫兩上游 | ✅ |

- **殘留（S1）**：`CONTRIBUTING.md:87-88`「实例是 `skills/` 下那 11 条（说明在 `docs/upstream/mattpocock-skills/README.md`）」。上輪 C2 清單沒列到，所以這次沒改。作為「移植實例」的指針它沒錯，但讀起來像 `skills/` 只有那 11 條，而且在貢獻指南裡複述了條數。
- **精度（S1）**：`AGENTS.md:31` 寫「由 `tests/vendored-skills.test.mjs` 守文件哈希与「对没搬 skill 的引用清单」」。引用清單那道守衛只跑 mattpocock 那 11 條（`tests/vendored-skills.test.mjs:29-32`、`:82-105`）；architecture-diagram 只守文件集與哈希（`:130-143`）。
- **其餘只寫 mattpocock 的地方不算漏改**：`README.md:131`、`:212`（`README.en.md` 同行）、`subagents/README.md:220`、`.zcode/skills/upstream-skill-port/SKILL.md:13-15`，都是 mattpocock 專屬的詳情或實例指針。
- **取捨**：兩個上游名稱現在抄在六處，任務票要的就是這樣。另一種寫法是只留 `docs/upstream/` 與守衛測試兩個指針，少五處要同步的地方，代價是讀者多點一下才知道上游是誰。

### 3.5 項 5 —— 留存

- 在 `70a4943` 裡的 6 個新增檔：`docs/review/ZCODE_REVIEW_261230_s6_closeout.md`、`tasks/zcode/261230_1735_review_s6_closeout.md`、`tasks/antigravity/261230_1756_junction_migration.md`、`…_report.md`、`tasks/antigravity/261230_1855_cleanup_c1c2.md`、`…_report.md`。
- push 報告 `tasks/antigravity/261230_1635_archive_rereview_and_push_report.md`：`git log --all` 無輸出；`git status` 為 `??`。
- 內容相同的檔案（按 blob 雜湊分組）只有一組：`plugins/memory-loop/hooks/lib/io.mjs` 與 `plugins/project-guardrails/hooks/lib/io.mjs`。這是有意的自包含拷貝，本提交未動。

### 3.6 項 6 —— 重跑與紅面成因

| 指令 | 時間 | 結果 | 對報告 |
|---|---|---|---|
| `node --test tests/*.test.mjs`（工作樹，Node v24.15.0） | 19:09:40 | 159 條：158 過／1 敗／0 跳，1,170.7 ms，exit 1 | ✅ |
| 失敗項 | — | `tests/subagents.test.mjs:43`，斷言在 `:50`「implementer：仓库里的文件应当是 LF」 | ✅ 既有 |
| 倉外 LF 匯出全量（`git -c core.autocrlf=false -c core.eol=lf archive HEAD`，先量匯出檔 CR = 0） | 19:12:49 | 159 條：159 過／0 敗／0 跳，1,204.6 ms，exit 0 | CI 單測步驟的預期 |
| `node scripts/check-md-links.mjs .` | 19:04:38 | 87 個全部可達（26 檔），exit 0 | ✅（上輪 25 檔，多的 1 檔是留存的上輪報告） |
| `python -B ~/.agents/skills/doc-protocol/assets/check-doc-budget.py --root .` | 19:04:38 | exit 0；handoff 1770 行／186,560 B；instructions 89 行／8,605 B／22 條；ledger 2354 B／6 行／6 活躍／0 死行／最長行 382 B；violations、warnings 皆空 | ✅ 逐項相同 |
| `node scripts/healthcheck.mjs` | 19:04:38–19:04:49 | FAIL（15 硬失敗）：B 4、F 10、G 1；A 4/4、C 0 ERROR／1 WARN、D exit 0、bash 79 條、H 87／26 | 報告 16（O1） |

紅面成因：

| 面 | 紅項 | 成因（本審查實測） |
|---|---|---|
| B | 4 個插件，共 101 個檔有差異 | 全部只差 CR：memory-loop 9／9、skill-forge 10／10、project-guardrails 12／12、impeccable 70 個只差 CR＋1 個相同；「CR 以外有差」0 個。安裝快取是 LF，工作樹是 CRLF（`core.autocrlf=true`），即賬本 A4/S8 的既有根因 |
| F 新增 4 | diagnosing-bugs 2 檔、prototype 3、research 1、wizard 2 | **偽差異屬實**：8 檔逐一「工作樹 ≠ 安裝態、去 CR 後相同、HEAD blob = 安裝態」。例：`research/SKILL.md` 工作樹 844 B（CR 12）、安裝態 832 B（CR 0）。新出現的原因是這 4 條裝在 `~/.zcode/skills/`，遷移把該目錄併回來後體檢才看得到 |
| F 既有 6 | 12 個檔＋jtstudio-code-review 9 個 | 11 檔同樣只差 CR；`tdd/SKILL.md` 是真差異（O2）；jtstudio-code-review 的 9 份語言清單是「僅安裝態有」，有意保留 |
| G | `node --test` | 即上面的 CRLF 失敗；計數顯示「?」見 O3 |
| G（僅實作者環境） | bash 套件 | exit 127；本機 Git Bash 79 條全過。上輪 O1 已記的環境差，所以報告是 16、本機是 15 |

### 3.7 項 7 —— 提交範圍與紅線

- **未 push**：`git ls-remote origin refs/heads/main` = `6fdef66fab82729a4b3231313b40346c252a9a87`；本地 ahead 3、behind 0。待 push：`c7c2f1e`、`95509dd`、`70a4943`。
- **vendor 零改**：`70a4943` 的 12 個路徑裡沒有 `skills/`、`docs/upstream/`、`plugins/`；守衛測試本輪全過。前兩筆由上輪審查驗過。
- **版本未動**：`70a4943` 不碰任何 `plugin.json` 與 `marketplace.json`；兩份根 README 各只動第 31 行，版本表未動；A 面 4/4。
- **語言清單**：安裝態 `jtstudio-code-review` 仍有 9 份。
- **密鑰**：三個提交的新增行裡，密鑰樣式（金鑰名賦值、私鑰區塊、常見供應商前綴）與 URL 內嵌憑證兩種掃描都是 0 命中。

## 4. 回歸檢查

- **意圖重述**：把上輪審查留下的兩條建議（C1 賬本與日誌段格式、C2 vendor 來源寫成兩上游）落掉，順手修掉全局 AGENTS 的失效路徑與路由文字、清掉遷移帶回來的舊 `doc-protocol`，再把上一輪的審查、遷移、任務文件歸檔進 commit，等審過再 push。
- **安全性所繫的一個事實**：「移走的是舊份，留下的是現行份」。回收桶裡那份 `SKILL.md` 30,528 B，現行份 30,897 B；體檢 F 面報現行份與分發源相同。
- **行為變更摘要**：倉內 6 個檔案的文字（指令文件、貢獻指南、雙語 README、測試頭注、賬本一行與第 50 段兩處）＋6 份留存檔；本機全局 AGENTS 兩行、技能根少一份舊拷貝。沒有 hook、命令、插件清單、vendored 內容的變更。
- **未動區域**：`plugins/`、`marketplace.json`、`scripts/`、`skills/`、`docs/upstream/`、`.agents/archive/`、第 1–49 段正文。
- **範圍蔓延**：無。12 個檔案都對應任務票四節。
- **情境分析**（技能根與全局指令是有狀態的變更）：

| 情境 | 現況 |
|---|---|
| 新會話的技能清單 | 預期只剩 `.agents/skills/doc-protocol` 一條；本會話驗不了（清單是啟動時快照） |
| 已在運行的會話 | 清單裡那條舊 `doc-protocol` 現在調用會讀不到檔案；只影響清理前就開著的會話，重開即消 |
| 照 `subagents/README.md:41-43` 從母本重同步路由 | 全局第 89 行退回 `code-review` 寫法（D1） |
| 再做一次 junction 遷移那類合併 | 同上：遷移任務明寫路由段取母本現行版 |
| 用 `.zcode_old_261230` 回滾，或從回收桶還原 | 舊 `doc-protocol` 回到 `~/.zcode/skills/`，雙份重現；沒有體檢面會報（S3） |
| push 後 CI | 單測步驟預期 159／159（LF 匯出實測）；連結 87／26；遠端 CI 本輪未查（O7） |
| 賬本 A4/S8 落地之後 | F 面 19 個只差 CR 的檔轉綠；`tdd/SKILL.md` 仍紅（O2）；jtstudio-code-review 的 9 份仍紅（有意保留） |

## 5. 建議與觀察

### 建議

**S1 C2 的同類殘留與一句話的精度。**
- `CONTRIBUTING.md:87-88` 仍是「实例是 `skills/` 下那 11 条（说明在 `docs/upstream/mattpocock-skills/README.md`）」。方向：寫成實例之一（例如「實例之一是 mattpocock 那批」）或去掉條數，說明指向 `docs/upstream/`。
- `AGENTS.md:31`「守文件哈希与「对没搬 skill 的引用清单」」。方向：點明引用清單那道守衛只管 mattpocock，architecture-diagram 只守文件集與哈希。

**S2 HANDOFF 與 MEMORY 沒跟上這兩件事。**
- `.agents/HANDOFF.md` 全文「junction」0 命中、「70a4943」0 命中；`:1764` 的「及本轮清理提交」既沒有提交號也沒有報告指針。紅面 12 → 16 的成因只留在 `tasks/antigravity/261230_1855_cleanup_c1c2_report.md:30`。依據是 doc-protocol `SKILL.md:71`（日誌段寫「結果＋證據＋提交號」）。
- `.agents/memory/MEMORY.md:21`「本机技能只装在 `~/.agents/skills/`……后者是空目录」自 17:58 起不成立：現有 7 條專屬 skill 在 `~/.zcode/skills/`，而且 `~/.zcode` 本身是指向 `D:\IDE\zcode-cache\.zcode` 的 junction。這條在本輪開工診斷裡就把人帶偏了一次。
- 方向：下一段記 junction 遷移結果、清理提交 `70a4943`、雙份再現的來源與紅面變化；`MEMORY.md:21` 當場改。

**S3 補一條「兩個技能根同名」的守衛。**
- 沒有任何體檢面或單測檢查同名 skill 同時出現在 `~/.zcode/skills/` 與 `~/.agents/skills/`；F 面只比分發源對單一安裝位。
- 回流的現成路徑有兩條：回收桶裡那份可還原；`D:\IDE\zcode-cache\.zcode_old_261230\skills\` 8 條俱全，照遷移報告第四節用它回滾就會把舊 `doc-protocol` 帶回來。
- 全局 AGENTS 鐵律一節寫過這種症狀：「文件在、行為不變」。
- 方向：體檢加一小項（技能根之間同名即紅），可與賬本 A5 那條（有源未裝、靜默跳過）併成一張票。

### 觀察

- **O1 紅面總數隨環境，集合已逐項解釋。** 實作者 16、本機 15、上輪 11。15 對 16 差在實作者環境的 `bash` exit 127；11 對 15 差在 F 面新增 4 條（3.6）。
- **O2 F 面有一個真差異。** 安裝態 `~/.agents/skills/tdd/SKILL.md:38` 寫的是「see the `jtstudio-code-review` skill」，倉裡 HEAD blob 是「see the `code-review` skill」；去 CR 後安裝態 3,638 B、倉內 3,629 B。是有意的本地改寫，但 vendored 文件不能回流，所以這一條會一直紅。A4/S8 做完後它是 F 面唯一一條真紅。
- **O3 healthcheck G 面的計數是空的。** `scripts/healthcheck.mjs:404-405` 按 TAP 的 `# pass N`／`# fail N` 取數，Node v24.15.0 在這裡輸出的是帶 `ℹ` 的另一種格式，所以顯示「通过 ? / 失败 ?」，紅綠只看退出碼，分不出 158／1 與 0／159。既有問題，與本提交無關。
- **O4 審查報告有兩個目錄。** `docs/reviews/`（2 份，10 月的 doc-protocol 評審）是 `AGENTS.md:88` 與 `CONTRIBUTING.md:26` 認的名字；`docs/review/`（今天 15:58 起 4 份）是 `jtstudio-code-review` 技能的預設路徑。前者才有「發布後不改寫」這條規則。本報告照派工落在後者。
- **O5 帳本第 17 行的一個數據點。** 本會話：全局 `~/.zcode/AGENTS.md` 有注入（三個一級標題齊全）；用戶訊息只說「Review」，沒有點名技能或子智能體；主審在同一條消息裡並行派了兩軸。混雜因素兩個：開場注入的帳本第 17 行原文就寫著「看是否並行派 `standards-reviewer` + `spec-reviewer`」；載入的路由文字是清理前的舊寫法。所以它證明的是「宿主在會話啟動時讀這個路徑」與「舊寫法也能導向兩軸」，不是新寫法的驗證。算不算數由 owner 定。
- **O6 審查者本輪三處自我更正。** ① 第一次「LF 匯出」用 `git archive HEAD`，在 `core.autocrlf=true` 下匯出的仍是 CRLF，得到的 158／1 不能當 CI 預期；改用 `-c core.autocrlf=false -c core.eol=lf` 重做，先量匯出檔 CR = 0 再跑，報告以第二次為準。② 第一次讀回收桶明細用了不存在的 `GetFolder` 方法，改用 `NameSpace($_.Path)` 後取到。③ 第一次切全局路由段少切了標題行，位元組數以補上後為準。
- **O7 遠端 CI 本輪未查。** `gh` 不在這個 shell 的 PATH 裡，常見安裝位置也沒有。遠端基線沿用上輪與第 50 段的記錄（`6fdef66` 的 run 52713140451 success）。推後看一眼 `health` 工作流。

## 6. 結論與 push 裁決

- **裁決：`c7c2f1e`、`95509dd`、`70a4943` 三筆皆可 push。** 前兩筆上輪已審（阻擋 0、應修 0），本輪未發現新問題；`70a4943` 提交內容無阻擋、無應修，七個驗證項全部屬實。
- **應修 D1 不在提交裡。** 它是本機全局 AGENTS 與倉內母本的分叉，不影響三個提交的內容；按方向 A 補一筆小提交（母本＋README 三處），或按方向 B 還原全局一行。
- **建議順序**：
  1. D1 二選一。
  2. push 三個提交（owner 決定）；本報告與本次派工檔留存 commit；推後看一眼 `health` 工作流。
  3. S1 可與 D1 的方向 A 同一筆帶走；S2 補下一段並改 `MEMORY.md:21`；S3 與賬本 A5 併票。
  4. 帳本第 17 行：O5 的數據點是否算數由 owner 定；要定驗就另開會話，只說「審一下最近一次提交」。
- **未驗證清單**：新會話的技能清單；遠端 CI；`minimax-code-plugin` 的遠端頭；回收桶項的刪除時間（屬性為空）。
