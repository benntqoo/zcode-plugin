# 單倉多 Harness 命令安裝器規格（MULTI_HARNESS_INSTALLER_SPEC）

- **狀態**：Draft（待 Owner 審閱與拍板；僅規格，未實作）
- **依據調研**：[docs/research/multi-harness-installer.md](research/multi-harness-installer.md)
- **目標倉庫**：`zcode-plugin`（單一真源，零破壞相容現有 ZCode 本地插件市場）
- **日期**：2026-12-31

---

## 一、目標、非目標與硬紅線

### 1.1 目標

1. **一條命令跨 Harness 安裝／更新／卸載／體檢**：以 `node scripts/harness.mjs <cmd>`（後續可選封裝 npm `bin`）將 `zcode-plugin` 的插件邏輯、技能與子智能體分發到 Antigravity、ZCode、MiniMax Code、Claude Code、Cursor、Codex。
2. **單一業務真源（Single Source of Truth）**：現有 `plugins/`、`skills/`、`subagents/` 維持唯一業務實作；各 harness 僅靠薄 Adapter（清單轉譯＋薄 shim＋路徑映射）適配，不再維護獨立移植倉。
3. **確定性與可回滾**：鎖檔（SHA-256 樹哈希）、寫前強制備份、原子替換、`owned-only` 卸載、顯式能力降級回報。

### 1.2 非目標

- 不替代 ZCode GUI 內建的插件市場快取拷貝（ZCode adapter 絕不手動竄改 `~/.zcode/cli/plugins/cache/`，而是管理技能／子 agent 同步、預算核查與導引 GUI 更新）。
- 不導入外部 runtime 依賴（維持純 Node.js ≥ 22 ESM，零 `node_modules` 即可執行）。
- 不覆蓋、不刪除使用者既有未登記檔案（例如本機 `~/.agents/skills/jtstudio-code-review/references/` 的 9 份專有語言清單）。

### 1.3 硬紅線

1. **絕不靜默丟棄能力**：目標 harness 不支援某能力（如無斜槓命令、無用戶級 `AGENTS.md`）時，必須按 Adapter 降級表顯式降級或輸出 `DEGRADED` 報告。
2. **絕不靜默改壞宿主設定**：所有 JSON/TOML 合併必須走「備份 → 白名單鍵合併 → `.tmp` 寫入 → 語法與未改區塊 `deepStrictEqual` 驗證 → 原子 `rename`」，任一步失敗立即回滾。
3. **現有 ZCode 市場零破壞**：根 `marketplace.json`、`plugins/*` 結構與 9 面 `healthcheck.mjs` 維持既有契約不變。

---

## 二、目錄結構

在 `zcode-plugin` 內以非侵入式新增 `installer/` 與薄入口 `scripts/harness.mjs`：

