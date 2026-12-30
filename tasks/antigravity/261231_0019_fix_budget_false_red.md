工作目錄：D:\Code\JTStudio\zcode-plugin（專案 zcode-plugin）。開工先回報專案名與工作目錄，不符停下。
依據 docs/review/ZCODE_ACTIVATION_261230.md 6.1/6.2。
1)備份後在 C:\Users\Ben\.zcode\cli\config.json 加回 skills.metadataBudget=30000（裸正數），保留 plugins/mcp 不動，驗 JSON 合法；技能清單帶回描述待使用者開新會話確認，報告明記未驗。
2)修 scripts/healthcheck.mjs G面與 scripts/accept-plugin-update.mjs C面 Node24 計數解析（--test-reporter=tap 或相容 spec），實跑證明假紅消除。
3)留存激活驗收報告與本任務檔入 commit，不 push。沉澱/inbox/未追蹤push報告不納入。報告 tasks/antigravity/261231_0019_fix_budget_false_red_report.md。
