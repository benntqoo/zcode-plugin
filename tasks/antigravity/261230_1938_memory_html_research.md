工作目錄：D:\Code\JTStudio\zcode-plugin（專案 zcode-plugin）。開工先回報專案名與工作目錄，不符停下。
只調研不改代碼、不commit、不push。先讀 tasks/antigravity/261230_1933_memory_loop_research_report.md 與兩份addendum。
# memory HTML檢視器補調研
評估：1.生成式單檔HTML檢視器（腳本掃描.agents/memory生成、資料內嵌、零依賴、gitignore）功能面（搜尋/篩選/全文/統計/積壓與截斷狀態）。2.CRUD回寫三路對比：File System Access API（支援瀏覽器/授權流程/file://限制）、本地node小服務、唯讀+複製指令；各給成本/風險/跨平台。3.刪除=supersede/歸檔非真刪的資料設計與git審計。4.與P0/P1分層（topics/search/audit/supersedes）的整合點與建議優先級、最小可行版範圍與驗收方式。
報告 tasks/antigravity/261230_1938_memory_html_research_report.md