```text
zcode-plugin/
├── plugins/                      # 既有真源（ZCode 原生結構，含各插件純邏輯 lib）
├── skills/                       # 既有技能真源（自研 2 + vendor 12）
├── subagents/                    # 既有子智能體真源（4 檔 + AGENTS.md 路由母本）
├── installer/                    # 新增：多 harness 安裝器核心與適配層（純 ESM，零依賴）
│   ├── core/
│   │   ├── ir.mjs                # 標準中間表示（PluginIR / HookIR / SkillIR / AgentIR）
│   │   ├── hash.mjs              # 確定性目錄樹 SHA-256（忽略 .git/.mimosa/__pycache__，統一 LF）
│   │   ├── lockfile.mjs          # 鎖檔讀寫與 owned-only 差集計算
│   │   ├── fs-ops.mjs            # 原子寫入、安全 junction/copy、先 unlink 再 rm、寫前備份
│   │   ├── config-merge.mjs      # 白名單鍵合併 + 寫後解析 + 未觸碰區塊 deepStrictEqual 驗證
│   │   ├── planner.mjs           # 計算安裝/更新/卸載計畫（供 --dry-run 與執行共用）
│   │   └── doctor.mjs            # 跨 harness 漂移、斷鏈、契約與設定健康診斷
│   ├── adapters/
│   │   ├── index.mjs             # Adapter 註冊表與本機 harness 自動偵測
│   │   ├── antigravity.mjs       # Phase 1 先行：protojson hook shim、根目錄 hooks.json、agents/*.md、skills junction
│   │   ├── zcode.mjs             # Phase 2：技能/子 agent 同步、metadataBudget 檢查、GUI 市場狀態對帳
│   │   ├── minimax.mjs           # Phase 2：產出 .minimax-plugin、commandWindows、cmd→skill 降級、contract-check
│   │   ├── claude-code.mjs       # Phase 3：.claude-plugin / settings.json hooks 合併 / skills / agents
│   │   ├── cursor.mjs            # Phase 3：.cursor/{hooks.json,skills,rules,agents}
│   │   └── codex.mjs             # Phase 3：.agents/skills + config.toml MCP/規則指引
│   └── shims/                    # 極薄宿主協議轉譯器（~30-50 行/份，由 Adapter 渲染至目標包）
│       ├── antigravity-hook.mjs  # camelCase protojson ↔ Core IR（injectSteps / decision:continue）
│       ├── minimax-hook.mjs      # 小寫工具名 & timeout(s) ↔ Core IR
│       └── claude-hook.mjs       # exit 2 / permissionDecision ↔ Core IR
├── scripts/
│   ├── harness.mjs               # CLI 入口（parseArgs + 命令路由 + --json / 人讀輸出）
│   ├── healthcheck.mjs           # 既有 9 面體檢（不破壞）
│   └── accept-plugin-update.mjs  # 既有安裝態驗收（不破壞）
└── tests/
    ├── installer-core.test.mjs   # Core 單元（hash / lockfile / config-merge / rollback）
    ├── installer-adapters.test.mjs # 六家 Adapter 渲染契約與降級矩陣測試
    └── installer-e2e.test.mjs    # 沙箱全鏈（install / update / uninstall / doctor / junction）
```

---

## 三、CLI 命令契約

入口：`node scripts/harness.mjs <command> [options]`

### 3.1 子命令清單

| 命令 | 用途 | 關鍵參數 | 行為說明 |
|---|---|---|---|
| `list` | 列出可安裝組件與本機偵測到的 harness | `--json` | 唯讀；顯示組件清單（plugins / skills / subagents）與各 harness 偵測狀態（已裝／未裝／路徑） |
| `install` | 安裝指定組件到目標 harness | `--harness <id\|all>` `--only <csv>` `--exclude <csv>` `--scope <user\|project>` `--mode <auto\|copy\|junction>` `--root <dir>` `--dry-run` `--json` | 產出執行計畫；`--dry-run` 只印計畫與降級清單不寫盤；正式執行走原子寫入＋更新鎖檔 |
| `update` | 比對 `sourceSha256` 只重裝有變動的已裝組件 | 同上（另加 `--force` 忽略未變動快取） | 依鎖檔比對真源樹哈希；已對齊項目跳過（冪等） |
| `uninstall` | 卸載鎖檔內登記的組件 | `--harness <id\|all>` `--only <csv>` `--scope <user\|project>` `--dry-run` `--json` | **嚴格 `owned-only`**：只移除鎖檔 `files[]` / `links[]` 與還原 `configPatchKeys[]`，絕不碰使用者自建檔 |
| `diff` | 預覽倉內真源與目標安裝態差異 | `--harness <id\|all>` `--json` | 唯讀；輸出「源已更新」「安裝態被修改」「缺檔」「降級差異」 |
| `doctor` | 全面診斷鎖檔、哈希漂移、壞連結、宿主設定與契約 | `--harness <id\|all>` `--fix-dry-run` `--json` | 唯讀（永不自動寫宿主設定）；退出碼反映硬失敗 |

### 3.2 模式（`--mode`）預設規則（`auto`）

