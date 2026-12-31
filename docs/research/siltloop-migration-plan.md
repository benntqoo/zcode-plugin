# `siltloop` 新倉遷移規劃（從 `zcode-plugin` 獨立為通用開源多 Harness 安裝器）

- **狀態**：規劃草案（僅規劃，本輪不建倉、不搬移程式碼、不改安裝態）
- **新倉定名**：`siltloop`（通用開源、零 `JTStudio` 品牌耦合、CLI 命令版迭代、透過 Adapter 持續擴展多 Agent CLI／IDE）
- **遷移原則**：**直接遷移 `zcode-plugin` 已驗證實作，不重寫**；Phase 1 成果原樣承接，Phase 2（含 [MULTI_HARNESS_INSTALLER_SPEC.md](../MULTI_HARNESS_INSTALLER_SPEC.md) §8.1 三項工程硬要求）直接在新倉執行。
- **依據文件**：[multi-harness-installer.md](multi-harness-installer.md)、[rsi-sedimentation-and-naming.md](rsi-sedimentation-and-naming.md)、[MULTI_HARNESS_INSTALLER_SPEC.md](../MULTI_HARNESS_INSTALLER_SPEC.md)
- **日期**：2026-12-31

---

## 一、搬移清單（逐項檔案與實測行數）

> **統計口徑**：2026-12-31 實測 `zcode-plugin` 工作樹實際行數（不含 `.git`/`node_modules`/`__pycache__`）。
> 合計搬移核心與組件共 **59 檔 / 9,339 行**，另帶走對應單元／契約／E2E 測試 **18 檔 / 3,755 行**（總計 **77 檔 / 13,094 行**）。

### 1.1 安裝器核心、適配器與 CLI 入口（11 檔 / 1,640 行）

| 來源路徑（`zcode-plugin`） | 行數 | 新倉目標路徑（`siltloop`） | 遷移處理 |
|---|---:|---|---|
| `installer/core/ir.mjs` | —（Phase 2 補） | `src/core/ir.mjs` | Phase 2 抽離標準 IR（視需求） |
| `installer/core/config-merge.mjs` | 107 | `src/core/config-merge.mjs` | 原樣遷移 |
| `installer/core/doctor.mjs` | 133 | `src/core/doctor.mjs` | 原樣遷移，Phase 2 補 `detected[]` 先報告 |
| `installer/core/fs-ops.mjs` | 169 | `src/core/fs-ops.mjs` | 原樣遷移，Phase 2 補逐檔原子熱更新 |
| `installer/core/hash.mjs` | 80 | `src/core/hash.mjs` | 原樣遷移 |
| `installer/core/lockfile.mjs` | 65 | `src/core/lockfile.mjs` | 遷移並把預設鎖檔名改為 `.siltloop-lock.json`（見 §3） |
| `installer/core/planner.mjs` | 346 | `src/core/planner.mjs` | 原樣遷移，Phase 2 補宿主偵測與 `EPERM`/`EBUSY` 降級 |
| `installer/adapters/index.mjs` | 17 | `src/adapters/index.mjs` | 原樣遷移，Phase 2 註冊 `zcode` / `minimax` |
| `installer/adapters/antigravity.mjs` | 248 | `src/adapters/antigravity.mjs` | 遷移並去 `jtstudio` 命名（5 處） |
| `installer/shims/antigravity-hook.mjs` | 150 | `src/shims/antigravity-hook.mjs` | 原樣遷移 |
| `scripts/harness.mjs` | 256 | `bin/siltloop.mjs`（或 `src/cli.mjs`） | 遷移為 `package.json` `bin` 入口，解耦 `cwd` |
| `scripts/check-md-links.mjs` | 69 | `scripts/check-md-links.mjs` | 原樣遷移（文件斷鏈 CI 守衛） |

### 1.2 自研三款核心插件（33 檔 / 5,775 行）

#### A. `plugins/memory-loop/`（11 檔 / 2,082 行）

