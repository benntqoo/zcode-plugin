工作目錄：D:\Code\JTStudio\zcode-plugin（專案 zcode-plugin）；第二倉 D:\Code\JTStudio\minimax-code-plugin。開工先回報專案名與工作目錄，不符停下。

# 補 ZCode 審查建議 S1/S2/S7＋審查報告留存（使用者 2026-12-30 拍板建議包）

依據：docs/review/ZCODE_REVIEW_261230_plugin_update.md（阻擋0應修0，兩倉可push）。S3 語言清單使用者拍板保留不刪，不要動安裝態 9 份語言清單。

1. S1（minimax）：scripts/install.ps1:134「确认三个插件」改「确认四个插件」；.minimax/skills/mcode-plugin-dev/SKILL.md:82 舊路徑 D:\Code\minimax-code-plugin\scripts\install.ps1 補 JTStudio 一層。
2. S2（zcode）：skills/README.md:68 本機絕對路徑 C:\Users\Ben\.agents\skills\jtstudio-code-review\references\ 改 ~/.agents/skills/jtstudio-code-review/references/。
3. S7（zcode）：docs/upstream/mattpocock-skills/README.md:84 code-review 對應改指 jtstudio-code-review 並註明二選一；subagents/AGENTS.md:10 路由觸發補一句 JTStudio 流程改用 jtstudio-code-review。注意 vendor 零改動紅線：只改這兩份文件，不動 vendor skill 本體。
4. 審查報告留存：docs/review/ZCODE_REVIEW_261230_plugin_update.md 與 tasks/zcode/261230_1536_review_plugin_update.md 一併入 commit（報告路徑維持 docs/review/，與倉內 docs/reviews/ 並存已知，不挪位）。
5. 驗證：zcode node --test tests/*.test.mjs、node scripts/check-md-links.mjs .；minimax validate/contract-check/test-hooks 三件套。記錄實際結果，不為轉綠改測試。
6. 兩倉各自 commit（訊息照倉內近期慣例），不 push。報告寫 tasks/antigravity/261230_1607_review_suggestions_fix_report.md 並入 zcode commit。

紅線：不 push；不動 vendor 11 skill 與 impeccable；不動機制插件版本號；不刪語言清單。
