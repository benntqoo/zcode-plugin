# 任務報告：修復 skills.metadataBudget 與 Node 24 測試計數假紅

- **執行日期**：2026-12-31
- **專案與工作目錄**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`）
- **任務檔**：`tasks/antigravity/261231_0019_fix_budget_false_red.md`
- **依據**：`docs/review/ZCODE_ACTIVATION_261230.md` 6.1 與 6.2
- **推送狀態**：**未 push**（依任務指示，僅本地 commit）

---

## 一、工作清單逐項對照

| # | 項目 | 狀態 | 執行結果與證據 |
|---|---|---|---|
| 1 | 備份並更新 `C:\Users\Ben\.zcode\cli\config.json`（6.1） | ✅ 完成（新會話清單未驗） | ① 先備份為 `C:\Users\Ben\.zcode\cli\config.json.bak_261231`（928 B）；② 加回 `"skills": { "metadataBudget": 30000 }`（裸正數，非字串），`plugins` 與 `mcp` 逐欄位保留不動；③ 實測 JSON 合法、`typeof cfg.skills.metadataBudget === "number"`、`plugins`/`mcp` 與備份 `deepStrictEqual`；④ 實跑安裝態 `skill-budget.mjs --json` 已讀到 `budget: 30000`（`total: 10144`、`34%`；非 ZCode 宿主環境不含應用自帶條目）。**未驗項**：技能清單是否帶回描述須待使用者開新 ZCode 會話確認。 |
| 2 | 修復 `healthcheck.mjs` G 面與 `accept-plugin-update.mjs` C 面 Node 24 計數解析（6.2） | ✅ 完成 | ① `scripts/accept-plugin-update.mjs` 新增導出純函數 `parseNodeTestCounts(out)`（同時相容 TAP `# pass N`/`# fail N` 與 Node 24 預設 spec `ℹ pass N`/`ℹ fail N`，並剝除 ANSI 轉義）；② `accept-plugin-update.mjs` C 面與 `healthcheck.mjs` G 面子進程均加上 `--test-reporter=tap` 並共用 `parseNodeTestCounts`；③ `tests/acceptance.test.mjs` 新增單測覆蓋 TAP、spec、含 ANSI 與空字串四種輸入。 |
| 3 | 留存文件入 commit、不 push | ✅ 完成 | 將代碼與測試改動連同 `docs/review/ZCODE_ACTIVATION_261230.md`、`tasks/zcode/261230_2321_activation_acceptance.md`、`tasks/antigravity/261231_0019_fix_budget_false_red.md` 與本報告一併入本地 commit；不 push。`.agents/memory/inbox/` 未納入（本輪無未追蹤沉澱或 push 報告）。 |

---

## 二、實跑驗證結果

1. **`config.json` 與 `skill-budget.mjs` 驗證**：
   - `JSON.parse` 合法，`skills.metadataBudget === 30000`（`typeof === "number"`），`plugins` 與 `mcp` 與 `config.json.bak_261231` 完全一致。
   - 安裝態 `C:\Users\Ben\.zcode\cli\plugins\cache\zcode-plugin\skill-forge\1.2.3\scripts\skill-budget.mjs --json`：`{"budget":30000,"total":10144,"pct":34}`。
   - **未驗**：新開 ZCode 會話的技能清單是否恢復顯示描述（待使用者開新會話目視確認）。
2. **`node scripts/accept-plugin-update.mjs`（證明 C 面假紅消除）**：
   - **結果**：`== 插件更新验收: PASS ==`（exit 0）。
   - **C 面輸出**：`✅ 47 条全过（跑在激活的安装缓存上）`（修前為假紅 `❌ exit 0，通过 ? / 失败 ?`）。
3. **`node scripts/healthcheck.mjs` 與 `--ci`（證明 G 面計數解析修復）**：
   - **G 面輸出**：`❌ node --test：exit 1，通过 169 / 失败 2`（修前為 `通过 ? / 失败 ?`），並正確列出 2 條既有 `not ok` 失敗項（`not ok 23` 跨日至 2026-12-31 的到期測試、`not ok 161` 既有 Windows CRLF `subagents.test.mjs`）；不再因計數解析失敗產生 `? / ?` 假紅。
   - **D 面**：`exit 0`；**H 面**：`✅ 相对链接 87 个全部可达（32 个文件）`。
4. **`node --test --test-reporter=tap tests/acceptance.test.mjs`**：
   - `12/12` 全過（`# pass 12` / `# fail 0`，71 ms）。
5. **`git check-ignore -v`**：所有新增留存檔案均無輸出（未命中忽略規則）。
