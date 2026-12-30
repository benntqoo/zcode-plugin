工作目錄：D:\Code\JTStudio\zcode-plugin（專案：zcode-plugin；第二階段 minimax-code-plugin 在 D:\Code\JTStudio\minimax-code-plugin）

# 任務：jtstudio-code-review 歸入插件技能源庫＋雙倉文件對齊

開工先回報專案名與工作目錄；與上行不符就停下，不要自行切換專案。
排隊原則：本任務排在 StillTime F1+F2（Antigravity 執行中）之後，不插隊；小暖通知派工時才開始。

## 背景（使用者 2026-12-30 拍板）

- jtstudio-code-review 歸屬插件範疇，但進 zcode-plugin 的 `skills/` 技能源庫（自研 skill），不做成 `plugins/` 機制插件（無 hook／命令需求，靠 description 語意觸發）。
- 現況：該 skill 只在安裝態 `C:\Users\Ben\.agents\skills\jtstudio-code-review\`，倉內無源頭；安裝態 SKILL.md 為舊版 7,389 bytes，併入 pstack 精華的新版 8,513 bytes 在暫存 `D:\Code\JTStudio\_incoming\jtstudio-code-review-v11\`（SKILL.md＋references/report-template.md），尚未入倉也未裝入安裝態。
- 安裝態 references/ 另有 9 份語言清單（kotlin-android、swift-ios、java、react-native、golang、python、typescript、javascript、css），來自已刪除的 code-quality-review，來源授權未明。
- 倉內 vendor `skills/code-review`、`skills/pr` 與 jtstudio-code-review 觸發重疊；使用者已在安裝態捨棄這兩個。
- 共用安裝態 tdd 已被改引用（code-review 改指 jtstudio-code-review），與 vendor 零改動約束漂移，未記錄。
- MiniMax 分工只做圖片與視頻，不承擔 JTStudio 審查；minimax 版不加審查 skill 執行。

## 先讀

1. `AGENTS.md`（倉內規則：vendor 零改動、版本四處同步、healthcheck、git check-ignore）
2. `skills/README.md`（技能源庫落點與同步判據）
3. 暫存新版 SKILL.md 全文

## 工作清單（依序）

### A. zcode-plugin

1. 新增 `skills/jtstudio-code-review/SKILL.md`：以暫存新版為準，metadata version 改 `1.1.0`；核對 frontmatter name 與目錄一致、description ≤1024 字元且觸發詞在前 250 字元內。
2. 新增 `skills/jtstudio-code-review/references/report-template.md`（暫存版原樣）。
3. 9 份語言清單授權閘門：先查來源與授權證據（安裝態檔案頭、git 歷史、原 code-quality-review 出處）。查清且授權允許再入倉並在 NOTICE／來源說明登記；查不清就**不入倉**，只在報告與 skills/README 註明「語言清單為本機安裝態專有、未入倉、原因授權未明」，不要自行改寫冒充自研。
4. `skills/README.md`：自研 skill 表新增 jtstudio-code-review（與 doc-protocol 並列）；vendor 段明標 code-review、pr 與 jtstudio-code-review 二選一、JTStudio 流程不裝這兩個（雙觸發）；記錄 tdd 安裝態本機 patch（引用改指 jtstudio-code-review）為已知偏差，倉內 vendor tdd 不動。
5. 根 `README.md`、`README.en.md`：skill 數量 12→13、自研 2 條的敘述同步；插件表版本不動（本任務不改機制插件，不 bump 插件版本）。
6. `subagents/README.md`：寫清 standards-reviewer／spec-reviewer 是雙軸輔助、jtstudio-code-review 是主審裁決（證據標準、嚴重度、併入結論以主審為準）。
7. 同步安裝態：把倉內 SKILL.md 與 report-template.md 覆寫到 `C:\Users\Ben\.agents\skills\jtstudio-code-review\` 對應位置；9 份語言清單保留不動。逐檔 diff 驗證 SKILL.md／report-template.md 倉內與安裝態零差異，語言清單列為已知本機專有差異。
8. 只查不改、寫進報告：doc-protocol 安裝態實際位置（ZCode 專屬目錄）與 AGENTS.md 寫的 `~/.agents/skills/doc-protocol` 是否不一致；architecture-diagram 無倉內源頭一事。不要在本任務搬移或新增這兩個。

### B. minimax-code-plugin（A 完成後）

9. 根 README 與 `plugins/review-agents/README.md` 註明：review-agents 為通用評審包，JTStudio 審查流程由 zcode-plugin 的 jtstudio-code-review 承擔，MiniMax 不承擔審查執行。
10. 順手核對並修正已知文件不一致（先驗證屬實才改）：NOTICE.md 歸屬表未列 review-agents、標題仍寫「三個插件」、review-agents README 安裝路徑缺 `JTStudio\` 一層。

### C. 驗證與提交

11. zcode-plugin：`node --test tests/*.test.mjs`、`node scripts/healthcheck.mjs`、`node scripts/check-md-links.mjs .`。healthcheck 若有既有紅面（例如 doc-protocol 安裝位置），分開列「本任務新增」與「既有」，不要為了變綠改安裝緩存或放寬判據。
12. minimax-code-plugin：跑其既有 validate／contract-check／test-hooks（依倉內 README 指令），文件改動不應影響；跑不了就寫明原因。
13. 兩倉各自 commit（訊息寫清 jtstudio-code-review 入倉／文件對齊），**不 push**。tasks/ 任務檔與報告進 git 留檔；若 .gitignore 有 tasks 排除行先移除；每個新增檔 `git check-ignore -v` 必須無輸出。
14. 報告寫到 `tasks/antigravity/261230_1527_review_skill_into_plugin_report.md`：逐項對照本清單、語言清單授權判定與證據、測試與 healthcheck 實際輸出摘要、兩倉 commit hash、安裝態 diff 結果、既有紅面清單。

## 紅線

- vendor 11 條 skill 與 impeccable 子樹零改動（tdd 倉內版不動，patch 只記錄在文件）。
- 不 push、不改機制插件版本號、不新增 plugins/ 插件。
- 語言清單授權未查清前不入公開倉。
- 不搬移 doc-protocol、不處理 architecture-diagram（只報告）。
