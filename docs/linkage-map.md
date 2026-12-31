# zcode-plugin 組件連動圖（Plugins / Skills / Hooks / Subagents / Commands）

本文件描述 `zcode-plugin` 倉內四大插件、技能庫、鉤子、子智能體與斜槓命令之間的**觸發鏈、讀寫狀態與檔案、依賴關係與驗證層級**，作為變更影響分析與交叉審查（卡 #158）的結構化對照。

> **真值原則（`doc-protocol`）**：版本號與測試數以 `marketplace.json`、`~/.zcode/cli/plugins/installed_plugins.json` 及 `node scripts/healthcheck.mjs` 實測為準，本文件只記錄結構性連動與激活態基準快照（2026-12-31）。

---

## 一、激活態基準快照（2026-12-31）

| 項目 | 激活態 / 現況 | 關鍵能力與實證 |
|---|---|---|
| `memory-loop` | **1.2.0**（激活態 = 倉內源，逐位元組一致） | P0/P1 完整鏈路（`status`/`audit`/`search`/`archive`/`view`、門檻預警、相關性排序注入）；`project.mjs` `isDirectEntry` 雙側 `realpathSync` 通過 junction 路徑實跑 |
| `skill-forge` | **1.2.3**（激活態 = 倉內源，逐位元組一致） | `skill-budget.mjs` `isDirectEntry` 雙側 `realpathSync` 通過 junction 路徑實跑；`Stop` 節流提醒 + `compact\|clear` 規則重注入 |
| `project-guardrails` | **1.1.15** | 零配置開箱注入待辦帳本索引＋體量摘要；`PreToolUse` 工具規則攔截；`doc-budget.json` 單一閾值真源 |
| `impeccable` | **4.12.5** | 上游零改動 vendor；`PostToolUse` 預過濾（支援 `detector.extensions`）＋ `sh`/`cmd.exe` 雙啟動分支 |
| `~/.zcode/cli/config.json` | **`skills.metadataBudget: 30000`**（裸正數，已修復） | 2026-12-31 備份並回填後，新會話實測技能清單帶回完整描述；若遺失回落預設 `20000` 會觸發宿主整份清單降級（只剩名字與路徑），令所有技能自動觸發失效 |
| 自檢與驗收腳本 | `accept-plugin-update.mjs` **PASS**（Node 24） | `healthcheck.mjs` G 面與 `accept-plugin-update.mjs` C 面已相容 Node 24 reporter（`--test-reporter=tap` + `parseNodeTestCounts`） |

---

## 二、全局連動拓撲