| 檔案 | 行數 | 備註 |
|---|---:|---|
| `.zcode-plugin/plugin.json` | 17 | 保留為標準元數據或轉為通用 `module.json`（見 §4） |
| `README.md` | 147 | 改寫為通用開源安裝說明（`npx siltloop`） |
| `commands/memory-add.md` | 59 | 原樣遷移 |
| `commands/memory-loop.md` | 94 | 原樣遷移 |
| `hooks/hooks.json` | 19 | 原樣遷移（ZCode 規格源，各 Adapter 轉譯） |
| `hooks/recall-memory.mjs` | 94 | 原樣遷移 |
| `hooks/lib/io.mjs` | 173 | 遷移（後續可評估於新倉統一共享，維持無外部依賴） |
| `hooks/lib/memory-ops.mjs` | 562 | 原樣遷移 |
| `hooks/lib/project.mjs` | 327 | 原樣遷移 |
| `hooks/lib/store.mjs` | 163 | 原樣遷移 |
| `hooks/lib/viewer.mjs` | 427 | 原樣遷移 |

#### B. `plugins/skill-forge/`（10 檔 / 1,430 行）

| 檔案 | 行數 | 備註 |
|---|---:|---|
| `.zcode-plugin/plugin.json` | 17 | 同上 |
| `README.md` | 200 | 改寫為通用開源說明 |
| `commands/skill-audit.md` | 156 | 原樣遷移 |
| `commands/skill-forge.md` | 94 | 原樣遷移 |
| `hooks/hooks.json` | 31 | 原樣遷移 |
| `hooks/session-skill-rules.mjs` | 56 | 原樣遷移 |
| `hooks/stop-skill-nudge.mjs` | 150 | 原樣遷移 |
| `hooks/lib/io.mjs` | 193 | 原樣遷移 |
| `hooks/lib/project.mjs` | 81 | 清理 2 處作者名 `Ben` 註解／範例 |
| `scripts/skill-budget.mjs` | 452 | 原樣遷移 |

#### C. `plugins/project-guardrails/`（12 檔 / 2,263 行）

| 檔案 | 行數 | 備註 |
|---|---:|---|
| `.zcode-plugin/plugin.json` | 18 | 同上 |
| `README.md` | 339 | 去 `stock-agent`（1 處）改通用範例 |
| `commands/guardrails.md` | 126 | 原樣遷移 |
| `hooks/hooks.json` | 42 | 原樣遷移 |
| `hooks/pretooluse-guard.mjs` | 45 | 原樣遷移 |
| `hooks/session-entrypoints.mjs` | 40 | 原樣遷移 |
| `hooks/session-rules.mjs` | 36 | 原樣遷移 |
| `hooks/lib/entrypoints.mjs` | 685 | 去 `stock-agent` / `OpenScriptWriter`（2 處）改通用佔位 |
| `hooks/lib/guard.mjs` | 191 | 去 `stock-agent`（1 處） |
| `hooks/lib/io.mjs` | 173 | 原樣遷移 |
| `hooks/lib/project.mjs` | 56 | 原樣遷移 |
| `test/entrypoints.test.sh` | 512 | 去 `OpenScriptWriter`（1 處）改通用夾具名 |

### 1.3 自研技能與子智能體（13 檔 / 1,924 行 → 剔除私倉範例後 12 檔 / 1,796 行）

| 來源路徑 | 行數 | 遷移處理 |
|---|---:|---|
| `skills/doc-protocol/SKILL.md` | 370 | 遷移並去 `stock-agent`（15 處）改通用範例 |
| `skills/doc-protocol/assets/check-doc-budget.py` | 713 | 遷移並去 `stock-agent`/`OpenScriptWriter`（3 處） |
| `skills/doc-protocol/references/evidence.md` | 265 | 遷移並去 `stock-agent`（4 處） |
| `skills/doc-protocol/references/stock-agent.md` | 128 | **不搬**（私有倉實例，見 §2） |
| `skills/jtstudio-code-review/SKILL.md` | 86 | 遷移並改名 `cross-review`（去 `JTStudio` 5 處） |
| `skills/jtstudio-code-review/references/report-template.md` | 41 | 隨 `cross-review` 原樣遷移 |
| `skills/jtstudio-code-review/references/review-task-template.md` | 21 | 遷移並去 `jtstudio`（1 處） |
| `subagents/AGENTS.md` | 19 | 遷移並去 `jtstudio`（1 處） |
| `subagents/README.md` | 221 | 遷移並去 `JTStudio`（8 處）、補多 harness 安裝說明 |
| `subagents/implementer.md` | 32 | 原樣遷移 |
| `subagents/researcher.md` | 37 | 原樣遷移 |
| `subagents/spec-reviewer.md` | 31 | 原樣遷移 |
| `subagents/standards-reviewer.md` | 45 | 原樣遷移 |

