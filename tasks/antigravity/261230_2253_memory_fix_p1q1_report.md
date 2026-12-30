# 任務報告：修 `memory-loop`＋`skill-forge` 複審 P1＋Q1

- **執行日期**：2026-12-30
- **專案與工作目錄**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`）
- **任務檔**：`tasks/antigravity/261230_2253_memory_fix_p1q1.md`
- **複審真源**：`docs/review/ZCODE_REREVIEW_261230_r1r2.md`（與派工檔 `tasks/zcode/261230_2214_rereview_r1r2.md` 一併留存入 commit）
- **版本號處理**：
  - `memory-loop`：維持 `1.2.0`（查本機鏡像仍為 `1.1.3`，無 `1.2.0` 半成品快照）。
  - `skill-forge`：查本機鏡像已拍 `1.2.2`，故改動 `scripts/skill-budget.mjs` 後依倉規四處同步升版為 **`1.2.3`**（`plugins/skill-forge/.zcode-plugin/plugin.json`、`marketplace.json`、`README.md`、`README.en.md`）。
- **提交狀態**：已入本地 commit，**未 push**；工作區未提交沉澱 `.zcode/skills/regression-proof/SKILL.md`、`.agents/memory/inbox/` 候選與前序兩份未追蹤 push 報告均未納入。

---

## 一、修復項目逐項對照

| ID | 修復內容與證據 |
|---|---|
| **P1（junction 入口靜默空跑）** | ① `plugins/memory-loop/hooks/lib/project.mjs` 與 `plugins/skill-forge/scripts/skill-budget.mjs` 的直接執行判定改為 `isDirectEntry(process.argv[1], import.meta.url)`，兩側皆先經 `realpathSync`（失敗回退 `resolve`）比對，消除 Windows junction（如 `~/.zcode -> D:\IDE\zcode-cache\.zcode`）造成 `argv[1]` 與 `import.meta.url` 字串不相等而靜默 exit 0 的缺陷；② 於 `tests/memory-p0p1.test.mjs` 新增實機 junction 測試（Windows 以 `mklink /J` 建暫時 junction，不污染本倉記憶），驗證經 junction 路徑調用 `project.mjs status`（有合法 JSON 輸出）、`project.mjs add`（成功寫入沙箱收件箱）與 `skill-budget.mjs --json`（有合法 JSON 輸出）全數通過。 |
| **Q1（歸檔出貨路徑守衛）** | 更新 `tests/memory-p0p1.test.mjs` 的 Git Bash 與 PowerShell 5.1 出貨頁面真跑測試：① 將 `$(touch PWN_A1)` / `` `touch PWN_A2` ``（Bash）與 `$(New-Item PWN_PA1)` / `` `New-Item PWN_PA2` ``（PowerShell）移進條目首行**前 48 字**（確保進入歸檔匹配片段）；② 獨立放置 `--cwd <otherRoot>` 誘餌條目與保留條目；③ PowerShell 用例另加**中文首行條目**歸檔驗證；④ 雙 shell 皆新增斷言：獨立工作目錄 `runCwd` 與倉根 `root` 均無任何 `PWN_*` 標記檔、本倉活躍檔精確移除目標條目並留下保留條目、歸檔檔含完整多行內容與中文條目、且 `otherRoot` 完好未動。 |

---

## 二、驗證數字

1. **`node --test tests/memory-p0p1.test.mjs`**：**11/11 全過**（0 失敗 / 0 跳過，6,226 ms；Git Bash、PowerShell 5.1 與實機 Windows `mklink /J` junction 測試全數通過）。
2. **`node --test tests/*.test.mjs`**：總計 170 條：**169 通過 / 1 失敗 / 0 跳過**（2,901 ms）；唯一失敗為既有 `tests/subagents.test.mjs:43`（Windows CRLF 檢出）。
3. **`node scripts/check-md-links.mjs .`**：`✅ 相对链接 87 个全部可达（30 个文件）`（exit 0）。
4. **`check-doc-budget.py`**：`exit 0`（`ok: true`, `violations: []`, `warnings: []`；`handoff: 1783 行 / 188827 B`、`instructions: 90 行 / 8728 B / 22 条指令`、`ledger: 2354 B / 6 行 / 6 活跃 / 0 死行 / 最长行 382 B`）。
5. **`node scripts/healthcheck.mjs --ci`**：A 面 4/4 綠（含 `memory-loop 1.2.0`、`skill-forge 1.2.3`）；C 面 `0 ERROR / 1 WARN`；M 面正常輸出 WARN；H 面 87/87 綠；G 面 2 項既有失敗（CRLF + PowerShell 環境無 `bash`）。
6. **`node scripts/healthcheck.mjs`（本機）**：18 項硬失敗（16 既有 + 2 預期 A 面版本待 GUI 更新：`memory-loop 1.2.0 ≠ 1.1.3`、`skill-forge 1.2.3 ≠ 1.2.2`）。

---

## 三、紅線確認

- vendor 本體零改動（`tests/vendored-skills.test.mjs` 全過）。
- 本機安裝態 9 份語言清單未刪、未入倉。
- `.zcode/skills/regression-proof/SKILL.md` 與 `.agents/memory/inbox/` 候選未納入本 commit。
- 未 push。