```mermaid
flowchart LR
  subgraph Host["ZCode 宿主與全域設定"]
    CFG["~/.zcode/cli/config.json\n(skills.metadataBudget,\nplugins.enabledPlugins, mcp)"]
    REG["~/.zcode/cli/plugins/\ninstalled_plugins.json"]
    UAGENTS["~/.zcode/AGENTS.md\n(三條鐵律 + 子 agent 路由)"]
    HLOG["~/.zcode/cli/log/\nzcode-YYYY-MM-DD.jsonl"]
  end

  subgraph Events["生命週期事件 / 使用者入口"]
    EV_SS["SessionStart\n(startup/resume/clear/compact)"]
    EV_PRE["PreToolUse\n(任意工具)"]
    EV_POST["PostToolUse\n(Edit|Write)"]
    EV_STOP["Stop\n(回合結束)"]
    CMD_USER["使用者斜槓命令\n/memory-* /skill-* /guardrails /impeccable"]
    SKILL_TRG["技能自動觸發 / 顯式呼叫\n(~/.agents/skills + .zcode/skills)"]
  end

  subgraph Plugins["四款插件（安裝快取）"]
    ML_H["memory-loop\nrecall-memory.mjs + project.mjs"]
    PG_H["project-guardrails\nsession-rules / session-entrypoints\npretooluse-guard"]
    SF_H["skill-forge\nsession-skill-rules / stop-skill-nudge\nskill-budget.mjs"]
    IMP_H["impeccable\ndesign-hook.mjs + Rust 引擎"]
  end

  subgraph State["倉庫與本機共享狀態"]
    MEM[".agents/memory/\nMEMORY.md / topics / archive / inbox / .viewer.html"]
    HANDOFF[".agents/HANDOFF.md +\ndoc-budget.json"]
    GUARD[".agents/guardrails.json\n(回退 .zcode/)"]
    TELEM["~/.zcode/hooks/\nplugin-telemetry.jsonl"]
    NUDGE["ZCODE_PLUGIN_DATA/\nnudge-state.json"]
  end

  subgraph Agents["技能與子智能體"]
    DOCP["doc-protocol\n(check-doc-budget.py)"]
    REV["jtstudio-code-review\n(主審技能)"]
    SUB["~/.zcode/agents/\nstandards-reviewer / spec-reviewer\nresearcher / implementer"]
  end

  subgraph Verify["雙感測器驗證層"]
    HC["scripts/healthcheck.mjs\n(A-H, M 九面)"]
    ACC["scripts/accept-plugin-update.mjs\n(A-D, W 安裝態驗收)"]
  end

  CFG --> SKILL_TRG
  CFG --> SF_H
  REG --> CMD_USER
  REG --> HC
  REG --> ACC
  UAGENTS --> SF_H
  UAGENTS --> SUB

  EV_SS --> ML_H
  EV_SS --> PG_H
  EV_SS -->|"compact|clear"| SF_H
  EV_PRE --> PG_H
  EV_POST --> IMP_H
  EV_STOP --> SF_H
  CMD_USER --> ML_H
  CMD_USER --> SF_H
  CMD_USER --> PG_H
  CMD_USER --> IMP_H

  ML_H <--> MEM
  ML_H --> GUARD
  PG_H --> HANDOFF
  PG_H --> GUARD
  SF_H <--> NUDGE
  SF_H --> HLOG
  ML_H --> TELEM
  PG_H --> TELEM
  SF_H --> TELEM

  DOCP --> HANDOFF
  REV -->|"並行輔審"| SUB
  HC --> REG
  HC --> MEM
  HC --> HANDOFF
  HC --> TELEM
  HC --> DOCP
  ACC --> REG
  ACC --> HLOG
```

---

## 三、組件連動矩陣

### 3.1 Hooks（自動觸發層）

| 插件與腳本 | 觸發來源（Event / Matcher） | 讀取狀態與檔案 | 寫入狀態與檔案 | 直接依賴 | 誰觸發誰 / 下游影響 |
|---|---|---|---|---|---|
| `memory-loop` `hooks/recall-memory.mjs` | `SessionStart` (`startup\|resume\|clear\|compact`) | `.agents/guardrails.json`（`memory.dir`）、`.agents/memory/MEMORY.md`、`topics/`、`inbox/*.json`、`git status --porcelain`（路徑親和） | `~/.zcode/hooks/plugin-telemetry.jsonl` | `hooks/lib/project.mjs`、`store.mjs`、`memory-ops.mjs`、`io.mjs` | 注入相關性排序記憶＋門檻預警（≥5 條或 ≥14 天）→ 引導使用者跑 `/memory-loop --dry-run` 或 `/memory-add` |
| `project-guardrails` `hooks/session-rules.mjs` | `SessionStart` (`startup\|resume\|clear\|compact`) | `.agents/guardrails.json`（回退 `.zcode/guardrails.json`） | `~/.zcode/hooks/plugin-telemetry.jsonl` | `hooks/lib/project.mjs`、`guard.mjs`、`io.mjs` | 注入專案 `context[]` 規則到會話開場 |
| `project-guardrails` `hooks/session-entrypoints.mjs` | `SessionStart` (`startup\|resume\|clear\|compact`) | `doc-budget.json`、`.agents/HANDOFF.md`（或 `documents[].path` 指定位置）、`.agents/guardrails.json`（`entrypoints[]`） | `~/.zcode/hooks/plugin-telemetry.jsonl` | `hooks/lib/project.mjs`、`entrypoints.mjs`、`io.mjs` | 與 `session-rules` 獨立失敗域；零配置注入活帳本索引＋體量摘要（與 `doc-protocol` 同口徑） |
| `project-guardrails` `hooks/pretooluse-guard.mjs` | `PreToolUse`（無 matcher，全工具） | `.agents/guardrails.json`（`rules[]`） | `~/.zcode/hooks/plugin-telemetry.jsonl` | `hooks/lib/project.mjs`、`guard.mjs`、`io.mjs` | 命中 `deny`/`ask` 規則時攔截或詢問工具呼叫；無意見時空輸出 exit 0，不覆蓋其他鉤子 |
| `skill-forge` `hooks/session-skill-rules.mjs` | `SessionStart` (`compact\|clear`) | 無外部狀態檔（內嵌三條鐵律補強） | `~/.zcode/hooks/plugin-telemetry.jsonl` | `hooks/lib/project.mjs`、`io.mjs` | 上下文壓縮/清空後補注沉澱規則（常駐主渠道仍為 `~/.zcode/AGENTS.md`） |
| `skill-forge` `hooks/stop-skill-nudge.mjs` | `Stop`（回合結束） | 專案根（`.git`/`.zcode`/`.agents`）、`ZCODE_PLUGIN_DATA/nudge-state.json`、`last_assistant_message` | `ZCODE_PLUGIN_DATA/nudge-state.json`、`~/.zcode/hooks/plugin-telemetry.jsonl` | `hooks/lib/project.mjs`、`io.mjs` | 偵測到多步/踩坑/路徑且未提 `SKILL.md` 或 `.zcode/commands/` 時單次攔截提醒（每會話最多 1 次） |
| `impeccable` `hooks/design-hook.mjs` | `PostToolUse` (`Edit\|Write`) | 目標編輯檔案、專案 `.impeccable/config*.json`（`detector.extensions`）、桌面持久 PATH | 無專案寫入（首跑引擎下載至 `~/.impeccable/bin/`） | `hooks/lib/hook-core.mjs`、上游 Rust 引擎（`sh` 主路徑 / Windows `cmd.exe` 回退） | 預過濾非 UI 檔後喚醒引擎掃描 AI-slop，將結果透傳給模型修正 |