- **Skills**（純靜態目錄）：預設 `junction`（Windows）/`symlink`（POSIX），可顯式 `--mode copy`（用於專案內入 git 或完全隔離）。
- **Plugins / Hooks / Subagents**（需清單或協議轉譯，或含本機模型覆寫）：強制 `render + copy`（忽略 `junction` 請求並記錄原因）。

### 3.3 退出碼契約

| Exit Code | 語義 |
|---|---|
| `0` | 成功（`doctor` 零硬失敗，允許 `WARN`／`DEGRADED`） |
| `1` | 執行期錯誤、契約檢查失敗或 `doctor` 有硬失敗（如斷鏈、JSON 損毀、哈希漂移） |
| `2` | 參數錯誤或未知 harness／組件名 |
| `3` | 安全保護觸發（目標目錄存在未登記於鎖檔的同名衝突檔且未給 `--force`） |

---

## 四、Adapter Schema 與能力降級矩陣

### 4.1 Adapter 介面規格

每個 `installer/adapters/<id>.mjs` 必須匯出符合以下 Schema 的物件：

```js
/**
 * @typedef {Object} HarnessAdapter
 * @property {string} id                      // 唯一識別：antigravity | zcode | minimax | claude-code | cursor | codex
 * @property {string} displayName
 * @property {"tier1"|"tier2"|"tier3"} tier   // tier1=本機實測, tier2=次優先, tier3=社群/標準適配
 * @property {Object} capabilities            // 能力宣告（驅動自動降級與 doctor 報告）
 * @property {boolean} capabilities.plugins
 * @property {string[]} capabilities.hookEvents        // 如 ["SessionStart","PreToolUse","PostToolUse","Stop"]
 * @property {"process"|"command"|"none"} capabilities.hookHandlerType
 * @property {"snake_json"|"protojson_camel"|"claude_exit2"|"none"} capabilities.hookProtocol
 * @property {boolean} capabilities.skills
 * @property {boolean} capabilities.rulesUser
 * @property {boolean} capabilities.rulesProject
 * @property {boolean} capabilities.subagents
 * @property {boolean} capabilities.commands
 * @property {boolean} capabilities.mcp
 * @property {"workspace_first"|"user_first"} capabilities.skillPrecedence
 *
 * @property {(ctx: DetectCtx) => DetectResult} detect          // 偵測宿主根路徑、版本、現有配置（唯讀）
 * @property {(ir: BundleIR, opts: PlanOpts) => ActionPlan} plan // 產出檔案寫入/連結/設定補丁/降級清單（純函數，不寫盤）
 * @property {(ctx: DoctorCtx, lock: LockEntry[]) => Check[]} checkContract // 宿主特定契約檢查（如 metadataBudget、hooks.json 位置）
 */
```

### 4.2 六家 Adapter 映射與能力降級表

