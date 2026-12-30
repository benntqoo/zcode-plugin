# 任務報告：修 `memory-loop` 複審 R1 正式收法＋R2＋R5

- **執行日期**：2026-12-30
- **專案與工作目錄**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`）
- **任務檔**：`tasks/antigravity/261230_2208_memory_fix_r1r2.md`
- **複審真源**：`docs/review/ZCODE_REREVIEW_261230_memory_fix.md`（與派工檔 `tasks/zcode/261230_2123_rereview_memory_fix.md` 一併留存入 commit）
- **版本號狀態**：`memory-loop` 維持 `1.2.0`（本機市場鏡像仍為 `1.1.3`）。
- **提交狀態**：已入本地 commit，**未 push**。

---

## 一、修復項目逐項對照

| ID | 修復內容與證據 |
|---|---|
| **R1（阻擋，正式收法）** | ① `project.mjs` 的 `add` 與 `archive` 新增 `--stdin-json`（`archive` 另補 `--match-file`），所有記憶載荷改走標準輸入 JSON，不再拼進 shell argv；② `viewer.mjs` 的 `serializePayloadJson` 與頁面內聯 `safeJsonLine` 將 `'` 與所有非 ASCII 字元（含彎引號 `‘` U+2018、`’` U+2019、`‛` U+201B 與中文）轉為純 7-bit ASCII 的 `\uXXXX`（同時避開 PowerShell 5.1 彎引號定界與 GBK 管線編碼失真）；③ 檢視器複製指令一律輸出 Bash 單引號 heredoc（`<<'MEMLOOP_EOF'`）或 PowerShell 單引號 here-string（`@' ... '@ | node ... --stdin-json`）；④ 伺服器端預先計算每條歸檔指令 `archiveCmd.{bash,pwsh}` 與 `addHead.{bash,pwsh}`，移除頁面重複跳脫邏輯與未要求的 `<details open>`。 |
| **R2（應修）** | ① `findGitBash()` 改多來源探測（`EXEPATH`、`SHELL`、`git --exec-path`、`where.exe bash`、常見 C/D 盤路徑），找不到改以 `t.skip(...)` 明示，不再靜默通過；② `evalViewerInDom` 抽出生成 HTML 的內聯腳本於 `vm` 替身 DOM 運行，直接取按鈕實際輸出至真實 Git Bash（`D:/Env/Git/bin/bash.exe`，stdin 模擬貼上）與 PowerShell 5.1（`-EncodedCommand`）真跑，驗證含彎引號／反引號／`$()`／單雙引號／`--cwd` 誘餌／`/api/v2`／`a\\b`／尾反斜槓載荷全部原樣、零執行、不改別倉（同時收掉 R4）；③ 使用 `pluginFile(import.meta.url, "../plugins/memory-loop/hooks/lib/project.mjs")` 取入口（讓 `accept-plugin-update.mjs` C 面可選中）；④ 補回 `archive` 的 `replaced_by` 斷言；⑤ 新增 `node scripts/healthcheck.mjs --ci` 子行程斷言輸出含 `[M] memory-loop 审计`。 |
| **R5（九面說明同步）** | 同步 7 處「八面→九面」與 `healthcheck.mjs` 頭注：`scripts/healthcheck.mjs:11`、`README.md:32`/`:193`、`README.en.md:32`/`:193`、`CONTRIBUTING.md:27`、`.zcode/skills/plugin-update-acceptance/SKILL.md:18`/`:46`，並於 `plugins/memory-loop/README.md` 補上 `--stdin-json`、`--match-file` 與 heredoc/here-string 說明。 |

---

## 二、驗證數字

1. **`node --test tests/memory-p0p1.test.mjs`**：**10/10 全過**（0 失敗 / 0 跳過，1,806 ms；Git Bash 與 PowerShell 5.1 皆真跑通過）。
2. **`node --test tests/*.test.mjs`**：總計 169 條：**168 通過 / 1 失敗 / 0 跳過**（2,052 ms）；唯一失敗為既有 `tests/subagents.test.mjs:43`（Windows CRLF 檢出）。
3. **`node scripts/check-md-links.mjs .`**：`✅ 相对链接 87 个全部可达（29 个文件）`（exit 0）。
4. **`check-doc-budget.py`**：`exit 0`（`ok: true`, `violations: []`, `warnings: []`；`handoff: 1783 行 / 188827 B`、`instructions: 90 行 / 8728 B / 22 条指令`、`ledger: 2354 B / 6 行 / 6 活跃 / 0 死行 / 最长行 382 B`）。
5. **`node scripts/healthcheck.mjs --ci`**：A/C/M/H 全正常（M 面輸出 `⚠️ MEMORY.md 3487/4000 (87%)` + 1 斷徑 WARN）；G 面 2 項既有失敗（CRLF + PowerShell 環境無 `bash`）。
6. **`node scripts/healthcheck.mjs`（本機）**：17 項硬失敗（16 既有 + 1 預期 A 面 `memory-loop 1.2.0 ≠ 激活 1.1.3`）。
7. **本倉實跑 `view`**：重產 `.agents/memory/.viewer.html`（36,920 B，13 條目含完整延續行與預算歸檔指令，已由 `.gitignore:47` 忽略）。

---

## 三、紅線確認

- vendor 本體零改動（`tests/vendored-skills.test.mjs` 全過）。
- 本機安裝態 9 份語言清單未刪、未入倉。
- 未 push（前序兩份未追蹤 push 報告維持未納入）。