### 3.2 Commands（使用者手動入口）

| 命令 | 所屬插件 | 定位與依賴 | 讀寫目標 | 連動對象 |
|---|---|---|---|---|
| `/memory-add` | `memory-loop` | 經 `installed_plugins.json` 取 `installPath` → `hooks/lib/project.mjs add` | 寫 `.agents/memory/inbox/<factId>.json`（原子寫、同文去重） | 累積至門檻後觸發 `recall-memory.mjs` 開場預警 |
| `/memory-loop [--dry-run\|status\|audit\|search\|view]` | `memory-loop` | 同上定位式 → `project.mjs`（`status`/`audit`/`pending`/`write-memory`/`clear-inbox`/`archive`/`search`/`view`） | 讀寫 `MEMORY.md`、`topics/`、`archive/`、`inbox/`；生成 `.viewer.html`（gitignored） | `.viewer.html` 內嵌指向 `project.mjs` 的 `--stdin-json` 複製指令；`audit` 邏輯同步供 `healthcheck.mjs` M 面消費 |
| `/skill-forge` | `skill-forge` | 依規則引導沉澱（列現有 skill 目錄、撰寫 `SKILL.md` 或命令檔、跑 `git check-ignore` 驗證） | 寫 `<repo>/.zcode/skills/<name>/SKILL.md` 或 `.zcode/commands/<name>.md` | 新建 skill 佔用 `skills.metadataBudget`，新建命令不佔預算並令 `stop-skill-nudge.mjs` 放行 |
| `/skill-audit` | `skill-forge` | 經 `installed_plugins.json` 取 `installPath` → `scripts/skill-budget.mjs`（含 `--cost` 邊際估價與 `--lint` 體檢） | 讀 `~/.zcode/cli/config.json`、`installed_plugins.json`、`~/.zcode/cli/log/zcode-*.jsonl`、各 skill 根目錄 | 偵測 `skills.metadataBudget` 超限、同名遮蔽與 frontmatter 規格違規 |
| `/guardrails [init\|check\|<描述>]` | `project-guardrails` | 讀現有 `AGENTS.md` / `guardrails.json` 並驗證 | 確認後寫 `.agents/guardrails.json`（回退 `.zcode/`） | 影響 `session-rules.mjs`、`pretooluse-guard.mjs` 及 `memory-loop`（若設定 `memory.dir`） |
| `/impeccable <verb> [target]` | `impeccable` | 路由至 vendored `skills/impeccable/` 設計動詞與參考檔 | 讀寫目標 UI 檔 | 編輯完成後自動觸發 `PostToolUse` `design-hook.mjs` |