| Harness | 目標根目錄（User / Project） | Hooks 轉譯 | Commands 降級 | Subagents 落點 | 設定檔合併白名單 |
|---|---|---|---|---|---|
| **Antigravity**（Phase 1） | `~/.gemini/config/` / `.agents/` | 渲染根目錄 `hooks.json`（具名 map、`type:"command"`）+ `shims/antigravity-hook.mjs`（camelCase protojson、`injectSteps`、`decision:"continue"`） | 降級為插件內 `skills/<cmd>/SKILL.md` | 插件內 `agents/*.md`（實證可行） | `~/.gemini/config/config.json` 僅限 `plugins.<name>.enabled`（可選，預設靠自動發現不改寫） |
| **ZCode**（Phase 2） | `~/.agents/skills/`、`~/.zcode/agents/` / `.agents/` | **不覆寫市場快取**；僅對帳 `installed_plugins.json` 與 B 面逐位元組，導引 GUI 更新 | 原生保留 | `~/.zcode/agents/*.md`（保留本機 `model`/`thoughtLevel` 兩行） | 唯讀核查 `~/.zcode/cli/config.json` 的 `skills.metadataBudget`（必為裸正數），不自動改寫 |
| **MiniMax Code**（Phase 2） | `<DataDir>/plugins/<name>/` / `.minimax/` | 渲染 `.minimax-plugin/plugin.json`、`commandWindows`、`timeout`（1–10s）、小寫工具名 shim | 降級為插件內 `skills/`（同現有 `minimax-code-plugin` 設計） | 打包為 `review-agents` Agent-only 插件 | 不改宿主設定；提示專案根 `AGENTS.md` |
| **Claude Code**（Phase 3） | `~/.claude/` / `.claude/` | 合併至 `settings.json` `hooks` 鍵（或插件 `.claude-plugin`）+ `shims/claude-hook.mjs` | 原生 `.claude/commands/*.md` | `~/.claude/agents/*.md` | `settings.json` 僅限 `hooks` 內具名 marker 條目 |
| **Cursor**（Phase 3） | `~/.cursor/` / `.cursor/` | 渲染 `.cursor/hooks.json` | 降級／暴露為 `.cursor/skills/` | `.cursor/agents/` | `.cursor/hooks.json` 具名條目 |
| **Codex CLI**（Phase 3） | `~/.codex/` + `~/.agents/skills/` / `.agents/` | 僅支援 `PreToolUse`（其餘事件標 `DEGRADED`） | 降級為 `.agents/skills/`（附 `openai.yaml`） | 標 `DEGRADED`（視版本演進） | `config.toml` 僅附帶建議片段，預設不自動改寫 |

---

## 五、安裝、更新、卸載與安全設定合併流程

### 5.1 鎖檔 Schema（`~/.agents/.zcode-harness-lock.json`；專案級為 `<repo>/.agents/.harness-lock.json`）

```json
{
  "schemaVersion": 1,
  "sourceRepo": "D:/Code/JTStudio/zcode-plugin",
  "updatedAt": "2026-12-31T03:00:00.000Z",
  "entries": [
    {
      "id": "antigravity:user:memory-loop",
      "harness": "antigravity",
      "scope": "user",
      "kind": "plugin",
      "name": "memory-loop",
      "version": "1.2.0",
      "mode": "copy",
      "targetPath": "C:/Users/Ben/.gemini/config/plugins/memory-loop",
      "sourceSha256": "<sha256-of-source-tree>",
      "renderedSha256": "<sha256-of-rendered-tree>",
      "ownedFiles": ["plugin.json", "hooks.json", "shims/antigravity-hook.mjs", "..."],
      "ownedLinks": [],
      "configPatches": [],
      "degraded": ["commands:/memory-add -> skill:memory-add", "commands:/memory-loop -> skill:memory-loop"],
      "installedAt": "2026-12-31T03:00:00.000Z"
    }
  ]
}
```

### 5.2 執行流程（Transaction-like Safety）

1. **Pre-flight（唯讀）**：
   - `adapter.detect()` 確認目標根存在；`adapter.plan()` 產生完整 `ActionPlan`（檔案清單、連結清單、設定補丁、`degraded[]`）。
   - 衝突檢查：目標位置若已存在且不在鎖檔 `ownedFiles`/`ownedLinks` 內 → 退出碼 `3` 停下（不覆蓋使用者自建檔）。
2. **Backup（寫前強制備份）**：
   - 凡需修改既有的宿主設定檔（`config.json` / `settings.json` / `hooks.json`），必先複製為 `<file>.bak-<YYYYMMDD-HHMMSS>` 並驗證備份大小大於 0。
3. **Stage & Verify**：
   - `copy` 模式先渲染至目標同目錄下的暫存資料夾 `.tmp-<name>-<pid>`，驗證無寫死本機不合法佔位符、JSON 皆可解析、計算 `renderedSha256`，再原子切換。
   - `junction` 模式（Windows）先確認目標父目錄存在、建立 Junction；移除舊連結時**必須先 `unlinkSync`/`rmdirSync` 連結本體，嚴禁對含 junction 的父目錄無保護遞迴刪除**。
