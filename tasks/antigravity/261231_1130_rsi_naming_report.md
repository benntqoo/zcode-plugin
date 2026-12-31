# 任務報告：RSI 自主學習沉澱優化調研與開源命名候選

- **執行日期**：2026-12-31
- **專案與工作目錄**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`）
- **任務檔**：`tasks/antigravity/261231_1130_rsi_naming.md`
- **操作紅線**：只調研寫文件，**未實作程式碼、未改本機安裝態、未 push**。

---

## 一、三項必查交付對照

| # | 必查項 | 狀態 | 位置與核心結論 |
|---|---|---|---|
| 1 | 七大 RSI / 自主技能沉澱機制（觸發、入庫驗證、回饋計分、退役、檢索＋實測數據與來源） | ✅ 完成 | `docs/research/rsi-sedimentation-and-naming.md` §1：彙整 Voyager（去驗證降 73%、3.3× 物品）、Reflexion（HumanEval 91.0% Pass@1、ALFWorld +22%）、ExpeL（`ADD`/`UPVOTE`/`DOWNVOTE`/`EDIT` 計分淘汰）、AWM（WebArena +51.1%、Mind2Web +24.6%）、SkillWeaver（WebArena +31.8%、遷移弱模型 +54.3%）、SkillRL（+15.3%、token 壓縮 10–20%）、ACE（Agent +10.6%、Delta Playbook 防上下文崩塌）。 |
| 2 | 對照 `skill-forge`/`memory-loop` 缺口（含 511 候選教訓）與優化規格草案 | ✅ 完成 | `docs/research/rsi-sedimentation-and-naming.md` §2：提出 v2 演進草案（外部訊號觸發 `test_red_to_green`/`review_finding`/`user_correction`、入庫 `verify` 閘、ExpeL 式 `UPVOTE`/`DOWNVOTE` 命中回饋計分、ACE 式 Delta 退役與矛盾標記、5 項價值量測指標含 SNR ≥ 60%）。 |
| 3 | 10 個開源命名候選（不帶 JTStudio、npm/GitHub 實查、風險評分與前三推薦） | ✅ 完成 | `docs/research/rsi-sedimentation-and-naming.md` §3：實查 npm registry 與 GitHub User/Org/Repo（2026-12-31 11:33 +08），剔除已佔用的 `agentloom`，評選 10 個候選，推薦前三：**`siltloop`**（首選）、**`harnsieve`**（三處全空 0 同名）、**`cortexkiln`**（三處全空 0 同名）。 |

---

## 二、驗證與提交

1. **`node scripts/check-md-links.mjs .`**：通過（exit 0）。
2. **`check-doc-budget.py --root .`**：通過（exit 0）。
3. **`git check-ignore -v`**：新增文件無輸出。
4. **範圍控制**：僅提交 `docs/research/rsi-sedimentation-and-naming.md`、`tasks/antigravity/261231_1130_rsi_naming.md` 與本報告；未納入沉澱（`.zcode/skills/plugin-update-acceptance/SKILL.md`）、`.agents/memory/inbox/`、前序未追蹤 push 報告與 `tasks/zcode/261231_1123_review_phase1.md`；未 push。