### 3.3 Skills 與 Subagents（知識與委派路由層）

| 類別與名稱 | 分發源 ↔ 安裝態 | 觸發條件 | 讀寫與依賴 | 連動關係 |
|---|---|---|---|---|
| `doc-protocol` | `skills/doc-protocol/` ↔ `~/.agents/skills/doc-protocol/`（F 面逐位元組比對） | 任何文件整理、交接、進度/待辦更新 | 執行 `assets/check-doc-budget.py --root .` 讀 `doc-budget.json`、`.agents/HANDOFF.md`、`AGENTS.md` | 與 `project-guardrails` `entrypoints.mjs` 共享 `doc-budget.json`、`BUDGET_DEFAULTS` 與死行語義（`tests/skill-parity.test.mjs` 守衛）；被 `healthcheck.mjs` D 面呼叫 |
| `jtstudio-code-review` | `skills/jtstudio-code-review/` ↔ `~/.agents/skills/jtstudio-code-review/`（安裝態另有 9 份本機專有語言清單） | 審查／複審／可否併入／可否送審 | 只讀 diff、任務檔、實作者報告；寫 `docs/review/ZCODE_*.md`（僅報告，不改碼） | 依 `subagents/AGENTS.md` 路由並行派發 `standards-reviewer` + `spec-reviewer` 輔審；內建固定連動檢查項（觸發鏈／共享狀態／驗證層級） |
| 上游 vendor skills（12 條） | `skills/<name>/` ↔ `~/.agents/skills/` 或 `~/.zcode/skills/`（零改動，`tests/vendored-skills.test.mjs` 守哈希） | 依各自 `description` 自動或手動觸發（受 `skills.metadataBudget` 保護） | 唯讀參考或產出設計/架構文件 | `code-review`／`pr` 與 `jtstudio-code-review` 互斥不共裝；`implementer` 內建 `Skill` 工具可呼叫 `tdd` |
| 專案級 `.zcode/skills/`（7 條） | 隨本倉 `.zcode/skills/` 入 git（不複製到用戶級，避免同名遮蔽） | 專案專屬排錯、驗收、門禁與移植情境 | 如 `plugin-update-acceptance`、`regression-proof`、`zcode-host-internals`、`mimosa-gate-diagnostics` | 指導插件更新後驗收流程（B 面 → `accept-plugin-update.mjs`）與回歸證明標準 |
| `standards-reviewer` / `spec-reviewer` | `subagents/*.md` ↔ `~/.zcode/agents/*.md`（F 面比對，忽略本機 `model`/`thoughtLevel`） | 主審 `jtstudio-code-review` 同訊息並行派發 | 工具：`Read`、`Bash`（唯讀） | 兩軸互不可見，各自回報主審核實後併入審查報告 |
| `researcher` / `implementer` | 同上 | 調研查一手來源 / 獨立 worktree 實作票 | `researcher` 寫調研檔；`implementer` 帶 `Skill` 工具在 worktree 跑 TDD 豎切 | 路由規則母本在 `subagents/AGENTS.md`，同步至 `~/.zcode/AGENTS.md` |

---

## 四、共享狀態與高風險耦合點

改動下表任一檔案或契約時，**必須檢查右側所有消費方**，避免雙源漂移或靜默失效：