4. **Config Merge Safety（設定合併四道閘）**：
   - ① 只改白名單鍵路徑；② 寫至 `.tmp`；③ 重讀 `JSON.parse` 並驗證：目標鍵型別正確（例如 `skills.metadataBudget` 必為裸正整數）且**刪除白名單鍵後與備份 `deepStrictEqual`**；④ 通過才 `renameSync` 替換，失敗則自動回滾備份並回傳非零退出碼。
5. **Commit Lockfile**：
   - 全部動作成功後，原子寫入更新後的鎖檔。

---

## 六、`doctor` 診斷與漂移偵測規格

`node scripts/harness.mjs doctor [--harness <id|all>] [--json]` 執行 6 項標準檢查：

| 代號 | 檢查項 | 判定邏輯 | 嚴重度 |
|---|---|---|---|
| **D1** | **鎖檔完整性** | 鎖檔存在、JSON 合法、`schemaVersion` 受支援 | FAIL |
| **D2** | **源漂移（Source Drift）** | 現有倉內源重算 `sourceSha256` ≠ 鎖檔 `sourceSha256`（提示需 `update`） | WARN（CI 可選 strict） |
| **D3** | **裝態篡改（Install Drift）** | 目標目錄 `ownedFiles` 重算 `renderedSha256` ≠ 鎖檔 `renderedSha256`（偵測手工修改或宿主覆蓋） | FAIL |
| **D4** | **連結與路徑健康** | `ownedLinks` 的 junction/symlink 目標存在且指向預期源；無懸空連結 | FAIL |
| **D5** | **宿主設定與契約** | 呼叫 `adapter.checkContract()`：如 ZCode `skills.metadataBudget` 為裸正數且清單未超限；Antigravity 原生插件 `hooks.json` 在根目錄且為合法 JSON；MiniMax `timeout` 在 1–10 秒 | FAIL / WARN |
| **D6** | **降級清單可視化** | 彙報每個 harness 處於 `DEGRADED` 的能力（讓使用者清楚知道哪條規則需靠手動/專案檔補足） | INFO |

> **與既有腳本的分工**：`scripts/healthcheck.mjs`（本倉 9 面體檢）與 `scripts/accept-plugin-update.mjs`（ZCode 更新後行為驗收）維持不變；`zcode` adapter 的 `doctor` 直接複用其純函數（如 `compareAgentDefinition`、`parseNodeTestCounts`），不重複造輪子。

---

## 七、測試矩陣

| 層級 | 測試檔案 / 指令 | 覆蓋內容 | 執行環境 |
|---|---|---|---|
| **T1 單元與純函數** | `tests/installer-core.test.mjs` | `hash.mjs`（CRLF/LF 正規化與跳過目錄）、`lockfile.mjs`（`owned-only` 差集）、`config-merge.mjs`（壞 JSON 回滾、未改鍵 `deepStrictEqual`、裸正數型別守衛） | Windows Node 24 + Ubuntu CI Node 22 |
| **T2 Adapter 契約與降級** | `tests/installer-adapters.test.mjs` | 六家 `plan()` 快照驗證：Antigravity protojson 結構（`injectSteps`、`decision:"continue"`、根目錄 `hooks.json`）；MiniMax `commandWindows`、`timeout 1-10`、cmd→skill 降級；ZCode 保護本機 `model`/`thoughtLevel` 與 9 份專有清單 | Windows + Ubuntu CI |
| **T3 沙箱端到端** | `tests/installer-e2e.test.mjs` | `%TEMP%` 假 home／假 repo 上跑 `install --dry-run` → `install` → `doctor`（綠）→ 改源測 D2（黃）→ 改裝態測 D3（紅）→ `update`（回復綠）→ `uninstall`（未登記使用者檔完好保留）；含 Windows Junction 建立與安全移除 | Windows + Ubuntu CI |
| **T4 實機宿主驗收（L5）** | 手動／開新會話驗收單 | **Antigravity 2.43.1** 新會話實測 `SessionStart` 注入、`PreToolUse` 攔截、Skill 觸發、插件 `agents/*.md` 派發；**MiniMax Code** 跑完 5 項退役條件 | 本機實機 |