### 1.4 對應自動化測試套件（18 檔 / 3,755 行）

| 測試檔案 | 行數 | 覆蓋模組 |
|---|---:|---|
| `tests/installer-core.test.mjs` | 213 | Core 單元（hash / lockfile / config-merge / rollback） |
| `tests/installer-adapters.test.mjs` | 160 | Adapter 契約與降級矩陣 |
| `tests/installer-e2e.test.mjs` | 268 | 沙箱 install / update / uninstall / doctor / junction |
| `tests/entrypoints.test.mjs` | 770 | `project-guardrails` 入口注入與預算 |
| `tests/guard.test.mjs` | 112 | `project-guardrails` 守衛規則 |
| `tests/guard-per-field.test.mjs` | 158 | 欄位級守衛 |
| `tests/hook-fail-open.test.mjs` | 297 | 全鉤子 fail-open 契約 |
| `tests/io-telemetry.test.mjs` | 96 | 鉤子 I/O 與遙測 |
| `tests/memory-dir.test.mjs` | 173 | `memory-loop` 目錄解析 |
| `tests/memory-p0p1.test.mjs` | 570 | `memory-loop` P0/P1 行為（排行/去重/歸檔/檢視器） |
| `tests/store.test.mjs` | 157 | `memory-loop` 儲存層 |
| `tests/project-roots.test.mjs` | 66 | 專案根定位 |
| `tests/skill-budget.test.mjs` | 333 | `skill-forge` 預算與 lint |
| `tests/stop-skill-nudge.test.mjs` | 98 | `skill-forge` Stop 鉤子 |
| `tests/skill-parity.test.mjs` | 103 | `entrypoints.mjs` ↔ `check-doc-budget.py` 預算對齊 |
| `tests/subagents.test.mjs` | 135 | 子智能體規格守衛 |
| `tests/support/plugin-file.mjs` | 46 | 測試入口定位輔助（配合新倉目錄微調） |
| `tests/esm-suffix.test.mjs` | 99 | ESM 副檔名守衛（剔除 ZCode 市場專用檢查後保留） |

---

## 二、不搬清單與授權邊界

### 2.1 明確不搬清單

| 項目 | 現有位置／規模 | 不搬原因 |
|---|---|---|
| **Vendor 第三方技能（12 個）** | `skills/{code-review, codebase-design, diagnosing-bugs, domain-modeling, grilling, pr, prototype, research, tdd, wizard, writing-for-agents, architecture-diagram}`（26 檔 / 2,240 行）+ `docs/upstream/` | 屬上游 `mattpocock/skills`（MIT, © 2026 Matt Pocock）與 `Cocoon-AI/architecture-diagram-generator`（MIT, © 2025 Cocoon AI）原封複製品；`siltloop` 只維護自研核心機制與通用技能，不夾帶上游 vendor 樹，改在文件引導使用者自行以 `npx skills` 或上游安裝 |
| **`plugins/impeccable/`** | 71 檔 / 22,132 行（~2.34 MB 含 Rust 引擎啟動包裝） | 上游 `pbakaus/impeccable`（**Apache-2.0**）的 ZCode 市場專用包裝；與 `siltloop` 的 MIT 授權不同且體積龐大、非記憶／沉澱／守衛核心 |
| **本機 9 份專有語言審查清單** | 本機安裝態 `~/.agents/skills/jtstudio-code-review/references/`（本就未入 `zcode-plugin` 公開倉） | 屬工作室／團隊內部專有規範，絕不進通用開源倉；`siltloop` 的 `owned-only` 鎖檔機制確保安裝／更新／卸載時對使用者的自訂 `references/` 零觸碰 |
| **`JTStudio` 與私有倉專屬命名／範例** | `skills/doc-protocol/references/stock-agent.md`（128 行）、各檔中 `JTStudio`/`stock-agent`/`OpenScriptWriter`/`Ben` 字串、`.agents/HANDOFF.md`、`.agents/memory/MEMORY.md`、`tasks/`、`docs/review/` | 私有倉與個人工作紀錄，不得帶入公開通用倉；新倉只放去識別化通用範例（如 `my-app`） |
| **ZCode 市場專用管理腳本與測試** | `marketplace.json`、`scripts/{audit-plugins, healthcheck, accept-plugin-update}.mjs`（1,163 行）、`tests/{impeccable-*, vendored-skills, acceptance}.test.mjs`（810 行） | 綁定 ZCode GUI 本地市場雙跳拷貝與本機 `impeccable`/vendor 體檢；留在 `zcode-plugin` 繼續服務舊倉直到退役（其中純函數如 `compareAgentDefinition` 如需複用，僅抽純邏輯進 `siltloop` 的 `zcode` adapter） |

