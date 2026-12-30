工作目錄：D:\Code\JTStudio\zcode-plugin（專案 zcode-plugin）。開工先回報專案名與工作目錄，不符停下。

# S6 收尾包（使用者 2026-12-30 17:28 拍板建議包；審過才 push，本任務不 push）

依據 docs/review/ZCODE_REVIEW_261230_s6_repair.md 的 A1/A2/A3：
1. A1 路由：把 subagents/AGENTS.md 從「# 子 agent 派發」起整段複製進用戶級 C:\Users\Ben\.zcode\AGENTS.md（新建；若已存在先備份再合併，不覆寫既有內容）。
2. A2 vendor：architecture-diagram 入倉 skills/architecture-diagram/（SKILL.md＋resources/template.html 自安裝態原樣複製，零改動）；照 docs/upstream/mattpocock-skills/ 慣例登記來源 Cocoon-AI/architecture-diagram-generator、提交 d02a6f2、blob 雜湊、MIT LICENSE 全文隨附（自上游取得）；同步 skills/README.md（技能數 13→14、vendor 來源分列）與根 README.md/README.en.md 計數；healthcheck/tests 若有技能清單需同步一併更新並說明。
3. A3 賬本：HANDOFF 補本輪日誌段（做了什麼＋證據＋提交號，涵蓋插件更新包、S1/S2/S7、push、S6）；賬本入 A4/A5 與 S4/S8 待辦。
4. 留存 docs/review/ZCODE_REVIEW_261230_s6_repair.md 與 tasks/zcode/261230_1712_review_s6_repair.md。
5. 驗證 node --test、check-md-links、healthcheck（F 面 architecture-diagram 應轉綠或說明）；commit 不 push，報告 tasks/antigravity/261230_1728_s6_closeout_package_report.md。

紅線：vendor 本體零改動；機制插件版本號不動；不 push；不刪語言清單。