---

## 八、分階段實施計劃

| 階段 | 目標與交付物 | 退出閘門（Done Means） |
|---|---|---|
| **Phase 0（本輪，已完成）** | 調研報告＋本規格書＋待拍板清單 | Owner 審閱並拍板第 九 節全部決策項 |
| **Phase 1（Antigravity 先行最小切片）** | 實作 `installer/core/`、`scripts/harness.mjs`、`adapters/antigravity.mjs`＋`shims/antigravity-hook.mjs`；先裝 `memory-loop` 1.2.0 + `jtstudio-code-review` 到 Antigravity | ① T1–T3 全綠；② Antigravity 2.43.1 開新會話實測 `SessionStart` `injectSteps` 真實注入成功、`memory-add` 技能可寫 inbox、`uninstall` 乾淨無殘留 |
| **Phase 2（補齊 ZCode 與 MiniMax＋三項工程硬要求）** | 補齊 `adapters/antigravity.mjs`（加入 `project-guardrails`、`skill-forge`、subagents）、實作 `adapters/zcode.mjs` 與 `adapters/minimax.mjs`，並落地 §8.1 三項硬要求（宿主運行偵測、`EPERM`/`EBUSY` 逐檔原子熱更新、配置目錄動態識別＋`cwd` 無關 `bin` 入口） | ① ZCode `doctor` 與現有 9 面體檢零衝突；② MiniMax 產出 4 包全過 `validate.mjs` + `contract-check.mjs` 並於實機新會話驗收通過；③ §8.1 三項硬要求全數通過沙箱回歸測試與本機實機驗證（IDE 運行中熱更新免關視窗、任意 `cwd` 呼叫 `bin` 入口一致） |
| **Phase 3（`minimax-code-plugin` 退役＋擴展三家）** | 滿足調研 §5.2 全部 5 項條件後封存 `minimax-code-plugin`；按需實作 `claude-code`、`cursor`、`codex` adapters | `minimax-code-plugin` 加墓碑 README 指向 `zcode-plugin`；新增 adapters 過 T2/T3 契約測試 |

### 8.1 Phase 2 硬性工程要求（實機驗證沉澱）

以下三項為 Phase 2 必須同時交付的硬性要求（源自 2026-12-31 Phase 1 實機更新遭遇 `Antigravity.exe` 持有目錄監聽句柄觸發 Windows `EPERM`，以及多宿主路徑／跨目錄呼叫需求）：

#### 1. 宿主運行偵測（Host Running Detection）

- **進程與句柄探測（Pre-flight 唯讀）**：
  - 於 `installer/core/` 新增宿主偵測模組（如 `host-detect.mjs`），各 `HarnessAdapter` 宣告對應的宿主進程特徵（`hostProcesses`，如 Antigravity 的 `Antigravity.exe` / `antigravity`、ZCode 的 `ZCode.exe` / `zcode`、MiniMax Code 對應進程名；支援環境變數／測試替身注入）。
  - `install`、`update`、`uninstall` 進入寫盤階段前，先跨平台查詢目標 IDE 進程是否正在運行（Windows 採內建 `tasklist` / PowerShell 查詢，POSIX 採 `pgrep` / `ps`，零外部依賴且具逾時保護；查詢失敗時 fail-open 標記為 `unknown`，不得阻斷離線測試），並可對目標插件目錄做句柄占用／可更名預判。