### 2.2 授權邊界（License Boundary）

- **`siltloop` 授權**：統一採用 **MIT License**（與 `zcode-plugin` 根 `LICENSE` 一致；新倉 Copyright 行由 Owner 確認署名，不帶 `JTStudio`）。
- **零混合授權污染**：因剔除 Apache-2.0 的 `impeccable` 與第三方 vendor skills，`siltloop` 全倉 100% 為原創 MIT 程式碼＋零 runtime 外部 npm 依賴，無需 `NOTICE` 歸屬鏈或第三方授權相容性維護。
- **既有安裝態邊界**：`siltloop` 僅管理自己鎖檔登記的 `ownedFiles`/`ownedLinks`，永不主張或覆寫使用者既有的第三方技能或工作室專有清單。

---

## 三、組件與識別符改名表

| 類別 | 舊名（`zcode-plugin`） | 新名（`siltloop`） | 改名理由與影響面 |
|---|---|---|---|
| **倉庫與 CLI 套件名** | `zcode-plugin` / `scripts/harness.mjs` | `siltloop` / `bin: siltloop` | 去 ZCode 單宿主綁定；支援 `npx siltloop <cmd>` 與 `npm link` 全域呼叫 |
| **審查技能** | `jtstudio-code-review` | `cross-review`（備選：`evidence-review`） | 去除 `JTStudio` 品牌前綴，同時避免與 `mattpocock/skills` 的 `code-review` 同名衝突 |
| **用戶級鎖檔** | `~/.agents/.zcode-harness-lock.json` | `~/.agents/.siltloop-lock.json` | 與專案定名一致；Phase 2 `doctor` 可偵測舊 `.zcode-harness-lock.json` 並提示一鍵遷移或清理 |
| **專案級鎖檔** | `<repo>/.agents/.harness-lock.json` | `<repo>/.agents/.siltloop-lock.json` | 同上，避免與其他工具撞名 |
| **核心插件名** | `memory-loop`、`skill-forge`、`project-guardrails` | **維持原名** | 三者皆已不含 `JTStudio` 或 `zcode`，語義清晰且已有文件與心智累積 |
| **通用文件協議技能** | `doc-protocol` | **維持原名** | 已通用化；僅移除 `references/stock-agent.md` 與正文中私倉範例 |
| **子智能體** | `implementer`、`researcher`、`spec-reviewer`、`standards-reviewer` | **維持原名** | 已通用化；僅改寫 `subagents/AGENTS.md` 與 `README.md` 內引用 `jtstudio-code-review` 的路由句為 `cross-review` |
| **目錄語義** | `plugins/`（ZCode 插件格式） | `modules/` 或沿用 `plugins/`（見 §7 待拍板） | 內部保留純邏輯與標準元數據，由各 Adapter 渲染為目標宿主原生格式 |

---

## 四、新倉結構、`package.json`、`bin` 與 CI 設計

### 4.1 建議目錄結構

