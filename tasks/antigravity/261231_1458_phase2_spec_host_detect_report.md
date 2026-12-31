# 任務報告：補齊 Phase 2 三項工程硬要求規格

- **執行日期**：2026-12-31
- **專案與工作目錄**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`）
- **任務檔**：`tasks/antigravity/261231_1458_phase2_spec_host_detect.md`
- **改動範圍**：僅規格文件 `docs/MULTI_HARNESS_INSTALLER_SPEC.md`（未動任何實作碼）。

---

## 一、規格更新摘要

於 `docs/MULTI_HARNESS_INSTALLER_SPEC.md` 第八節更新 Phase 2 交付物與退出閘門，並新增 **§8.1 Phase 2 硬性工程要求（實機驗證沉澱）**，涵蓋三項硬要求：

1. **宿主運行偵測（Host Running Detection）**：
   - 新增唯讀偵測模組（如 `installer/core/host-detect.mjs`）與各 Adapter 的 `hostProcesses` 特徵宣告。
   - `install` / `update` / `uninstall` 寫盤前跨平台查詢目標 IDE 進程（零外部依賴、逾時保護、失敗 fail-open 標記 `unknown`）並預判目標目錄句柄占用。
   - 目標 IDE 運行中時，明確輸出人讀提示與 `--json` `hostRunning` 欄位，標示降級熱更新策略（含提醒重開新會話／重啟生效）或要求先關閉指定進程；`doctor` / `list` 以 `INFO` 回報。
2. **`EPERM` / `EBUSY` 降級逐檔原子寫入（免關 IDE 熱更新）**：
   - `copy` 模式於目錄級 `renameSync` 遇 `EPERM`/`EBUSY`（如運行中 IDE 持有 `fs.watch` 監聽句柄）且通過前置無衝突檢查（保留 N1）時，自動降級為逐檔原子寫入。
   - 維持先暫存渲染與 JSON 校驗，按 `codePointSort` 逐檔「同目錄暫存檔 → `renameSync`」覆蓋並具單檔失敗回滾、嚴格 R3/`owned-only` 清理 `prevOwned \ nextOwned`、重算 `renderedSha256` 後原子更新鎖檔，並於輸出標記 `swapStrategy` 與降級原因。
3. **配置目錄動態識別＋CLI `cwd` 無關（`bin` 入口）**：
   - 各 `HarnessAdapter.detect(ctx)` 依「CLI 覆寫 → 環境變數／官方設定指標 → 預設候選＋`lstatSync`/`realpathSync` 解析 junction/symlink」動態探測配置根、插件／技能／子智能體目錄與安裝態，回傳標準化結構與 `probeTrace[]`。
   - `doctor`（及 `list`）於執行 D1–D6 檢查前優先報告動態識別出的路徑與安裝態摘要（含 `--json` `detected[]`）。
   - 真源定位一律基於 `import.meta.url` 經 `realpathSync` 解析，與 `process.cwd()` 解耦（`--scope user` 任意目錄執行一致）；於根 `package.json` 宣告零依賴 `bin` 入口（對應 P1 Phase 2 目標），並納入跨 `cwd` 與 symlink 入口測試。

---

## 二、驗證與提交

- `node scripts/check-md-links.mjs .`：通過（相對連結全數可達）。
- `git check-ignore -v docs/MULTI_HARNESS_INSTALLER_SPEC.md tasks/antigravity/261231_1458_phase2_spec_host_detect.md tasks/antigravity/261231_1458_phase2_spec_host_detect_report.md`：無輸出（均未被忽略）。
- 僅提交上述 3 檔，不納入工作區其他未相關修改，不執行 `git push`。
