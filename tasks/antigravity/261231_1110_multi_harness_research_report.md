# 任務報告：單倉多 Harness 命令安裝器調研與規格

- **執行日期**：2026-12-31
- **專案與工作目錄**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`）
- **任務檔**：`tasks/antigravity/261231_1110_multi_harness_research.md`
- **操作紅線**：只調研寫規格，**未實作程式碼、未更動本機安裝態、未 push**。

---

## 一、交付物與五項必查對照

| # | 必查項 / 產出 | 狀態 | 位置與關鍵結論摘要 |
|---|---|---|---|
| 1 | 本機 Antigravity 版本、實際支援與安裝路徑（區分文件宣稱與實測） | ✅ 完成 | `docs/research/multi-harness-installer.md` §1：實測本機 `Antigravity.exe` **`2.43.1`**、全域設定根 `C:\Users\Ben\.gemini\config\`（5 個已裝插件、`skills/` 為 Windows Junction 指回 `~/.agents/skills/`）；揭露文件宣稱與實測的關鍵落差（`firebase/agents/firestore-rules-author.md` 實測可載入但官方 `plugins.md` 未列 `agents/`；原生插件 `hooks.json` 必須放根目錄且採嚴格 camelCase protojson、`type:"command"`、`injectSteps`、`decision:"continue"`；工作區技能優先於全域，與 ZCode 相反）。 |
| 2 | 六大 Harness 能力矩陣 | ✅ 完成 | `docs/research/multi-harness-installer.md` §2：涵蓋 Antigravity / ZCode / MiniMax Code / Claude Code / Cursor / OpenAI Codex（hooks 事件與 I/O 協議、skills、rules、subagents、commands、MCP、user/project scope），逐項標記「實測／官方宣稱／降級／不支援」。 |
| 3 | `pstack`／`npx skills` 與既有安裝器做法 | ✅ 完成 | `docs/research/multi-harness-installer.md` §3：對照 `vercel-labs/skills`（本機實查 `~/.agents/.skill-lock.json` 27,576 B 與 Junction 做法）、`open-pstack` 與 `D:\Code\JTStudio\minimax-code-plugin\scripts\install.ps1`。 |
| 4 | 適配設計（Core／Adapters／降級／copy vs junction／合併安全／漂移偵測） | ✅ 完成 | `docs/research/multi-harness-installer.md` §4 ＋ `docs/MULTI_HARNESS_INSTALLER_SPEC.md` §2–§6：定義純 Node ESM 零依賴架構（`installer/{core,adapters,shims}` + `scripts/harness.mjs`）、六家 Adapter Schema 與降級表、分層 `junction` vs `render+copy`、白名單鍵合併四道閘、SHA-256 雙哈希鎖檔與 6 項 `doctor` 診斷。 |
| 5 | 遷移路線、退役條件、成本、風險與最壞情況 | ✅ 完成 | `docs/research/multi-harness-installer.md` §5 ＋ `docs/MULTI_HARNESS_INSTALLER_SPEC.md` §8–§9：以 `zcode-plugin` 為唯一真源、Antigravity `2.43.1` 最小切片先行驗證、`minimax-code-plugin` 5 項退役硬閘門、風險回滾預案與 5 項待 Owner 拍板清單（P1–P5）。 |

---

## 二、驗證結果

1. **`node scripts/check-md-links.mjs .`**：通過（exit 0，含新增兩份文件內相對連結）。
2. **`check-doc-budget.py --root .`**：通過（exit 0，`violations: []`, `warnings: []`）。
3. **`git check-ignore -v`**：所有新增檔案無輸出。
4. **安裝態零改動確認**：本輪對 `~/.gemini/`、`~/.zcode/`、`~/.agents/`、`D:\Code\JTStudio\minimax-code-plugin` 皆僅做唯讀查詢；未納入沉澱改動（`.zcode/skills/plugin-update-acceptance/SKILL.md`）、`.agents/memory/inbox/` 與前序三份未追蹤 push 報告；未 push。