```text
siltloop/
├── package.json                  # ESM ("type": "module"), bin: { "siltloop": "./bin/siltloop.mjs" }, engines: node >= 22, 零 dependencies
├── LICENSE                       # MIT
├── README.md                     # 英文主 README（開源首頁）
├── README.zh-CN.md               # 中文 README
├── AGENTS.md                     # 精簡開源協作規則（不帶本機私密路徑）
├── bin/
│   └── siltloop.mjs              # CLI 入口（#!/usr/bin/env node，realpathSync(import.meta.url) 解耦 cwd）
├── src/
│   ├── cli.mjs                   # parseCliArgs + 子命令路由（list/install/update/uninstall/diff/doctor）
│   ├── core/
│   │   ├── config-merge.mjs
│   │   ├── doctor.mjs
│   │   ├── fs-ops.mjs            # 含 EPERM/EBUSY 降級逐檔原子熱更新
│   │   ├── hash.mjs
│   │   ├── host-detect.mjs       # Phase 2 新增：跨平台宿主進程與句柄偵測
│   │   ├── lockfile.mjs
│   │   └── planner.mjs
│   ├── adapters/
│   │   ├── index.mjs             # Adapter 註冊表與動態探測入口
│   │   ├── antigravity.mjs       # Phase 1 已驗證，Phase 2 補齊三插件＋subagents
│   │   ├── zcode.mjs             # Phase 2 新增
│   │   ├── minimax.mjs           # Phase 2 新增
│   │   └── ...                   # Phase 3+：claude-code / cursor / codex / windsurf / ...
│   └── shims/
│       ├── antigravity-hook.mjs
│       ├── minimax-hook.mjs      # Phase 2 新增
│       └── claude-hook.mjs       # Phase 3 新增
├── plugins/                      # 自研三款核心插件（memory-loop / skill-forge / project-guardrails）
├── skills/                       # 自研通用技能（doc-protocol / cross-review）
├── subagents/                    # 4 個通用子智能體 + 路由母本
├── docs/
│   ├── spec/                     # 規格書（承接 MULTI_HARNESS_INSTALLER_SPEC.md）
│   └── adapters/                 # 各 IDE/CLI 適配契約與降級矩陣文件
├── scripts/
│   └── check-md-links.mjs
├── tests/                        # 18 份遷移測試 + Phase 2 新增測試
└── .github/
    └── workflows/
        └── ci.yml                # Ubuntu + Windows 雙平台矩陣（Node 22 + 24）
```

### 4.2 `package.json` 與 `bin` 關鍵設定（零依賴）

```json
{
  "name": "siltloop",
  "version": "0.1.0",
  "description": "Cross-IDE agent memory, skill sedimentation, and guardrail installer",
  "type": "module",
  "license": "MIT",
  "engines": { "node": ">=22.0.0" },
  "bin": {
    "siltloop": "./bin/siltloop.mjs"
  },
  "files": ["bin/", "src/", "plugins/", "skills/", "subagents/", "README.md", "LICENSE"],
  "scripts": {
    "test": "node --test tests/*.test.mjs",
    "check:syntax": "node scripts/check-syntax.mjs",
    "check:links": "node scripts/check-md-links.mjs ."
  }
}
```

- **發布前驗證**：支援 `npm link` 本機全域直呼 `siltloop doctor`，以及 `npx github:<owner>/siltloop` 或後續發佈 npm 執行 `npx siltloop install --harness <id>`；全程維持 **0 runtime dependencies**。
- **`cwd` 無關契約**：`bin/siltloop.mjs` 透過 `realpathSync(fileURLToPath(import.meta.url))` 定位套件根目錄，即使經由 `npm link` 或全域 symlink 在任意目錄執行，`--scope user` 行為完全一致。

### 4.3 CI 設計（`.github/workflows/ci.yml`）

相較舊倉僅跑 Ubuntu，新倉直接上 **雙平台矩陣**（因為 Windows Junction、`EPERM` 降級與 `tasklist` 宿主偵測都是核心契約）：

1. **OS × Node 矩陣**：`ubuntu-latest`（Node 22）＋ `windows-latest`（Node 22、Node 24）。
2. **檢查項**：
   - 全 `.mjs` 語法檢查（`node --check`）；
   - `node --test tests/*.test.mjs`（含 T1 Core、T2 Adapter 契約、T3 沙箱 E2E、跨 `cwd` 呼叫、symlink `bin` 入口與模擬 `EPERM`/`EBUSY` 降級測試）；
   - `bash plugins/project-guardrails/test/entrypoints.test.sh`（Ubuntu 跑完整回歸）；
   - `node scripts/check-md-links.mjs .`（文件連結零斷鏈）；
   - `npm pack --dry-run`（確認發佈 tarball 不含私有／暫存檔且 `bin/siltloop.mjs` 在內）。

---

## 五、Phase 2 在新倉的排程與退出閘門

> Phase 2 直接在 `siltloop` 執行，不再往 `zcode-plugin` 的 `installer/` 追加新功能。

