工作目錄：D:\Code\JTStudio\zcode-plugin（專案 zcode-plugin）。開工先回報專案名與工作目錄，不符停下。
只做調研與規格提案，不改插件代碼、不 commit、不 push。

# memory-loop 優化規格調研
背景：memory-loop 1.1.3 現況=agent收尾手動 /memory-add 寫候選、人工 /memory-loop 蒸餾、SessionStart注入4000字元。定位=跨agent IDE/遷移環境的可攜記憶真值層（隨git），與IDE自帶本機記憶分層互補而非互斥。已知證據：舊版自動抓取511候選九成垃圾、274條只蒸3條，全自動抓取已證偽。
調研項（逐項給證據：讀本倉代碼/文件、查ZCode與MiniMax官方或本機實測，查不到明說未驗證）：
1. Hook能力邊界：ZCode/MiniMax 各有哪些hook事件（SessionStart/Stop/UserPromptSubmit/PreCompact等）、能否注入上下文、能否讀transcript或本回合改動、輸入輸出格式。
2. 半自動寫入：Stop nudge（改檔/跑測試且未寫候選才提醒）可行性、誤報率控制、與skill-forge現有nudge如何共存不重複打擾。
3. 蒸餾自動觸發：inbox達N條/SessionStart自動產蒸餾diff待確認的流程設計、確認介面、失敗回退。
4. 注入相關性排序：4000字元內依路徑/檔案/類型排序或分層注入（常駐摘要+按需檢索）方案與成本。
5. 遺忘與衝突：supersede標記、過時檢測、矛盾事實處理、條目元數據（來源/日期/信心）設計。
6. 全面性對照：對照主流agent記憶系統（如Claude Code memory、Cursor rules/memories等公開資料）列能力矩陣，標memory-loop缺口與刻意不做項。
7. 每項給：方案、成本、風險（尤其靜默失效）、healthcheck守衛設計、建議優先級與最小可行版範圍。
報告 tasks/antigravity/261230_1933_memory_loop_research_report.md
