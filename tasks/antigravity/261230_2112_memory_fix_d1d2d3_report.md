# 任務報告：修 `memory-loop` P0+P1 審查 D1＋D2＋D3＋S5/S7

- **執行日期**：2026-12-30
- **專案與工作目錄**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`）
- **任務檔**：`tasks/antigravity/261230_2112_memory_fix_d1d2d3.md`
- **審查真源**：`docs/review/ZCODE_REVIEW_261230_memory_p0p1.md`（與派工檔 `tasks/zcode/261230_2043_review_memory_p0p1.md` 一併留存入 commit）
- **版本號狀態**：`memory-loop` 維持 `1.2.0`（本機市場鏡像仍為 `1.1.3`，尚未拍到 `1.2.0`，無需再升版）。
- **提交狀態**：已入本地 commit，**未 push**。

---

## 一、修復項目逐項對照

| ID | 修復內容與證據 |
|---|---|
| **D1（阻擋）** | ① `viewer.mjs` 以 `fileURLToPath(new URL("./project.mjs", import.meta.url))` 解析真實 `project.mjs` 絕對路徑（`CLI_ABS_PATH`），並一併帶 `--cwd <repoRoot>`；② 移除 `JSON.stringify` 拼引數，改以 `quoteShellArg` 依目標 shell 做單引號跳脫（Bash：`'` → `'\''`；PowerShell 5.1：`'` → `''` 且 `"` → `\"` 以防 PS 5.1 原生命令吞雙引號），前端提供 Bash / PowerShell 格式切換；③ `memory-ops.mjs` `formatInboxHint` 與 `recall-memory.mjs` 注入文案全面去除 `$ML` 佔位符；④ 新增實機測試：含反引號、`$()`、`$HOME`／`$env:USERNAME`、雙引號與單引號之載荷，在真實 Git Bash 與 PowerShell 5.1 執行皆原樣寫入／歸檔且 0 指令替換執行。 |
| **D2（應修）** | `memory-ops.mjs` `parseMemoryEntries` 改為欄首 `- `／`* ` 列表行＋縮進延續行（含縮進子項）為單一邏輯條目，記錄 `startLine`/`endLine`；`archiveEntry` 改用同解析器整段移出並整段歸檔（0 孤兒延續行）；`viewer.mjs` 改共用 `parseMemoryEntries`（本倉重產 `.viewer.html` 由 17,072 B 增至 24,648 B，13 條目皆含完整 29 行延續內容）。 |
| **D3（應修）** | `scripts/healthcheck.mjs` 將 `checkMemoryAudit` 移出 `checkBudget` 並 export，獨立為 `M] memory-loop 审计` 由主流程呼叫且自帶 `try/catch`，在 `--ci` 與未裝 `doc-protocol` 環境均執行（WARN 不阻擋）；`AGENTS.md:67` 同步補註 `M 记忆审计（含 --ci）`。 |
| **S5（文件漂移）** | ① 注入文案與檢視器去除 `$ML`；② `commands/memory-loop.md` 註明 `.viewer.html`／`.MEMORY.md.bak` 僅本倉 `.gitignore` 已忽略，他倉需自行加忽略規則；③ `viewer.mjs` 改「`confidence（可选，不填则不写入）`」；④ `plugins/memory-loop/README.md` 入庫表補列 `topics/`、`archive/` 與 `.viewer.html`/`.MEMORY.md.bak`，並補齊 `--out`、`--max-chars`、`--threshold`、`--max-age`、`--stale-days`、`--content` 六個旗標與 `--topic` 不掃 `archive/`、`--` 分隔符說明；⑤ `commands/memory-loop.md` 蒸餾兩階段確認與原子寫入兩處軟措辭均改為「**必须**」。 |
| **S7（測試缺口）** | `tests/memory-p0p1.test.mjs` 補齊至 9 條：D1 Bash＋PowerShell 真機防注入測試、D2 多行整段歸檔與檢視器測試、D3 `checkMemoryAudit` 獨立測試、具鑑別力之排序測試（帶／不帶 `changedPaths` 輸出確有差異、`[pin]` 與 `## 核心` 分開驗證、含輸出長度斷言）、`parseArgs` 全 5 新子命令與 `--` 接線及失敗路徑與 `archive/` 內 `.tmp` 檢查。 |

---

## 二、驗證數字

1. **`node --test tests/memory-p0p1.test.mjs`**：**9/9 全過**（432 ms）。
2. **`node --test tests/*.test.mjs`**：總計 168 條：**167 通過 / 1 失敗 / 0 跳過**（1,294 ms）；唯一失敗為既有 `tests/subagents.test.mjs:43`（Windows CRLF 檢出）。
3. **`node scripts/check-md-links.mjs .`**：`✅ 相对链接 87 个全部可达（28 个文件）`（exit 0）。
4. **`check-doc-budget.py`**：`exit 0`（`ok: true`, `violations: []`, `warnings: []`；`handoff: 1783 行 / 188827 B`、`instructions: 90 行 / 8728 B / 22 条指令`、`ledger: 2354 B / 6 行 / 6 活跃 / 0 死行 / 最长行 382 B`）。
5. **`node scripts/healthcheck.mjs --ci`**：
   - A 面 4/4 綠（CI 跳過激活口徑）；C 面 `0 ERROR / 1 WARN`；**M 面 `memory-loop 审计` 成功執行**（`⚠️ MEMORY.md 3487/4000 (87%)` + 1 處斷徑 WARN，不阻擋）；H 面 87/87 綠；G 面 2 項既有失敗（`subagents.test.mjs` CRLF 與本機 PowerShell `bash` exit 127）。
6. **`node scripts/healthcheck.mjs`（本機）**：共 17 項硬失敗（16 既有 + 1 預期 A 面 `memory-loop 1.2.0 ≠ 激活 1.1.3`）；M 面正常輸出 WARN。
7. **本倉實跑 `view`**：生成 `.agents/memory/.viewer.html`（24,648 B，13 條目含完整延續行，`has $ML = False`，已由 `.gitignore:47` 忽略）。

---

## 三、紅線確認

- vendor 本體零改動（`tests/vendored-skills.test.mjs` 全過）。
- 本機安裝態 9 份語言清單未刪、未入倉。
- 未 push（前序兩份未追蹤 push 報告維持未納入）。