| 里程碑 | 交付內容 | 退出閘門（Done Means） |
|---|---|---|
| **M0：建倉與基線搬移** | 初始化 `siltloop`（MIT、`package.json`、`bin`、雙平台 CI）；原樣搬移 §1 清單、完成 §3 改名與去識別化（零 `JTStudio`/`stock-agent`/`Ben` 殘留） | ① Ubuntu + Windows CI 全綠（18 份遷移測試 + `entrypoints.test.sh` + `check-md-links`）；② `npm link` 後於任意 `cwd` 跑 `siltloop list` / `siltloop doctor --harness antigravity` 通過 |
| **M1：落地 §8.1 三項工程硬要求** | 實作 `src/core/host-detect.mjs`（宿主進程／句柄偵測）、`fs-ops.mjs`/`planner.mjs` 的 `EPERM`/`EBUSY` 逐檔原子熱更新、Adapter 多源動態探測＋`doctor` 先報告＋`cwd` 無關 `bin` 回歸測試 | ① 模擬 `EPERM`/`EBUSY` 單測與 E2E 全綠（含單檔失敗回滾與 N1 保護）；② 本機實機驗證：**不關 Antigravity** 直接執行 `siltloop update --harness antigravity` 成功熱更新並顯示 `per-file-atomic`，`doctor` 全綠 |
| **M2：補齊 Antigravity 全組件** | `antigravity.mjs` 補齊 `project-guardrails`、`skill-forge`、`doc-protocol`、`cross-review` 與 4 個 `subagents` | Antigravity 2.43.1 新會話實測 `SessionStart` 注入、`PreToolUse` 攔截、`Stop` 提示與插件 `agents/*.md` 派發皆生效 |
| **M3：ZCode Adapter** | 實作 `src/adapters/zcode.mjs`：動態識別 `~/.zcode`（含 junction 真實路徑）、技能與子智能體同步（保護本機 `model`/`thoughtLevel`）、唯讀核查 `skills.metadataBudget` 與 GUI 市場對帳 | `siltloop doctor --harness zcode` 先報告動態路徑且與舊倉 9 面體檢零衝突，不篡改 ZCode 市場快取 |
| **M4：MiniMax Adapter** | 實作 `src/adapters/minimax.mjs` + `src/shims/minimax-hook.mjs`：產出 4 個原生包（`.minimax-plugin`、`commandWindows`、`timeout 1-10s`、小寫工具名、cmd→skill 降級、`review-agents`） | 產出 4 包全過既有 `validate.mjs` + `contract-check.mjs`，並於 MiniMax Code 實機新會話通過等價激活驗收 |

---

## 六、舊倉墓碑與 `minimax-code-plugin` 退役策略

### 6.1 `zcode-plugin`（舊倉）收斂與墓碑節奏

1. **過渡期（M0–M3 完成前）**：
   - `zcode-plugin` 進入**功能凍結（Feature Freeze）**：只做緊急 bugfix，不再往 `installer/` 開發新功能；現有 ZCode 本地市場（`marketplace.json` + 4 插件）繼續正常服務本機 ZCode GUI。
   - 在 `zcode-plugin` 根 `README.md` / `README.en.md` 頂部加註橫幅，說明通用多 Harness 安裝器已獨立至 `siltloop`。
2. **正式退役／歸檔（M3 通過＋完成 1 次跨端發版後）**：
   - 若仍需保留 ZCode GUI 市場通道，二選一（見 §7 待拍板）：
     - **方案 A（推薦）**：`zcode-plugin` 歸檔為唯讀歷史倉，加上墓碑 README 指向 `siltloop`；ZCode 本機改由 `siltloop` 管理技能／子 agent，或由 `siltloop` 的 `zcode` adapter 產出市場包。
     - **方案 B**：`zcode-plugin` 瘦身為純 ZCode GUI 市場外殼（只保留 `impeccable` 與 vendor skills），核心三插件不再重複維護。

### 6.2 `minimax-code-plugin` 退役（沿用既有 5 項硬閘門）

嚴格沿用 [multi-harness-installer.md](multi-harness-installer.md) §5.2 全部 5 項硬閘門，唯一變更是「單源倉庫」由 `zcode-plugin` 替換為 `siltloop`：

1. `siltloop` 的 `minimax` adapter 自動產出 4 包並全過 `validate.mjs` + `contract-check.mjs`；
2. MiniMax Code 實機新會話完成 4 包等價激活驗收；
3. `siltloop install/update/uninstall/doctor --harness minimax` 沙箱與本機皆冪等且零傷既有設定；
4. `siltloop` 雙平台 CI 納入 `minimax` adapter 契約與快照回歸；
5. 至少完成 **1 次核心插件實戰改版**經 `siltloop` 同步至 ZCode + Antigravity + MiniMax 三端且零手工補丁。

