工作目錄：D:\Code\JTStudio\zcode-plugin（專案 zcode-plugin）。開工先回報專案名與工作目錄，不符停下。

# S6 安裝態修復：doc-protocol 重裝＋子智能體安裝＋architecture-diagram 出處（使用者 2026-12-30 拍板）

依據：docs/review/ZCODE_REVIEW_261230_plugin_update.md S6。

1. doc-protocol 重裝：倉內 skills/doc-protocol/ 為源，安裝到 C:\Users\Ben\.agents\skills\doc-protocol（照倉內 AGENTS.md/skills README 的安裝方式；若有 symlink 慣例照慣例，沒有就複製）。驗證與倉內逐檔一致（hash 比對，去 CRLF 偽影用 git blob 或正規化比對並說明口徑）。
2. 子智能體安裝：subagents/ 四份定義（standards-reviewer、spec-reviewer、researcher、implementer）照 subagents/README 安裝方式裝到 ~/.zcode/agents/（目錄不存在就建）。驗證檔案齊全。
3. architecture-diagram 出處：只查不改。查安裝態 SKILL.md 內容線索（作者/來源/授權字樣）、本機其他副本、git 歷史，報告出處與授權判定；查不清就明說，不入倉、不刪除。
4. 驗證：node --test tests/*.test.mjs（預期 7 條跳過轉跑）、node scripts/healthcheck.mjs（記錄 D/F 面變化；語言清單 F 面紅為已知保留，不處理）。
5. 報告寫 tasks/antigravity/261230_1607_s6_install_state_repair_report.md；本任務以本機安裝態為主，倉內只入任務檔與報告 commit，不 push。若需改倉內文件（如 AGENTS.md 敘述修正）先在報告提出，不自行改。

紅線：不 push；不刪任何安裝態技能；architecture-diagram 不入倉；不動 vendor。
