# 任務報告：`siltloop` 新倉遷移規劃

- **執行日期**：2026-12-31
- **專案與工作目錄**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`）
- **任務檔**：`tasks/antigravity/261231_1510_siltloop_migration_plan.md`
- **操作邊界**：純規劃文件產出；未建新倉、未搬移任何檔案、未修改既有程式碼、未 push。

---

## 一、產出文件與七大章節涵蓋

已產出 `docs/research/siltloop-migration-plan.md`，完整覆蓋任務要求的 7 個面向：

1. **搬移清單（逐項檔案與實測行數）**：盤點 `installer/`（9 檔 / 1,315 行）、`scripts/{harness,check-md-links}.mjs`（2 檔 / 325 行）、三大自研插件（`memory-loop` 11 檔 / 2,082 行、`skill-forge` 10 檔 / 1,430 行、`project-guardrails` 12 檔 / 2,263 行）、自研技能與子智能體（剔除私倉實例後 12 檔 / 1,796 行）及 18 份對應測試（3,755 行），合計 **77 檔 / 13,094 行**，並標出各檔需去識別化的品牌／私倉字串位置。
2. **不搬清單與授權邊界**：明確排除 12 個 vendor skills（26 檔 / 2,240 行，`mattpocock/skills` 與 `architecture-diagram-generator`）、`plugins/impeccable/`（71 檔 / 22,132 行，Apache-2.0）、本機安裝態 9 份專有語言審查清單、所有 `JTStudio`/私有倉實例與 ZCode 市場專用腳本，確保 `siltloop` 為純 MIT、零第三方授權混合、零 runtime 外部依賴。
3. **組件與識別符改名表**：定義 `siltloop` CLI/`bin`、`jtstudio-code-review` → `cross-review`、鎖檔名 `.siltloop-lock.json` 與保留原名組件。
4. **新倉結構與 `package.json` / `bin` / CI**：給出目錄樹、零依賴 `package.json`（Node ≥ 22、`bin.siltloop`、`cwd` 無關）及 Ubuntu + Windows 雙平台 CI 矩陣設計。
5. **Phase 2 在新倉排程與退出閘門**：拆分為 M0（建倉搬移與去識別化）→ M1（落地 §8.1 三項工程硬要求）→ M2（補齊 Antigravity 全組件）→ M3（ZCode Adapter）→ M4（MiniMax Adapter），每階段附可驗證 Done Means。
6. **舊倉墓碑與 `minimax-code-plugin` 退役**：定義 `zcode-plugin` 凍結與墓碑路徑，並沿用既有 5 項硬閘門對齊 `minimax-code-plugin` 退役條件。
7. **風險與待 Owner 拍板清單（D1–D6）**：涵蓋雙倉漂移、乾淨初始提交、舊鎖檔遷移、去識別化守衛，以及 GitHub 歸屬、目錄名、審查技能新名、MIT 署名、舊倉最終形態與 `0.1.0` npm 佔名節奏。

---

## 二、驗證與提交

- `node scripts/check-md-links.mjs .`：通過（全倉相對連結 0 斷鏈）。
- `git check-ignore -v docs/research/siltloop-migration-plan.md tasks/antigravity/261231_1510_siltloop_migration_plan.md tasks/antigravity/261231_1510_siltloop_migration_plan_report.md`：無輸出。
- 僅提交上述 3 檔至 `main`，未納入工作區其他未相關修改，不執行 `git push`。