達標後於 `minimax-code-plugin` 頂部加上墓碑 README 指向 `siltloop` 並設為 GitHub Archived。

---

## 七、風險與待 Owner 拍板清單

### 7.1 主要風險與緩解

| 風險 | 影響 | 緩解措施 |
|---|---|---|
| **雙倉並存期的源漂移** | M0 建倉後若仍同時改 `zcode-plugin` 與 `siltloop`，兩邊迅速分叉 | M0 合併即宣告 `zcode-plugin` 的三款核心插件與 `installer/` 凍結，所有新改動單向進 `siltloop` |
| **Git 歷史取捨** | 直接拷貝檔案丟失開發脈絡；`git filter-repo` 則可能把私有倉路徑／個人資訊留在舊 commit | 新倉採**乾淨初始提交（Clean Initial Import）**，並在首筆 commit message 與 `README` 註明自 `zcode-plugin@<commit>` 遷移，杜絕歷史洩漏私有資訊 |
| **鎖檔命名切換造成孤兒條目** | 本機 Antigravity 已寫入 `~/.agents/.zcode-harness-lock.json`，切到 `.siltloop-lock.json` 後 `update` 可能報衝突（Exit 3） | 在 M0/M1 提供一次性鎖檔偵測與遷移指引（或先以舊腳本 `uninstall` 再由 `siltloop install` 乾淨接管） |
| **去識別化遺漏** | 公開倉殘留 `JTStudio`、`stock-agent`、`OpenScriptWriter`、`C:\Users\Ben` 等字串 | M0 收尾前在 `siltloop` CI 加一次關鍵字掃描守衛測試，確保全倉 0 命中 |
| **ZCode 市場雙跳仍依賴 `.zcode-plugin/`** | 若過早封存 `zcode-plugin`，本機 ZCode GUI 的 3 款核心插件更新會無處同步 | 等 M3 `zcode` adapter 驗證完成並確認 ZCode 更新路徑後，才對 `zcode-plugin` 設墓碑 |

### 7.2 待 Owner 拍板清單（開建 `siltloop` 前確認）

| # | 拍板項 | 選項 | 建議預設 |
|---|---|---|---|
| **D1** | **GitHub 歸屬與可見度** | A. 個人帳號 `github.com/benntqoo/siltloop`（Public）<br>B. 新建獨立 Org `github.com/siltloop/siltloop`（Public）<br>C. 先 Private 跑完 M0–M1 再轉 Public | **選 A 或 C**：先建於目標帳號下，跑完 M0 去識別化掃描＋雙平台 CI 綠燈後即公開（或一開始即 Public 搭配乾淨初始提交） |
| **D2** | **新倉目錄命名：`plugins/` vs `modules/`** | A. 沿用 `plugins/`（遷移零路徑改動、測試改動最小）<br>B. 改名 `modules/`（徹底去 ZCode 插件心智） | **選 A**：優先「遷移不重寫」，測試與相對路徑改動量最低 |
| **D3** | **審查技能新名** | A. `cross-review`（強調獨立交叉審查，不與 `code-review` 撞名）<br>B. `evidence-review` | **選 A**：`cross-review` 精準對應「獨立審查員＋證據報告」定位 |
| **D4** | **MIT Copyright 署名** | A. `Copyright (c) 2026 siltloop contributors`<br>B. `Copyright (c) 2026 <個人/公開代號>` | **選 A**：通用開源慣例，零組織品牌耦合 |
| **D5** | **`zcode-plugin` 最終形態** | A. M3 完成後全倉歸檔墓碑指向 `siltloop`<br>B. 保留為 ZCode 專用外殼（僅留 `impeccable` 與 vendor skills） | **選 B（過渡）→ A（長期）**：若 ZCode 仍需用 `impeccable`，保留瘦身外殼最不影響日常工作流 |
| **D6** | **首版發佈方式（v0.1.0）** | A. 先只推 GitHub（`npm link` / `npx github:...`），待 M2–M4 穩定再發 npm<br>B. M1 完成即搶先發佈 npm `siltloop@0.1.0` 佔名 | **選 B**：先發 `0.1.0` 鎖定 `siltloop` npm 包名，避免空窗期被搶註 |
