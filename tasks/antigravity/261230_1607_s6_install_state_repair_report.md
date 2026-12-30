# 任務報告：S6 安裝態修復（doc-protocol 重裝＋子智能體安裝＋architecture-diagram 出處）

- **執行日期**：2026-12-30
- **專案與工作目錄**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`）
- **任務檔**：`tasks/antigravity/261230_1607_s6_install_state_repair.md`
- **審查依據**：`docs/review/ZCODE_REVIEW_261230_plugin_update.md` S6
- **提交範圍**：本任務以本機安裝態為主，倉內僅提交本任務檔與本報告（未修改倉內既有文件與程式碼，**未 push**）。

---

## 一、工作清單逐項對照

| # | 任務項 | 狀態 | 執行結果與證據 |
|---|---|---|---|
| 1 | `doc-protocol` 重裝 | ✅ 完成 | 查明 `~/.agents/skills/` 既有 7 個目錄均為實體複製（無 symlink 慣例），故自 `skills/doc-protocol/` 遞迴複製至 `C:\Users\Ben\.agents\skills\doc-protocol\`。4 份檔案逐檔比對 raw SHA256 與 LF 正規化 SHA256 皆 100% 吻合（見第二節）。 |
| 2 | 四份子智能體安裝 | ✅ 完成 | `C:\Users\Ben\.zcode\agents\` 原不存在，新建後依 `subagents/README.md` 僅複製四份成品定義（`implementer.md`、`researcher.md`、`spec-reviewer.md`、`standards-reviewer.md`，排除 `README.md` 與 `AGENTS.md`）。4 檔齊全且 `healthcheck` F 面全綠。 |
| 3 | `architecture-diagram` 出處查核（只查不改） | ✅ 完成 | 詳見第三節。已查明作者與授權聲明（`Cocoon AI` / `MIT License` / `Version 1.1`），但缺獨立 `LICENSE` 檔與上游 repo URL；依紅線不入倉、不刪除。 |
| 4 | 驗證 `node --test` 與 `healthcheck.mjs` | ✅ 完成 | `node --test` 由 `150 過 / 7 跳過` 變為 **`157 過 / 0 跳過`**（1 既有失敗不變）；`healthcheck` D 面體量閘與 F 面 `doc-protocol` + 4 份子智能體全轉綠（見第四節）。 |
| 5 | 撰寫報告並僅提交任務檔與報告 | ✅ 完成 | 本報告與任務檔一同提交，未 push；前序未追蹤之 `261230_1635_archive_rereview_and_push_report.md` 維持原樣不納入。 |

---

## 二、安裝態逐檔比對結果

### A. `doc-protocol`（`skills/doc-protocol/` ↔ `C:\Users\Ben\.agents\skills\doc-protocol\`）

比對口徑：同時比對工作樹原始位元組 SHA256（對應 `healthcheck.mjs` F 面逐字節判據）與 CRLF→LF 正規化後 SHA256（對應 git blob 內容）：

| 相對路徑 | 大小（倉內／安裝態） | Raw SHA256（前 12 碼） | LF 正規化 SHA256（前 12 碼） | 判定 |
|---|---|---|---|---|
| `SKILL.md` | 30,897 / 30,897 B | `c07524ddeaed`（一致） | `8bb74facb628`（一致） | ✅ 一致 |
| `assets/check-doc-budget.py` | 35,437 / 35,437 B | `4974be1f8723`（一致） | `3362c838ec8f`（一致） | ✅ 一致 |
| `references/evidence.md` | 19,168 / 19,168 B | `77c8efdfec8a`（一致） | `90b9e04efc1c`（一致） | ✅ 一致 |
| `references/stock-agent.md` | 12,895 / 12,895 B | `55da4240597c`（一致） | `ccd0861ef6b9`（一致） | ✅ 一致 |

### B. 子智能體（`subagents/` ↔ `C:\Users\Ben\.zcode\agents\`）

| 檔案 | 大小（安裝態） | `healthcheck` F 面判定 |
|---|---|---|
| `implementer.md` | 1,381 B | ✅ 分发源 = 安装态 |
| `researcher.md` | 1,710 B | ✅ 分发源 = 安装态 |
| `spec-reviewer.md` | 1,397 B | ✅ 分发源 = 安装态 |
| `standards-reviewer.md` | 3,679 B | ✅ 分发源 = 安装态 |

> 註：依 `subagents/README.md`，ZCode 需開新會話才會讀取 `~/.zcode/agents/` 新增之定義。

---

## 三、`architecture-diagram` 出處與授權判定（只查不改）

- **安裝態路徑與檔案**：
  - `C:\Users\Ben\.agents\skills\architecture-diagram\SKILL.md`（8,383 B）
  - `C:\Users\Ben\.agents\skills\architecture-diagram\resources\template.html`（17,492 B）
- **檔案內出處／授權線索**：
  - `SKILL.md` 第 10 行明文記載：
    `> **Version 1.1** · MIT License · Authored by [Cocoon AI](mailto:hello@cocoon-ai.com)`
  - `resources/template.html` 內無額外作者、版權或授權宣告。
- **本機其他副本與 git 歷史**：
  - `~/.zcode/skills/`、`~/.claude/skills/`、`~/.codex/skills/`、`~/.gemini/config/skills/`、`~/.gemini/antigravity/skills/` 均無副本。
  - `zcode-plugin` 完整 git 歷史中，除 2026-12-30 本輪任務與審查報告（`ac57954`、`1e9af22`、`9b2c2d8`、`6fdef66`）提及外，從未在倉內存在過。
- **授權判定**：
  - **可辨識來源與授權聲明**：作者為 **Cocoon AI**（`hello@cocoon-ai.com`），版本 1.1，聲明為 **MIT License**。
  - **缺口**：目錄內缺少完整 `LICENSE` 全文與上游 repository URL／commit hash。若未來決定 vendor 入 `zcode-plugin`，建議先補齊上游 repo 來源與完整 MIT `LICENSE` 文字；本任務依紅線**不入倉、不刪除**。

---

## 四、驗證結果（修復前後對照）

### A. `node --test tests/*.test.mjs`

| 項目 | 修復前 | 修復後 |
|---|---|---|
| Total | 158 | 158 |
| Pass | 150 | **157**（+7） |
| Fail | 1（既有 `tests/subagents.test.mjs:43` CRLF） | 1（同前，既有） |
| Skipped | 7（`doc-protocol` 未裝） | **0**（7 條跨側 Python 測試全轉跑並通過） |

### B. `node scripts/healthcheck.mjs`（D 面與 F 面變化）

- **D 面（文档体量闸 `doc-protocol check-doc-budget.py`）**：
  - 修復前：`⏭️ 本机未装 doc-protocol 技能，跳过`
  - 修復後：**`✅ exit 0`**（`ledger: 1473 B / 3 行 / 3 活跃 / 0 死行 / 最长行 382 B`）
- **F 面（分发源 ↔ 安装态）**：
  - `doc-protocol`：由 `⏭️ 本机未安装，跳过` → **`✅ 分发源 = 安装态（.agents/skills/doc-protocol）`**
  - 四份子智能體（`implementer.md`、`researcher.md`、`spec-reviewer.md`、`standards-reviewer.md`）：全部由 `⏭️ 本机未安装，跳过` → **`✅ 分发源 = 安装态（~/.zcode/agents/<name>.md）`**
  - 既有紅面（12 項硬失敗，本任務未動）：
    - B 面（4 項）：4 個插件安裝緩存逐字節差異（CRLF/LF 等）。
    - F 面（6 項）：`jtstudio-code-review`（9 份語言清單僅安裝態有，已知保留）、`codebase-design`、`domain-modeling`、`grilling`、`tdd`、`writing-for-agents`。
    - G 面（2 項）：`node --test` exit 1（`subagents.test.mjs` CRLF）、`bash` 套件 exit 127（PowerShell PATH 無 `bash`）。

---

## 五、倉內文件建議（未自行修改）

- `AGENTS.md` 寫的 `~/.agents/skills/doc-protocol` 經本次重裝後已與本機實際安裝位一致，**無需修改 `AGENTS.md`**。
- 若日後希望消除本機 `healthcheck` B/F 面與 `tests/subagents.test.mjs` 的 Windows CRLF 偽差異，可於獨立任務評估加入 `.gitattributes` 規範 `* text=auto eol=lf`（本任務不處理）。
