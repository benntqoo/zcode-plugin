工作目錄：D:\Code\JTStudio\zcode-plugin（專案 zcode-plugin）。開工先回報專案名與工作目錄，不符停下。
任務：調研＋規格，單倉多 harness 命令安裝器（類似 pstack 一條命令裝不同 agent IDE，避免維護多項目）。只調研寫規格，不實作、不改安裝態、不 push。
必查：1) 本機 Antigravity 版本與插件/hooks/skills/rules/subagents/MCP 實際支援與安裝路徑（官方文件＋本機實查，區分文件宣稱與實測）；2) ZCode/MiniMax/Claude Code/Cursor/Codex 各家能力矩陣（hooks事件、skills、rules、subagents、commands、MCP、user/project scope）；3) pstack 與同類單倉多 harness 安裝器做法（安裝/更新/卸載/doctor/鎖檔/hash/設定合併/備份）；4) 適配設計：core引擎、adapters對照、能力降級、copy vs junction、設定合併安全、版本漂移偵測；5) 遷移路線：以zcode-plugin為源、Antigravity先行驗證沉澱、minimax倉退役條件、成本與風險、最壞情況。
產出：docs/research/multi-harness-installer.md（調研，附來源與實測證據）＋docs/MULTI_HARNESS_INSTALLER_SPEC.md（規格：目錄、CLI命令、adapter schema、安裝流程、doctor、測試矩陣、階段計劃與拍板項）。報告 tasks/antigravity/261231_1110_multi_harness_research_report.md。commit 不 push，沉澱/inbox不納入。
