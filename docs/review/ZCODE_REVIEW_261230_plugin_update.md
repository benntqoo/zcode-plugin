# zcode-plugin／minimax-code-plugin「jtstudio-code-review 入技能源庫＋雙倉文件對齊」審查（2026-12-30）

- **Project**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`，`main`，HEAD `1e9af22`）；第二倉 `minimax-code-plugin`（`D:\Code\JTStudio\minimax-code-plugin`，`master`，HEAD `fd700ed`）
- **審查對象**：
  - `ac57954` feat(skills): add jtstudio-code-review v1.1.0 and align skill/subagent docs（7 檔，+192／−9）
  - `1e9af22` docs(tasks): add jtstudio-code-review migration report（1 檔，+103／−0）—— 報告留檔 commit
  - minimax `fd700ed` docs: clarify review-agents scope and fix NOTICE/install path inconsistencies（4 檔，+9／−2）
- **對照文件**：任務檔 `tasks/antigravity/261230_1527_review_skill_into_plugin.md`、實作者報告 `tasks/antigravity/261230_1527_review_skill_into_plugin_report.md`、本次派工 `tasks/zcode/261230_1536_review_plugin_update.md`
- **審查方式**：讀三個 commit 的完整 diff 與兩份對照文件；重跑 `node --test tests/*.test.mjs`、`node scripts/check-md-links.mjs .`、`node scripts/healthcheck.mjs`（Git Bash、PowerShell 各一次）與 minimax 三件套；對 `SKILL.md`／`report-template.md` 做工作樹、HEAD blob、`_incoming`、安裝態四方 SHA-1 位元組比對；量 frontmatter 長度與觸發詞索引；以 GitHub API 核遠端分支頭與基線 CI；核安裝態目錄與 mtime。
- **操作紅線**：未修改程式碼、未 commit、未 push；zcode-plugin ahead 2、minimax-code-plugin ahead 1。本報告是本次在倉內唯一新增的檔案（未追蹤）。取證輸出與一個唯讀檢索小工具放在倉外暫存目錄，審查結束已刪除。
- **結論**：**可併入，兩倉皆可 push**。阻擋 0、應修 0、建議 8、觀察 5。派工八個驗證項全部屬實；實作者報告 27 條關鍵聲明中 25 條 ✅、2 條 ⚠️（隨環境變動的數字，不影響結論）。新發現都是既有問題或收尾項，沒有一條由這三個 commit 引入。
- **本報告狀態**：未追蹤，待留存 commit

---

## 0. 總覽

### 0.1 派工八項結論

| # | 驗證項 | 判定 | 關鍵證據 |
|---|---|---|---|
| 1 | `SKILL.md` 與 `_incoming` 僅差 version；description 長度與觸發詞位置；references 僅 report-template；9 份語言清單未入倉 | ✅ 屬實 | 僅第 5 行 `1.0.0`→`1.1.0`；633 字元；`review`@6、`審查`@183；`git ls-tree` 僅 2 檔；全倉無語言清單檔名 |
| 2 | vendor 11 skill 與 impeccable 子樹零改動；機制插件版本號未動 | ✅ 屬實 | 範圍內 8 檔全在清單內；`plugins/`、`marketplace.json` 0 檔；vendored 4 條測試全過 |
| 3 | skills/README、根 README 中英、subagents/README 敘述與事實一致 | ✅ 屬實 | 13 目錄＝2＋11；`code-review`／`pr` 確未安裝；tdd 第 38 行 patch 屬實 |
| 4 | 安裝態兩檔逐位元組一致；9 份語言清單保留 | ✅ 屬實 | SHA-1 相同；9 檔大小逐項一致、mtime 2026-08-21 |
| 5 | minimax 三處修正屬實 | ✅ 屬實（另有 2 處同類殘留 → S1） | `plugins/` 4 目錄；歸屬有相同行佐證；路徑已補 |
| 6 | 重跑 150／1／7 與 80／21；CRLF 歸因；新增紅面僅語言清單 | ✅ 屬實（硬失敗總數隨環境 → O1） | LF 匯出重跑 6/6 過；F 面新增 9 條「僅安裝態有」 |
| 7 | doc-protocol 安裝態不存在；architecture-diagram 無倉內源頭 | ✅ 屬實 → 建議開後續任務（S6） | 9 個候選根皆無；`git log --all` 為空 |
| 8 | 兩倉未 push；tasks 檔已入 commit；無密鑰 | ✅ 屬實 | GitHub API：main＝`8c15414`、master＝`243e6e3`；2 檔已追蹤；密鑰模式 0 命中 |

### 0.2 實作者聲明核對表

| # | 實作者聲明 | 判定 | 核對方法 |
|---|---|---|---|
| 1 | `SKILL.md` 以暫存版為準、version 改 `1.1.0`、8,513 B LF | ✅ | 四方位元組比對；與 `_incoming` 僅第 5 行不同 |
| 2 | `name` 與目錄一致；description 633 字元；`review`@6、`審查`@183 | ✅ | 解析 frontmatter 量測 |
| 3 | `report-template.md` 暫存版原樣、1,199 B | ✅ | 四方 SHA-1 相同 |
| 4 | 9 份語言清單不入倉，已於 skills/README 與報告註明 | ✅ | `git ls-tree`／`git ls-files`；`skills/README.md:68` |
| 5 | 授權查核：無版權字樣；pickaxe 僅 `63134f7`、`e6e195c`、`5055bf6`；從未入倉 | ✅ | 重跑 `git log --all -S` 與關鍵字掃描 |
| 6 | skills/README 三項（自研表、二選一、tdd patch 記錄） | ✅ | 讀 diff；逐項對事實（3.3） |
| 7 | 根 README 13 條／自研 2 條；插件表版本不動 | ✅ | 樹 13 目錄；兩表第 51–54 行範圍內無 diff；與 manifest 一致 |
| 8 | subagents/README 明載主審裁決 | ✅ | 讀 diff（`subagents/README.md:80`、`:83`） |
| 9 | 安裝態兩檔逐位元組一致；9 份保留 | ✅ | SHA-1 相同；9 檔大小與 mtime |
| 10 | doc-protocol 安裝態不存在 | ✅ | 探測 9 個候選根；D 面與 7 條測試因此跳過 |
| 11 | architecture-diagram 無倉內源頭 | ✅ | `git log --all` 空；安裝態 8,383／17,492 B |
| 12 | `node --test` 150 過／1 敗／7 跳 | ✅ | 重跑 158＝150／1／7（15:45:53） |
| 13 | 唯一失敗為既有的 CRLF 檢出所致 | ✅ | `i/lf w/crlf`；HEAD blob 0 個 CR；LF 匯出重跑 6/6 過；被測檔範圍內未動 |
| 14 | 7 條跳過皆因未裝 doc-protocol | ✅ | 讀跳過行註記 |
| 15 | check-md-links 80 個／21 檔 | ✅ | 重跑（15:46:41） |
| 16 | `git check-ignore -v` 無輸出 | ✅ | 4 個新增檔＋本報告路徑皆 exit 1 |
| 17 | healthcheck A 4/4、C 0/1、H 80/80 | ✅ | 重跑 |
| 18 | healthcheck 總計 12 項硬失敗，基線 11，新增 1 | ⚠️ | 本機兩種 shell 皆 11 項（見 O1）；「新增 1 項、僅 F 面 jtstudio-code-review」✅ |
| 19 | B 面 4 項、F 面 5 項為既有 | ✅ | 讀取路徑在範圍內零改動；性質見 S8 |
| 20 | G 面 bash 套件 exit 127 | ⚠️ | 本機 bash 可用，79/79 過；127 無法重現 |
| 21 | minimax validate 4/4、contract-check 445/0、test-hooks 28/28 | ✅ | 重跑三者 exit 0（15:50:51） |
| 22 | NOTICE 四個插件、歸屬表補 review-agents | ✅ | `plugins/` 4 目錄；兩定義與上游相同行 26/49、12/36；兩倉 LICENSE 皆 MIT |
| 23 | review-agents README 安裝路徑補 `JTStudio\` 一層 | ✅ | `plugins/review-agents/README.md:60`；同類殘留見 S1 |
| 24 | review-agents 定位說明（根 README 中英＋插件 README） | ✅ | 三處皆在；連結目標倉庫經 API 確認存在 |
| 25 | 兩倉未 push | ✅ | GitHub API 遠端頭＝本地跟蹤引用 |
| 26 | tasks 任務檔與報告已入 commit | ✅ | `git ls-files tasks/` 兩檔 |
| 27 | 無密鑰入倉 | ✅ | 兩組密鑰模式 0 命中；diff 全文讀過 |

### 0.3 新發現表

| ID | 等級 | 倉 | 摘要 |
|---|---|---|---|
| S1 | 建議 | minimax | 同類不一致殘留 2 處：`scripts/install.ps1:134`「三個插件」、`.minimax/skills/mcode-plugin-dev/SKILL.md:82` 舊安裝路徑 |
| S2 | 建議 | zcode-plugin | `skills/README.md:68` 在公開倉文件寫作者本機絕對路徑 |
| S3 | 建議 | zcode-plugin | 9 份語言清單在安裝態成了孤兒，且令 F 面永久報硬失敗 |
| S4 | 建議 | zcode-plugin | 4 個短語觸發詞落在清單 250 字元窗口之外 |
| S5 | 建議 | zcode-plugin | 報告路徑 `docs/review/` 與倉內既有的 `docs/reviews/` 並存 |
| S6 | 建議 | zcode-plugin | 後續任務：doc-protocol 重裝、architecture-diagram 出處、子智能體安裝態 |
| S7 | 建議 | zcode-plugin | 兩處舊路由文字未隨新定位同步 |
| S8 | 建議 | zcode-plugin | 體檢 B／F 面的「既有紅面」幾乎全是換行符偽影，建議另立任務評估比對口徑 |

## 1. 阻擋

無。

## 2. 應修

無。

## 3. 逐項檢查

### 3.1 項 1 —— `SKILL.md` 與暫存版

四方位元組比對：

| 檔 | 倉內工作樹 | HEAD blob | `_incoming` | 安裝態 |
|---|---|---|---|---|
| `SKILL.md` | 8,513 B，LF，CR 0，SHA-1 前 12 碼 `a5738707fd50` | 與工作樹相同（blob `a052f2a`） | 8,513 B，SHA-1 `afc36e85fb56` | 與工作樹相同 |
| `references/report-template.md` | 1,199 B，LF，`8cbcdfbc80fe` | 相同（blob `37f2b43`） | 相同 | 相同 |

- `SKILL.md` 工作樹對 `_incoming`：82 行中**僅第 5 行**不同（`version: "1.0.0"` → `version: "1.1.0"`），位元組數相同。判定 ✅「差異僅 version」。
- frontmatter：`name: jtstudio-code-review` 與目錄一致；頂層鍵只有 `name`／`description`／`metadata`。description 633 碼點（681 UTF-8 位元組），≤1024。YAML 安全：無 `: `、無 ` #`、無 Tab、不以引號或指示符開頭。
- 觸發詞的碼點索引：`review` 6、`審查` 183、`複審` 187、`code review` 199、`交叉審查` 212、`驗收審查` 218（皆在 250 內）；`review this` 459、`check this commit` 474、`可否併入` 495、`可否送審` 503（在 250 外，見 S4）。宿主清單單行把描述截到 250 字元（`.zcode/skills/zcode-host-internals/SKILL.md:81-83`）；本會話的技能清單實際顯示也截在「…or to check whether a com…」。實作者報告的 633／@6／@183 屬實。
- references：`git ls-tree -r HEAD skills/jtstudio-code-review` 僅 2 檔；`SKILL.md` 正文只引用 `references/report-template.md`，不引用任何語言清單。
- 9 份語言清單：九個檔名在 `git ls-files` 全倉 0 命中；`skills/*/references|assets`（doc-protocol 除外）只有 `report-template.md`。判定 ✅。
- 授權閘門證據複核：9 檔關鍵字掃描只命中技術詞（`mit` 出現在 submit／limit 一類詞內；`来源`、`授权` 為技術條目），無版權、授權、SPDX 宣告；`git log --all -S "code-quality-review"` 命中 `5055bf6`、`e6e195c`、`63134f7`（另加本次兩個提交）；`skills/code-quality-review` 從未被追蹤。不入倉的裁定有據（出處無法「證明為負」，屬與證據一致的推定）。

### 3.2 項 2 —— 零改動與版本號

- `origin/main`＝`8c15414`；`git diff --name-only origin/main..HEAD` 共 8 檔：`README.en.md`、`README.md`、`skills/README.md`、`skills/jtstudio-code-review/SKILL.md`、`…/references/report-template.md`、`subagents/README.md`、`tasks/antigravity/261230_1527_review_skill_into_plugin.md`、`…_report.md`。
- `git diff --name-only origin/main..HEAD -- plugins/ marketplace.json` → **空**。11 個 vendor 目錄無一在清單內；`scripts/`、`tests/`、`.agents/`、`subagents/*.md` 定義同樣未動。
- `node --test` 中 vendored-skills 4 條全過（含「文件集合與內容對 VENDORED.sha256 一個位元組都不差」「恰好 11 個 skill」）。
- 版本：`marketplace.json` 與四個 `plugin.json` 一致（skill-forge 1.2.2、memory-loop 1.1.3、project-guardrails 1.1.15、impeccable 4.12.5）；`README.md`、`README.en.md` 第 51–54 行插件表在範圍內無 diff；體檢 A 面 4/4 綠。判定 ✅。

### 3.3 項 3 —— 文件敘述對事實

| 敘述 | 位置 | 事實核對 | 判定 |
|---|---|---|---|
| 技能共 13 條：自研 2＋上游 11 | `README.md:117`、`README.en.md:117`、兩檔 `:170` | `git ls-tree HEAD skills/` 13 個目錄；除 doc-protocol、jtstudio-code-review 外恰 11 個 | ✅ |
| 自研技能表 2 條 | `skills/README.md:61-66` | 兩列 | ✅ |
| `code-review`、`pr` 與 jtstudio-code-review 二選一；JTStudio 流程不裝那兩條 | `skills/README.md:76`、`README.md:129`、`README.en.md:129` | `~/.agents/skills/` 七項：architecture-diagram、codebase-design、domain-modeling、grilling、jtstudio-code-review、tdd、writing-for-agents —— 無 `code-review`、無 `pr` | ✅ |
| tdd 本機 patch：末尾對 `code-review` 的引用改指 `jtstudio-code-review` | `skills/README.md:77` | 安裝態 `tdd/SKILL.md` 對倉內（兩側去 CR）**僅第 38 行**不同：`(see the `code-review` skill)` → `(see the `jtstudio-code-review` skill)` | ✅ |
| standards／spec-reviewer 為雙軸輔助，jtstudio-code-review 為主審裁決 | `subagents/README.md:80`、`:83` | 與派工第 6 項一致；屬定位裁定，無程式行為可對照 | ✅ 敘述已落地 |

- 殘留計數掃描（196 個文字檔）：「12」與技能計數相鄰的寫法 0 處（19 個命中全是版本號 4.12.x、日期、測試條數）；「自研 1 条」0 處；CONTRIBUTING.md 無技能計數。
- 未隨新定位同步的兩處舊文字（既有，見 S7）：`docs/upstream/mattpocock-skills/README.md:84`、`subagents/AGENTS.md:10`。

### 3.4 項 4 —— 安裝態

| 檔 | 倉內工作樹 SHA-1（前 12 碼） | 安裝態 | 結果 |
|---|---|---|---|
| `SKILL.md` | `a5738707fd50`（＝HEAD blob） | `a5738707fd50`，8,513 B，LF，mtime 2026-12-30 15:32:30 | 逐位元組相同 |
| `references/report-template.md` | `8cbcdfbc80fe` | `8cbcdfbc80fe`，1,199 B | 逐位元組相同 |

安裝態 `references/` 共 10 檔。9 份語言清單：css 2,504／golang 2,915／java 3,284／javascript 2,583／kotlin-android 3,423／python 2,909／react-native 3,271／swift-ios 3,804／typescript 2,629 B，與報告逐項相同；mtime 均為 2026-08-21，今日未被改寫。判定 ✅。

方法註記（O2）：實作者以 `git diff --no-index --binary` exit 0 作證。本機 `core.autocrlf=true`（`C:/Users/Ben/.gitconfig`）下，該命令對「僅 CRLF 不同」的兩個檔也回 exit 0（實測；加 `-c core.autocrlf=false` 才回 1）。該證據不具判別力；結論靠本審查的 SHA-1 比對成立。

### 3.5 項 5 —— minimax 三處修正

| 修正 | 位置 | 事實核對 | 判定 |
|---|---|---|---|
| NOTICE 首句改「四個插件（三個機制插件與一個評審 subagent 插件）」 | `NOTICE.md:3` | `git ls-tree HEAD plugins/` 四個目錄：memory-loop、project-guardrails、review-agents、skill-forge | ✅ |
| 歸屬表補 review-agents | `NOTICE.md:10` | 上游 `zcode-plugin/subagents/standards-reviewer.md`、`spec-reviewer.md` 存在；minimax 兩份定義與之相同行 26/49、12/36（移植有改寫，相符其 README 自述）；兩倉 LICENSE 皆 MIT、Copyright (c) 2026 Jrtou | ✅ |
| 安裝路徑補 `JTStudio\` 一層 | `plugins/review-agents/README.md:60` | 倉實際在 `D:\Code\JTStudio\minimax-code-plugin`；`scripts/install.ps1` 已追蹤 | ✅ |

- review-agents 定位說明三處皆在：`README.md:87`、`README.en.md:87`、`plugins/review-agents/README.md:7`；連結目標 `benntqoo/zcode-plugin` 經 API 確認存在。
- 同類殘留（S1）：
  - `scripts/install.ps1:134`：`Write-Host "     确认三个插件都出现且没有扫描诊断。"` —— 與 `README.md:53`「确认四个插件都出现」相抵。
  - `.minimax/skills/mcode-plugin-dev/SKILL.md:82`：`-File D:\Code\minimax-code-plugin\scripts\install.ps1`（舊路徑）；同檔第 84 行寫「确认四个包都在」。
  - 其餘「三個插件」命中（`plugins/memory-loop/hooks/lib/project.mjs:36`、`plugins/skill-forge/hooks/lib/project.mjs:14`、`NOTICE.md:40`）指的是三個機制插件共用的標記表與同步範圍，語義正確，非殘留。
- minimax 驗證重跑（15:50:51，Git Bash，Node v24.15.0）：validate 4/4「全部通过」、contract-check「445 项检查，0 项不符」、test-hooks「28/28 通过」，三者 exit 0。遠端 master 沒有 Actions 工作流（`total_count=0`）。

### 3.6 項 6 —— 重跑與歸因

| 指令 | 環境／時間 | 結果 | 與報告對照 |
|---|---|---|---|
| `node --test tests/*.test.mjs` | Git Bash，15:45:53，1,051 ms | 158 條：150 過／1 敗／7 跳，exit 1 | 一致 |
| 失敗項 | `tests/subagents.test.mjs:43`（斷言在 `:50`）「implementer：仓库里的文件应当是 LF」 | — | 一致 |
| LF 匯出探針 | `git -c core.autocrlf=false archive HEAD` 匯出到倉外，`node --test tests/subagents.test.mjs` | 6/6 過，exit 0（匯出檔 CR 數 0） | 支持歸因 |
| `node scripts/check-md-links.mjs .` | 15:46:41 | ✅ 80 個全部可達（21 檔），exit 0 | 一致 |
| `node scripts/healthcheck.mjs` | Git Bash 15:46:42–54；PowerShell 再跑一次 | FAIL（11 硬失敗）：B 4、F 6、G 1；兩次輸出只差 E 面計數一行 | 報告 12（見 O1） |
| `bash plugins/project-guardrails/test/entrypoints.test.sh`（經 G 面） | 兩種 shell | 79 條全過 | 報告 exit 127（見 O1） |

CRLF 歸因：

- `git ls-files --eol subagents/implementer.md` → `i/lf w/crlf`；HEAD blob 的 CR 數 0，工作樹 31。
- 被測的四個 `subagents/*.md` 與測試檔在 `origin/main..HEAD` 內均未動，結果與本範圍無關。
- `core.autocrlf=true`（`C:/Users/Ben/.gitconfig`）。
- 判定 ✅：既有、環境所致。未在基線提交上原樣重跑，以「輸入未動＋LF 匯出轉綠」代替。

7 條跳過：3 條「Python 真源闸…」＋4 條「跨側…」，皆註記「本机装了 doc-protocol 才跑」✅。

healthcheck 面別：

| 面 | 結果 | 性質 |
|---|---|---|
| A | 4/4 綠 | |
| B | ❌ 4（memory-loop 9、skill-forge 10、project-guardrails 12、impeccable 70） | 既有；全部純換行符差異（S8） |
| C | 0 ERROR／1 WARN | |
| D | ⏭️ 未裝 doc-protocol，跳過 | 既有 |
| E | 1,625 條（context 28／pass 1597），0 fail_open | 報告 1,588，時間差 |
| F | ❌ 6：jtstudio-code-review 9 條「僅安裝態有」（**本任務新增**）＋ codebase-design 3、domain-modeling 3、grilling 1、tdd 3、writing-for-agents 2（既有） | 新增紅面僅此一項 ✅ |
| G | ❌ node --test exit 1（顯示「通过 ? / 失败 ?」）；✅ bash 79 條 | 見 O3 |
| H | 80/80（21 檔） | |

「僅新增一項」的論證：F 面 jtstudio-code-review 的 9 條差異全是 `references/<lang>.md`，`SKILL.md` 與 `report-template.md` 零差異；其餘紅面讀取的路徑（`plugins/`、vendor skill、`subagents/implementer.md`）在本範圍內零改動，基線時即為紅。

### 3.7 項 7 —— 只查不改的兩項

doc-protocol：

- 探測 9 個候選根皆不存在：`~/.agents/skills/doc-protocol`、`~/.zcode/skills`、`~/.zcode/cli/skills`、`~/.claude/skills`、`~/.codex/skills`、`~/.cursor/skills`、`~/.gemini/skills`、`~/.zcode/v2/skills`、倉內 `.zcode/skills/doc-protocol`。本會話的技能清單裡也沒有 doc-protocol。（未全盤爬 `~/.zcode`；實作者報告稱查過 `~/.zcode/v2/`，本審查未獨立重現。）
- 唯一副本在市場鏡像 `~/.zcode/cli/plugins/marketplaces/zcode-plugin/skills/doc-protocol`，不是技能安裝位。
- 後果已核：D 面跳過、F 面「本机未安装，跳过」、7 條測試跳過。`AGENTS.md:36`、`:46` 寫的安裝態路徑與「體檢 F 面比對」在本機現況下不成立，而且是**靜默跳過、不報紅**。
- 時間線：`.agents/HANDOFF.md:1437`（2026-12-01 補記 1）記「11 条与 doc-protocol 在 `~/.agents/skills/` 下与仓库逐字节一致」；如今 `~/.agents/skills/` 七個目錄的 mtime 全是今日 14:58–15:05（檔案 mtime 仍舊），即整個目錄今日重建過。缺失發生在 12-01 之後；是否為今日重建所致屬推斷。
- 判定：結論屬實，建議開後續任務（S6a）。

architecture-diagram：

- `git log --all -- skills/architecture-diagram` 為空（從未被追蹤）；字串只出現在本次兩個提交的任務檔與報告裡。
- 安裝態 `~/.agents/skills/architecture-diagram/`：`SKILL.md` 8,383 B、`resources/template.html` 17,492 B（檔案 mtime 2026-05-14，目錄 mtime 今日 15:04）。
- 判定：結論屬實，建議開後續任務（S6b）。

### 3.8 項 8 —— 未 push／留檔／密鑰

- 遠端（GitHub API，15:55 再查一次相同）：`zcode-plugin` main＝`8c1541429524ead23fa0c22a361ba719be7eef71`（2026-12-28）；`minimax-code-plugin` master＝`243e6e33863c040ae8b442b0dec40a67b20efd92`。本地 `git rev-list --left-right --count @{u}...HEAD` 為 `0 2`、`0 1`。兩倉待審提交皆未 push ✅。
- 基線 CI：zcode-plugin main 最近一次 `health` 工作流在 `8c15414` 為 success（2026-12-28T13:28:58Z）。
- tasks 留檔：`git ls-files tasks/` 兩檔皆已追蹤（`ac57954` 含任務檔、`1e9af22` 含報告）；`.gitignore`（46 行）無 tasks／docs 排除行；`git check-ignore -v` 對 4 個新增檔與本報告路徑皆無輸出（exit 1）。`tasks/zcode/`（本次派工）未追蹤，屬預期。
- 密鑰掃描：對三個 commit 的 diff 跑兩組模式（`AKIA|ghp_|gho_|github_pat_|sk-|xox?-|AIza|PRIVATE KEY|glpat-|eyJ…` 與金鑰名賦值 api_key／secret／token／password／authorization），0 命中；新增行中無 email、無 IP。本機路徑：`skills/README.md:68` 一處（S2）；任務檔與報告若干處（owner 已接受的事項，不再標記）；minimax diff 0 處。
- 重複檔：兩個新 blob 在 HEAD 樹中各只出現一次。
- 工作樹：zcode-plugin 僅 `?? tasks/zcode/`（寫本報告前）；minimax 乾淨。

## 4. 回歸檢查

- **意圖重述**（審查者自述）：把只存在於實作者機器的 jtstudio-code-review 技能納入倉內技能源庫（自研，不做機制插件），讓安裝態與倉內同源，並把兩倉文件裡「誰主審、裝哪些技能」的敘述對齊事實；vendor 與機制插件不動。
- **安全性所繫的一個事實**：入倉的就是暫存的那一份（只改版本號），且安裝態與入倉的是同一份 —— 以四方 SHA-1 證明（3.1、3.4）。
- **行為變更摘要**（相對基線）：(1) 使用者級多一條可觸發技能（安裝態 15:32 已覆寫，本會話清單可見）；(2) 體檢 F 面多一項硬失敗（9 條僅安裝態有）；(3) 兩倉共 8 份文件的敘述更新。無 hook、命令、插件清單、測試、腳本的變更。
- **未動區域**：`plugins/`、`marketplace.json`、`scripts/`、`tests/`、`.agents/`、11 個 vendor skill、`subagents/*.md` 定義、minimax `plugins/*/`（只動了 review-agents 的 README）。
- **範圍蔓延**：無。8＋4 個檔案全部對應派工第 1–13 項。
- **情境分析**：不適用（純文件與技能文字，無執行期狀態）。

## 5. 建議與觀察

### 建議

**S1（minimax）同類不一致殘留 2 處。** 證據見 3.5。情境：使用者跑完 `install.ps1` 看到「確認三個插件」，實際出現四個；照 `mcode-plugin-dev` 技能第 4 步安裝會打 到不存在的舊路徑。方向：`install.ps1:134` 改「四个插件」；`mcode-plugin-dev/SKILL.md:82` 補 `JTStudio\` 一層。屬既有問題，不阻擋 push；因與本提交自稱修正的是同一類不一致，建議 push 前順手補齊。

**S2（zcode-plugin）公開倉文件寫了作者本機絕對路徑。** `skills/README.md:68` 寫 `C:\Users\Ben\.agents\skills\jtstudio-code-review\references\`；同檔第 77 行用的是 `~/.agents/skills/tdd/SKILL.md`。方向：統一成 `~/.agents/skills/jtstudio-code-review/references/`。與專案記憶「公開倉的插件 README 不留作者本機路徑」同一精神。

**S3（zcode-plugin）9 份語言清單在安裝態成了孤兒。** 新版 `SKILL.md` 只引用 `report-template.md`，不再引用任何語言清單；這 9 份授權未明、只在安裝態，並使體檢 F 面對本技能**永久**報硬失敗（本機定時體檢每 2 天會報一次）。兩面：刪除 → F 面對本技能轉綠、本機不再留授權不明內容；保留 → 維持派工明示的「保留不動」，將來若查清出處可直接入倉。方向：由 owner 拍板，不代為決定。

**S4（zcode-plugin）4 個短語觸發詞在清單 250 字元窗口之外。** 證據見 3.1。情境：模型只憑清單那行決定要不要載入技能，看不到第 250 字元之後的 `'review this'`、`'check this commit'`、`'可否併入'`、`'可否送審'`；核心詞（審查、複審、review、code review、交叉審查、驗收審查）都在窗口內，自動觸發不受影響。方向：若要靠這兩個中文短語觸發，把它們挪進「Use when asked to…」列表；不動也可。

**S5（zcode-plugin）報告路徑並存。** 派工指定 `docs/review/`（技能預設值，`skills/jtstudio-code-review/SKILL.md:25`），倉內既有的是 `docs/reviews/`（2 份歷史審查報告；`AGENTS.md:88` 也寫 `docs/reviews/`）。本報告按派工寫進 `docs/review/`，形成並列目錄。方向：二選一 —— 本倉以後的派工改寫 `docs/reviews/`，或把技能預設改成倉內口徑；本報告可在留存 commit 時一併挪位（挪動後跑 `node scripts/check-md-links.mjs .`）。

**S6（zcode-plugin）後續任務建議（項 7，只建議不執行）。**
- a. **doc-protocol 安裝態缺失**，優先。倉內源頭 `skills/doc-protocol/` 完好；缺的是安裝態，後果是 D 面體量閘與 7 條跨側測試在本機停擺，且 `AGENTS.md:36`、`:46` 的敘述與現況不符。方向：從倉內重裝到 `~/.agents/skills/doc-protocol`（或修訂 AGENTS.md）；並考慮讓體檢對「倉內有源、本機未裝」的**自研**技能報可見的失敗，而不是靜默跳過。
- b. **architecture-diagram 無倉內源頭。** 只存在本機安裝態，換機即失。方向：查清出處與授權後決定是否入 `skills/`（同 S3 的閘門邏輯）。
- c. **子智能體也未安裝**：`~/.zcode/agents/` 不存在，F 面四條同樣靜默跳過。與 a 同類，可併入同一任務。

**S7（zcode-plugin）兩處舊路由文字未隨新定位同步。** `docs/upstream/mattpocock-skills/README.md:84` 仍把 `code-review` 對到已刪除的 `code-quality-review`；`subagents/AGENTS.md:10`（路由片段母本）仍以 `code-review` skill 作為評審路由的觸發詞。方向：前者改指 `jtstudio-code-review` 並註明二選一；後者補一句 JTStudio 流程改用 `jtstudio-code-review`。均為既有文字，隨下次改動順手同步即可。

**S8（zcode-plugin）體檢 B／F 面的既有紅面幾乎全是換行符偽影。** 量測：安裝緩存對倉內工作樹，memory-loop 9/9、skill-forge 10/10、project-guardrails 12/12、impeccable 70/70 的「內容不同」在去 CR 後**全部相同**，真實內容差異 0、缺檔 0；F 面 vendor 的 grilling、codebase-design、domain-modeling、writing-for-agents 內容零差異，tdd 只有第 38 行的 patch；G 面唯一失敗也是 CRLF（LF 匯出後 6/6 過）。根因是 `core.autocrlf=true` 的檢出對上 LF 的緩存與索引。兩面：逐位元組口徑能抓到「真以 CRLF 寫進緩存」的漂移；現狀則是在這台機器上恒紅，淹沒真差異（CI 在 LF 環境不受影響）。方向：另立任務評估 B／F 面改以 HEAD blob 為基準、或正規化換行後比對；口徑取捨由 owner 定。

### 觀察

- **O1 硬失敗總數隨環境。** 實作者報 12 項（bash 不在 PATH，G 面多一項 exit 127）；本機 Git Bash 與 PowerShell 皆 11 項（bash 套件 79/79 過）。兩種環境的增量都是 +1。exit 127 在本機兩種 shell 下都無法重現，⚠️ 未驗證。
- **O2 證據方法。** `git diff --no-index` 在 `autocrlf=true` 下不具判別力（見 3.4）；E 面遙測 1,588→1,625 只是時間差。
- **O3 G 面計數顯示「通过 ? / 失败 ?」。** 體檢解析不了 Node v24.15.0 spec 報告器的摘要行，回歸面只剩 exit 碼可看。既有，與本改動無關。
- **O4 提交訊息與拆分。** 兩筆提交主題皆為英文；`ac57954` 把技能、文件與 tasks 檔併成一筆 `feat(skills)`。與專案記憶「一行中文主題、按檔案類型分筆」的口徑不同；近期歷史（`8c15414`、minimax `243e6e3`）已有英文主題，僅記錄。
- **O5 市場鏡像尚未含 jtstudio-code-review。** `~/.zcode/cli/plugins/marketplaces/zcode-plugin/skills/` 是 12 條的舊快照；按 AGENTS.md 的流轉說明，下次鏡像拍攝才會帶上，屬預期。

## 6. 併入結論與建議順序

- **zcode-plugin**（`ac57954`＋`1e9af22`）：**可併入、可 push**。阻擋 0、應修 0。
- **minimax-code-plugin**（`fd700ed`）：**可併入、可 push**。阻擋 0、應修 0；push 前可順手補 S1（非必須）。
- 建議順序：
  1. 兩倉 push（owner 決定）；minimax 可先補 S1 兩行。
  2. 本報告與本次派工檔留存 commit；一併決定 S5 的路徑口徑。
  3. S2、S7 隨下次文檔改動處理；S3 由 owner 拍板。
  4. 開後續任務 S6（doc-protocol 重裝優先）。
  5. S8、S4、O3 另立評估。
- 未驗證清單：實作者的 PowerShell 無 bash 環境（O1）；`~/.zcode` 全盤未爬（3.7）；基線提交上未原樣重跑測試（3.6，以輸入未動＋LF 匯出代替）。
