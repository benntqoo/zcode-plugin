# 任務報告：組件連動圖＋審查連動檢查項（卡 #158）

- **執行日期**：2026-12-31
- **專案與工作目錄**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`）
- **任務檔**：`tasks/antigravity/261231_0201_linkage.md`
- **推送狀態**：**未 push**（依任務指示，僅本地 commit，待 ZCode 審查）

---

## 一、工作清單逐項對照

| # | 項目 | 狀態 | 執行結果與證據 |
|---|---|---|---|
| 1 | 產出組件連動圖文件並於 README 連結 | ✅ 完成 | ① 新增 `docs/linkage-map.md`（含 Mermaid 全局連動拓撲圖、激活態基準快照、Hooks／Commands／Skills 與 Subagents 三組連動矩陣、共享狀態與高風險耦合點、L1–L5 驗證層級對照）；② 於 `README.md` 與 `README.en.md` 文件導航表補上連結（`docs/linkage-map.md`）。 |
| 2 | 審查任務模板與 `jtstudio-code-review` skill 源加固定連動檢查項，同步安裝態並 diff 驗證 | ✅ 完成 | ① `skills/jtstudio-code-review/SKILL.md`（升至 `v1.2.0`）新增固定步驟 `7. Linkage check`（觸發鏈／共享狀態／驗證層級）並於 `Inputs` 連結派工模板；② 新增 `skills/jtstudio-code-review/references/review-task-template.md`（審查派工模板，含三項固定連動檢查項）；③ `skills/jtstudio-code-review/references/report-template.md` 第 4 節升級為「連動與回歸檢查」含三項必答；④ `skills/README.md` 同步 `v1.2.0` 與模板連結；⑤ 同步 3 份檔案至 `C:\Users\Ben\.agents\skills\jtstudio-code-review\`，逐位元組 `Buffer.compare` 全等，且安裝態專有 9 份語言清單完好保留（`references/` 共 11 檔）。 |
| 3 | 反映 `memory-loop` 1.2.0、`skill-forge` 1.2.3 激活態與 `metadataBudget` 修復 | ✅ 完成 | `docs/linkage-map.md` 第一節與拓撲圖／矩陣已反映 `memory-loop` 1.2.0（P0/P1＋junction realpath）、`skill-forge` 1.2.3（junction realpath）、`~/.zcode/cli/config.json` `skills.metadataBudget: 30000`（裸正數修復與新會話帶回描述）及 `accept-plugin-update.mjs` Node 24 PASS；版本與數字遵守 `doc-protocol` 指向真值檔與實測命令。 |
| 4 | 本地 commit，不 push；排除沉澱與 inbox | ✅ 完成 | 僅提交本任務 9 檔，未納入 `.agents/memory/inbox/` 與前序兩份未追蹤 push 報告；未 push。 |

---

## 二、驗證結果

1. **安裝態逐位元組 diff（`skills/jtstudio-code-review/` ↔ `C:\Users\Ben\.agents\skills\jtstudio-code-review\`）**：
   - `SKILL.md`：`9,434 B`，`byteEqual = true`
   - `references/report-template.md`：`1,727 B`，`byteEqual = true`
   - `references/review-task-template.md`：`1,286 B`，`byteEqual = true`
   - 安裝態 `references/` 檔數：`11`（2 份同步模板 + 9 份既有語言清單完整保留）
2. **`node scripts/check-md-links.mjs .`**：`✅ 相对链接 89 个全部可达（34 个文件）`（exit 0）。
3. **`check-doc-budget.py --root .`**：`exit 0`（`ok: true`, `violations: []`, `warnings: []`；`handoff: 1783 行 / 188827 B`、`instructions: 90 行 / 8728 B / 22 条指令`、`ledger: 2354 B / 6 行 / 6 活跃 / 0 死行`）。
4. **`node --test --test-reporter=tap tests/vendored-skills.test.mjs tests/skill-parity.test.mjs`**：`10/10` 全過（`# pass 10 / # fail 0`，106.6 ms）。
5. **`node --test --test-reporter=tap tests/*.test.mjs`**：`171` 條中 **`170` 通過 / `1` 失敗 / `0` 跳過**（唯一失敗為既有 Windows CRLF `not ok 161` `tests/subagents.test.mjs`）。
6. **`git check-ignore -v`**：所有新增檔案無輸出。