- **在跑時的明確提示與降級決策**：
  - 偵測到目標 IDE 正在運行時，**不得靜默失敗或直接拋出裸系統錯誤**，必須在人讀輸出與 `--json`（`hostRunning: { running, processes[], strategy }`）明確告知宿主運行狀態與處置策略：
    - 若本次動作可安全熱更新（見第 2 項），明確提示「目標 IDE 運行中，將啟用逐檔原子寫入降級模式」並提醒「鉤子／清單變更仍需在 IDE 重開新會話或重啟後生效」；
    - 若本次動作無法安全熱更新（例如需更動被鎖定的二進位檔、重建被占用的目錄連結或宿主獨佔鎖檔），明確提示使用者先關閉指定 IDE 進程後再重試，並保證原安裝態零損毀。
  - `doctor` 與 `list` 亦以唯讀 `INFO` 回報各宿主當前運行狀態。

#### 2. `EPERM` / `EBUSY` 降級逐檔原子寫入（免關 IDE 熱更新）

- **觸發條件**：`copy` 模式執行既有的目錄級暫存切換（`renameSync(stageDir, targetPath)`）時，若在 Windows（或受檔鎖影響環境）遭遇 `EPERM` 或 `EBUSY`（典型原因：運行中 IDE 對插件目錄開啟 `fs.watch` 監聽句柄），且前置檢查已通過無衝突驗證（保留 N1 未登記檔保護），自動降級為**逐檔原子寫入（Per-file Atomic Update）**，達成免關 IDE 熱更新。
- **安全執行步驟**：
  1. **先驗後寫**：維持既有暫存目錄（`.tmp-<name>-<pid>-<ts>`）完整渲染、JSON 語法驗證與 `renderedSha256` 計算，未通過驗證前絕不碰目標目錄。
  2. **逐檔原子覆寫**：按 `codePointSort` 遍歷 `nextOwned`，逐一以「同目錄暫存檔 → `renameSync` 覆蓋目標檔」落盤；更新前先對本次受影響的既有已登記檔做記憶體／暫存快照，若任一單檔仍遇 `EPERM`/`EBUSY` 或 I/O 失敗，立即回滾已覆寫檔案並清理暫存，絕不留下新舊混雜的半套狀態。
  3. **嚴格 `owned-only` 清理廢棄舊檔**：僅刪除 `prevOwned \ nextOwned` 中不再屬於新版本的已登記檔案（全程走 R3 包含性校驗，並清理因刪除而變空的空子目錄）；任何未登記的使用者自建檔（如本機專有語言清單）一律零觸碰。
  4. **收尾與可觀測性**：重算目標 `ownedFiles` 樹雜湊確認與 `renderedSha256` 一致後，刪除暫存夾並原子寫入鎖檔；執行結果於人讀輸出與 `--json` 記錄 `swapStrategy: "directory-atomic" | "per-file-atomic"` 與降級原因（如 `EPERM on directory rename`），且結束後目標父目錄不得遺留 `.tmp`/`.bak` 殘留。

#### 3. 配置目錄動態識別＋CLI `cwd` 無關（`bin` 入口）

- **配置目錄動態識別（Adapter Probe）**：
  - 禁止在 core 或 adapter 寫死單一磁碟路徑或假設配置目錄必為實體資料夾（須正確處理 Windows Junction／POSIX Symlink，例如本機 `~/.zcode` 指向 `D:\IDE\zcode-cache\.zcode`）。
  - 每個 `HarnessAdapter.detect(ctx)` 必須依固定優先序動態探測各 IDE 的配置根、插件目錄、技能目錄、子智能體目錄與現有安裝態：
    1. 顯式 CLI 參數覆寫（`--config-root` / `--home` / `--root`）；
    2. 宿主對應環境變數或官方設定指標（依各宿主實測契約宣告，如 `APPDATA` / `XDG_CONFIG_HOME` / 宿主專屬家目錄變數）；
    3. 預設候選路徑探測，並以 `lstatSync` + `realpathSync` 解析真實落點、辨識 junction/symlink 與斷鏈。
  - `detect()` 必回傳標準化唯讀結構：`{ installed, configRoot, resolvedConfigRoot, isLink, pluginsDir, skillsDir, agentsDir, installState, probeTrace[] }`（記錄候選來源命中／略過原因）。