| 共享狀態 / 契約 | 寫入方 | 讀取 / 消費方 | 已知坑與守衛 |
|---|---|---|---|
| `doc-budget.json` & `.agents/HANDOFF.md` | 人 / Agent | `doc-protocol/assets/check-doc-budget.py`、`project-guardrails/hooks/lib/entrypoints.mjs`、`healthcheck.mjs` D 面 | `BUDGET_DEFAULTS` 與死行判定（剝反引號後含 `~~`）雙側必同語義；`ledger.path` 預設 `null` 跟隨 `handoff`（`tests/skill-parity.test.mjs`、`tests/entrypoints.test.mjs`） |
| `.agents/guardrails.json`（回退 `.zcode/`） | `/guardrails` / 人 | `project-guardrails`（`context`/`rules`/`entrypoints`）、`memory-loop`（`memory.dir`） | 兩插件共讀同一設定檔；改欄位名或回退順序須雙側驗證；`rules[].action` 拼錯會靜默忽略 |
| `~/.zcode/cli/config.json` | ZCode GUI / 人 | ZCode 宿主、`skill-budget.mjs`（`/skill-audit`） | `skills.metadataBudget` 必須是**裸正數**（如 `30000`）；寫成字串會令整份使用者設定失效；遺失回落 `20000` 會導致技能清單退化只剩名字與路徑 |
| `~/.zcode/cli/plugins/installed_plugins.json` & junction 路徑 | ZCode GUI 更新 | `/memory-add`、`/memory-loop`、`/skill-audit`、`healthcheck.mjs` A/B 面、`accept-plugin-update.mjs` A/C 面 | `~/.zcode` 經 junction 指至 D 盤快取時，`project.mjs` 與 `skill-budget.mjs` 的 CLI 入口判定必須雙側 `realpathSync`（`tests/memory-p0p1.test.mjs` P1 用例） |
| `.agents/memory/`（`MEMORY.md` / `topics/` / `archive/` / `inbox/`） | `memory-loop` CLI | `recall-memory.mjs`、`memory-ops.mjs`、`viewer.mjs`、`healthcheck.mjs` M 面 | `MEMORY.md` 注入上限 4,000 字元；收件箱 ≥5 條或 ≥14 天觸發開場預警；公開倉忽略 `inbox/`、`.viewer.html`、`.MEMORY.md.bak` |
| `~/.zcode/hooks/plugin-telemetry.jsonl` | 三款機制插件 `hooks/lib/io.mjs` | `healthcheck.mjs` E 面 | 三份自包含 `io.mjs` 須保持同語義（`tests/io-telemetry.test.mjs`）；測試須設 `PLUGIN_TELEMETRY=off` |
| 版本號四處同步 | 發版者 | `plugin.json`、`marketplace.json`、`README.md`、`README.en.md` | 本地市場不感知檔案改動，未 bump 不會重拷進安裝快取；且必須最後 bump，防市場拍到半成品快照 |

---

## 五、驗證層級對照（避免「倉內源綠＝已生效」假象）

| 層級 | 指令 / 手段 | 驗證對象 | 不能替代的層級 |
|---|---|---|---|
| **L1 單元與純函數層** | `node --test tests/*.test.mjs` | 倉內源純邏輯、邊界、跨側 parity | 不涵蓋已安裝快取與宿主載入 |
| **L2 鉤子直調層** | `bash plugins/project-guardrails/test/entrypoints.test.sh` | 倉內源鉤子進程輸入輸出 | 不涵蓋安裝快取逐位元組差異 |
| **L3 體檢與連結層** | `node scripts/healthcheck.mjs`（CI 用 `--ci`）、`node scripts/check-md-links.mjs .` | A-H / M 九面、安裝快取逐位元組（B 面）、技能/子 agent 漂移（F 面） | B 面綠只代表檔案一致，不等於安裝態行為已跑通 |
| **L4 安裝態行為層** | `node scripts/accept-plugin-update.mjs`＋經 `installed_plugins.json` 路徑實跑 CLI | 激活快取上的行為回歸（C 面 `ACCEPT_INSTALLED=1`）、宿主日誌對帳（B 面）、`impeccable` 雙啟動分支（D 面）、junction 路徑 | 不涵蓋宿主新會話的真實系統提示與斜槓命令展開 |
| **L5 新會話宿主層** | 開新 ZCode 會話目視檢查開場注入、技能清單描述、子 agent 派發、實觸斜槓命令 | 真實宿主解析配置（如 `skills.metadataBudget`）、實際 SessionStart 順序與技能自動觸發 | 無法由單次 CLI 腳本完全代替，未實測須明記「未驗」 |