- **`doctor` 先報告（Doctor-First Visibility）**：
  - `doctor`（以及 `list`）在執行 D1–D6 檢查前，必須**優先輸出**各目標 harness 動態識別出的配置根、解析後真實路徑（標示是否為 junction/symlink）、插件／技能／子智能體落點與偵測到的安裝態摘要（同步提供於 `--json` 頂層 `detected[]`），避免目標目錄漂移時產生誤判或假綠。
- **CLI `cwd` 無關與 `bin` 入口**：
  - **真源定位與 `cwd` 解耦**：安裝器定位本倉真源（`plugins/`、`skills/`、`subagents/`、`installer/`）一律透過模組自身 `import.meta.url` 並經 `realpathSync` 穿透 symlink／`npm link` 解析，**嚴禁依賴 `process.cwd()`**。
  - `--scope user` 在任意工作目錄（例如他倉、系統根目錄或外部終端）呼叫 `list` / `install` / `update` / `uninstall` / `diff` / `doctor` 必須產出一致結果；僅 `--scope project` 且未傳 `--root <dir>` 時，才以 `process.cwd()` 作為目標專案根。
  - **正式 `bin` 入口**（落地第九節 P1 的 Phase 2 目標）：於根 `package.json` 宣告零依賴 CLI `bin` 入口（指向 `./scripts/harness.mjs`，維持 `#!/usr/bin/env node` 與純 Node.js ≥ 22 ESM），支援本機 `npm link` 全域直呼或以絕對路徑從任意 `cwd` 呼叫，並納入跨 `cwd` 與 symlink 入口的自動化測試。

---

## 九、待 Owner 拍板項（不替 Owner 決定）

在進入 Phase 1 實作前，需 Owner 確認以下 5 項決策：

| # | 拍板項 | 選項 | 建議預設 |
|---|---|---|---|
| **P1** | **CLI 入口與發佈形態** | A. 僅倉內 `node scripts/harness.mjs`（零發佈成本）<br>B. 同步加 `package.json` `bin`（支援 `npx github:benntqoo/zcode-plugin ...` 或本機 `npm link`） | **先 A 後 B**：Phase 1 用 `node scripts/harness.mjs`，Phase 2 穩定後再補 `package.json` `bin`（仍維持零依賴） |
| **P2** | **鎖檔位置** | A. 用戶級 `~/.agents/.zcode-harness-lock.json`（與 `npx skills` 的 `.skill-lock.json` 隔離，互不覆蓋）<br>B. 共用 `~/.agents/.skill-lock.json` | **選 A**：絕對隔離，避免與 `npx skills` 互相覆寫或破壞 schema |
| **P3** | **Antigravity 先行驗證範圍** | A. 最小切片：`memory-loop`（驗證 protojson `SessionStart` hooks + skill 降級）+ `jtstudio-code-review`<br>B. 一次全上四大插件 + 全部技能 | **選 A**：先用最小切片驗證 Antigravity `2.43.1` 真實 `hooks.json` 行為，風險最低 |
| **P4** | **Antigravity `impeccable` 處理** | A. Phase 1–2 先只裝三款自研機制插件（`memory-loop`/`project-guardrails`/`skill-forge`），`impeccable` 留在 ZCode<br>B. 同步適配 `impeccable` 至 Antigravity | **選 A**：`impeccable` 含 38 MB vendor 樹與 Rust 引擎雙啟動分支，先聚焦三款機制插件與技能/子 agent |
| **P5** | **`minimax-code-plugin` 退役節奏** | A. 嚴格滿足調研 §5.2 全部 5 項硬閘門（含 1 次跨三端實戰改版）才加墓碑封存<br>B. Phase 2 實機驗收過即封存 | **選 A**：留一個改版週期當安全網，確保零手工補丁再封存 |
