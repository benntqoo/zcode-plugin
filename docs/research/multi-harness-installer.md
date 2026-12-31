# 單倉多 Harness 命令安裝器調研報告（2026-12-31）

- **調研對象**：以 `zcode-plugin` 為單一真源，提供類似 `pstack` / `npx skills` 的一條命令安裝器，支援 Antigravity、ZCode、MiniMax Code、Claude Code、Cursor、OpenAI Codex 等多 agent IDE／CLI，避免維護多份移植倉。
- **操作邊界**：本輪僅唯讀調研與寫規格，未改動任何程式碼、未更動本機安裝態、未 push。
- **證據口徑**：嚴格區分「官方／內建文件宣稱」「本機實測」與「未實測」。

---

## 一、本機 Antigravity 實查（文件宣稱 vs 本機實測）

### 1.1 版本與路徑（本機實測）

| 項目 | 本機實測值（2026-12-31） | 來源 |
|---|---|---|
| 執行檔與版本 | `C:\Users\Ben\AppData\Local\Programs\antigravity\Antigravity.exe`，FileVersion **`2.43.1`** | `Get-Process` 實測 |
| CLI 狀態 | PATH 上無 `agy`／`antigravity`（僅 `codex.ps1`） | `Get-Command` 實測 |
| 全域設定根 | `C:\Users\Ben\.gemini\config\`（含 `config.json`、`mcp_config.json`、`plugins/`、`skills/`、`projects/`、`sidecars/`） | 目錄實查 |
| 內建文件與技能根 | `C:\Users\Ben\.gemini\antigravity\builtin\skills\`（含 `agy-customizations/docs/{hooks,json_configs,mcp_servers,plugins,rules,skills}.md`） | 目錄實查 |
| 對話／工作區資料 | `C:\Users\Ben\.gemini\antigravity\`（`brain/`、`conversations/`、`mcp/`、`plugin_data/`、`scratch/`） | 目錄實查 |
| 已裝插件（5 個） | `android-cli-plugin`、`chrome-devtools-plugin`、`firebase`、`modern-web-guidance-plugin`、`unity`；`config.json` 頂層鍵為 `plugins`、`sidecars`、`userSettings` | `~/.gemini/config/plugins/` 與 `config.json` 實查 |
| 全域技能連結形態 | `~/.gemini/config/skills/` 下為 **Windows Junction**（`d----l`）指向 `C:\Users\Ben\.agents\skills\<name>`（如 `architect`、`poteto-mode`、`setup-pstack`、`tdd`） | `Get-ChildItem` 實查 |

### 1.2 六大能力支援對照（文件宣稱 vs 本機實測）

| 能力 | 官方內建文件宣稱（`agy-customizations/docs/`） | 本機實測驗證 | 關鍵差異與踩坑點 |
|---|---|---|---|
| **Plugins** | 支援；放在 `.agents/plugins/<name>/` 或 `~/.gemini/config/plugins/<name>/`，必要檔 `plugin.json`，可選 `hooks.json`、`mcp_config.json`、`rules/AGENTS.md`、`skills/<name>/SKILL.md`；開關記於 `config.json` 的 `plugins.<dir>.enabled` | **已實測**：`~/.gemini/config/plugins/` 有 5 個插件運作中；`firebase` 插件內含 `plugin.json`、`rules/`、`skills/`、`agents/` | **原生插件的 `hooks.json` 必須放插件根目錄**（`<plugin>/hooks.json`），不走 `hooks/hooks.json`（僅 `agy plugin install` 匯入 Claude/Gemini CLI 擴充時才做 staging） |
| **Hooks** | 支援 6 個事件：`SessionStart`、`PreToolUse`、`PostToolUse`、`PreInvocation`、`PostInvocation`、`Stop`；僅支援 `type: "command"`（Windows 經 `cmd /c`、Unix 經 `sh -c`）；環境變數 `PLUGIN_ROOT`、`PLUGIN_DATA`；stdin/stdout 採**嚴格 camelCase protojson** | **部分未實測**：本機尚未在 `~/.gemini/config/plugins/` 實裝自研 `hooks.json`（列為 Antigravity 先行驗證必測項） | 與 ZCode／Claude Code 結構大異：① 頂層為具名 map `{ "<name>": { "PreToolUse": [...] } }`；② `SessionStart`/`Stop` 為扁平陣列，`PreToolUse`/`PostToolUse` 才包 `matcher`+`hooks`；③ `SessionStart` 輸出為 `injectSteps: [{ systemMessage: { systemMessage: "..." } }]`（未知鍵如 `additionalContext` 會導致 protojson 解析失敗並 fail-open）；④ `Stop` 用 `decision: "continue"`（非 `block`）；⑤ `PreToolUse` 用 `decision: "deny"\|"ask"\|"force_ask"\|"allow"`（支援 `overwrite` 淺合併參數） |
| **Skills** | 支援漸進式揭露（只載 `name`+`description`）；發現路徑：工作區 `.agents/skills/*/SKILL.md`、向上遞迴、全域 `~/.gemini/config/skills/`、`skills.json` 顯式宣告 | **已實測**：`~/.gemini/config/skills/` 透過 Junction 指向 `~/.agents/skills/` 正常生效；專案 `.agents/skills/` 與本會話系統提示中的 `Available skills` 一致 | 工作區優先於全域（與 ZCode「用戶級遮蔽專案級」**相反**！需特別標註避免誤判） |
| **Rules** | 支援 `GEMINI.md`、`AGENTS.md`、`.agents/rules/*.md`、插件內 `rules/AGENTS.md`；單檔上限 24 KB，常駐規則獨立預算 20,000 tokens（超限降級成路徑指標） | **已實測**：本會話已自動注入 `d:\Code\JTStudio\zcode-plugin\AGENTS.md` 與 `firebase/rules/remote-env-auth.md` | 不與 skills 共用預算，但有 24 KB 單檔上限 |
| **Subagents** | `agy-customizations/docs/` **未單列 `agents.md` 文件**；系統內建 `self`/`research`/`browser`/`image-generator` 與執行期 `define_subagent` | **已實測（文件漏記）**：`~/.gemini/config/plugins/firebase/agents/firestore-rules-author.md` 確實被宿主載入並在 `Available subagents` 可見 | 屬「文件未寫但本機實測可行」的關鍵發現：自訂 subagent 可隨 Antigravity 插件 `agents/*.md` 分發（是否支援獨立 `~/.gemini/config/agents/` 尚**未實測**） |
| **MCP** | `mcp_config.json`（全域 `~/.gemini/config/mcp_config.json` 或插件根 `mcp_config.json`），支援 `stdio` 與 Streamable HTTP（`url`，不支援舊 SSE） | **已實測**：`~/.gemini/config/mcp_config.json` 存在，本會話已載入 `codegraph` MCP | 插件級 MCP 啟停隨插件，工具自動加命名空間 |
| **Commands（斜槓命令）** | 內建固定斜槓（`/plan`、`/goal` 等），無對外自訂 `commands/*.md` 插件介面 | **已實測**：本機 5 個已裝插件皆無 `commands/` 目錄 | 需降級為 Skill（以 `SKILL.md` 觸發詞替代 `/memory-loop` 等命令） |

---

## 二、六大 Harness 能力矩陣

> **標註規則**：`✅` 官方文件＋本機實測、`📄` 官方文件宣稱（本機未實測）、`⚠️` 部分支援／需降級、`❌` 不支援。

| 維度 | Antigravity (`2.43.1`) | ZCode（本倉主場） | MiniMax Code（`minimax-code-plugin` 實證） | Claude Code | Cursor | OpenAI Codex CLI |
|---|---|---|---|---|---|---|
| **插件封裝** | ✅ 原生目錄 `plugins/<name>/plugin.json`（`~/.gemini/config/plugins/`） | ✅ 本地市場 `marketplace.json` + `.zcode-plugin/plugin.json`（GUI 兩跳拷貝） | ✅ 本地目錄 `.minimax-plugin/plugin.json`（`<DataDir>/plugins/<name>/` 自動掃描） | 📄 市場/外掛 `.claude-plugin/plugin.json` + `/plugin install` | 📄 外掛 `/add-plugin`（`cursor/plugins`） | ❌ 無原生插件市場（以 `config.toml` + `.agents/skills/` 組合） |
| **Hooks 事件** | 📄 `SessionStart`, `PreToolUse`, `PostToolUse`, `PreInvocation`, `PostInvocation`, `Stop`（6 種） | ✅ `SessionStart`, `PreToolUse`, `PostToolUse`, `Stop` 等（7 種，見 `docs/analysis/zcode-capability-gaps.md`） | ✅ `SessionStart`, `PreToolUse`, `PostToolUse`, `Stop` | 📄 `SessionStart`, `SessionEnd`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `Stop`, `SubagentStart/Stop`, `PreCompact`, `Notification` | 📄 `.cursor/hooks.json`（lifecycle / stop loop / pre-post tool） | 📄 事件鉤子（如 `PreToolUse` stdin JSON，持續演進中） |
| **Hooks 執行與協議** | 📄 `type: "command"`（`cmd /c` / `sh -c`）；**camelCase protojson**；`injectSteps`／`decision: "continue"` | ✅ `type: "process"` + `args[]` + `timeoutMs`；snake_case JSON；`hookSpecificOutput.additionalContext`／`decision: "block"` | ✅ `type: "command"` + `commandWindows` + `timeout`（秒，1–10）；`${PLUGIN_ROOT}`；工具名小寫 `edit`/`write` | 📄 `type: "command"`（shell）；stdin JSON；exit 2 阻擋或 `permissionDecision` JSON；stdout 注入 `SessionStart` | 📄 `.cursor/hooks.json` shell command | 📄 stdin JSON 攔截；沙箱模式由 `config.toml` 控制 |
| **Skills** | ✅ `.agents/skills/`、`~/.gemini/config/skills/`、`skills.json`（工作區優先） | ✅ `~/.agents/skills/`、`~/.zcode/skills/`、`<repo>/.zcode/skills/`（**用戶級優先遮蔽專案級**；有 `metadataBudget` 上限） | ✅ `<repo>/.minimax/skills/`、插件內 `skills/`（**無斜槓命令，改用 Skill 觸發**） | 📄 `~/.claude/skills/`、`.claude/skills/`（漸進式揭露） | 📄 `.cursor/skills/<name>/SKILL.md`（漸進式揭露） | 📄 `~/.agents/skills/`、`.agents/skills/` + `agents/openai.yaml`（可禁隱式觸發） |
| **Rules** | ✅ `AGENTS.md` / `GEMINI.md` / `.agents/rules/*.md` / 插件 `rules/AGENTS.md`（24 KB 單檔，20k token 獨立預算） | ✅ `~/.zcode/AGENTS.md`（全域）+ `<repo>/AGENTS.md` | ✅ 僅專案根 `AGENTS.md`（**無用戶級常駐規則入口**） | 📄 `~/.claude/CLAUDE.md` + `<repo>/CLAUDE.md`（階層載入） | 📄 `.cursor/rules/*.mdc`（支援 glob）+ `AGENTS.md` | 📄 `~/.codex/AGENTS.md` + 階層 `AGENTS.md` / `AGENTS.override.md` |
| **Subagents** | ✅ 內建 + 插件 `agents/*.md`（`firebase` 實證）+ `define_subagent` | ✅ `~/.zcode/agents/<name>.md`（單檔複製，支援 `Skill` 工具） | ✅ 插件 `review-agents`（Agent-only 包） | 📄 `.claude/agents/` / `~/.claude/agents/` | 📄 內建 Explore/Browser + `.cursor/agents/` | 📄 支援子代理委派（設定演進中） |
| **Commands（自訂斜槓）** | ❌ 僅內建斜槓（需降級為 Skill） | ✅ `plugins/<name>/commands/*.md`、`.zcode/commands/*.md` | ❌ 無（已於 `minimax-code-plugin` 實證降級為 Skill） | 📄 `.claude/commands/*.md`、外掛命名空間 `/plugin:cmd` | 📄 Chat UI `/command`（可由 skill/plugin 暴露） | ⚠️ 以 Skill 顯式呼叫或 CLI 參數為主 |
| **MCP** | ✅ `~/.gemini/config/mcp_config.json` + 插件 `mcp_config.json`（Stdio + Streamable HTTP） | ✅ `~/.zcode/cli/config.json` 的 `mcp.servers` | ✅ 獨立 MCP 設定 | 📄 `~/.claude.json` / `.mcp.json` | 📄 `.cursor/mcp.json` / Settings | 📄 `config.toml` `[mcp_servers.<name>]` / `codex mcp add` |
| **User / Project Scope** | 兩者皆有（工作區 > 全域 > 內建） | 兩者皆有（專案 hooks 預設待信任；用戶 skill 遮蔽專案 skill） | 兩者皆有（專案 hooks 預設關且改動即重關；無用戶級 `AGENTS.md`） | 兩者皆有（`~/.claude/` vs `.claude/`） | 兩者皆有（User vs `.cursor/`） | 兩者皆有（`~/.codex/` vs `.codex/` + `.agents/`） |

---

## 三、`pstack` 與同類單倉多 Harness 安裝器做法分析

結合公開資料與本機實測（`C:\Users\Ben\.agents\.skill-lock.json` 27,576 B、`~/.gemini/config/skills/` Junctions、`minimax-code-plugin/scripts/install.ps1`）：

| 維度 | `vercel-labs/skills`（`npx skills`） / `open-pstack` | `minimax-code-plugin/scripts/install.ps1`（既有自研） | 對本專案的借鑑結論 |
|---|---|---|---|
| **單一入口體驗** | `npx skills add <repo>` 或 `npx open-pstack`，偵測本機已裝 agent（本機 `.skill-lock.json` 列出 18 種 agent ID 含 `antigravity`/`claude-code`/`cursor`/`codex`）並一鍵分發 | 單一 PowerShell 腳本，僅服務 MiniMax Code，需手動指定 `-DataDir` | 採純 Node.js ESM CLI（零外部 npm 依賴，跨 Windows/macOS/Linux），一條命令支援 `--harness <id\|all>` |
| **安裝模式（Symlink vs Copy）** | 預設 `symlink`（Windows 實測建立 **Junction** 指回 `~/.agents/skills/<name>`，零複製、改源即生效），可選 `copy` 供隔離或入 git | 僅 `copy`（因需轉換/驗證獨立包且防路徑寫死） | **分層混合策略**：Skills 優先 `junction`（或可選 `copy`）；需協議轉譯的 Plugins／Hooks 必須走 `render + copy`（產出該 harness 原生格式），不可直接 symlink 源碼目錄 |
| **鎖檔與完整性（Lockfile + Hash）** | `~/.agents/.skill-lock.json` 記錄 `commit`、`skillFolderHash`（樹哈希）、`installedAt`、`updatedAt`、`lastSelectedAgents`、`lastSelectedScope` | 無鎖檔；僅在安裝前後跑 `validate.mjs` | 必須引入獨立鎖檔（如 `~/.agents/.zcode-harness-lock.json` 或專案級 `.agents/.harness-lock.json`），記錄每個 target 的 `harness`、`component`、`version`、`mode`、`sourceSha256`、`renderedSha256`、`files[]`、`configPatchKeys[]` |
| **更新與卸載（Update / Uninstall）** | 依鎖檔比對遠端/本地 `skillFolderHash`，只重裝變動項；卸載時只刪鎖檔內登記的連結/目錄 | 僅覆蓋同名插件目錄，無 `uninstall` | 卸載與更新必須**嚴格受鎖檔約束（owned-only）**：絕不刪除鎖檔未登記的使用者既有檔案（如本機 9 份安裝態專有語言清單！） |
| **設定檔合併與備份** | `skills` 主要處理目錄連結，較少動宿主 `config.json`；`open-pstack` 透過 `/setup-pstack` 互動設定 | 不改宿主 `config.json` | 動任何宿主 JSON／TOML（如 `~/.gemini/config/config.json`、`~/.zcode/cli/config.json`、`~/.claude/settings.json`）前**強制建立帶時間戳備份＋原子寫入＋鍵級白名單合併＋JSON/TOML 解析驗後** |
| **健康檢查（`doctor`）** | 檢查連結有效性、鎖檔一致性與目標路徑存在 | `validate.mjs` + `contract-check.mjs`（對齊宿主契約） | 整合為統一 `doctor`：驗鎖檔完整性、樹哈希漂移、壞連結、宿主設定合法性（如 ZCode `skills.metadataBudget` 為裸正數）、以及各 harness 契約合規 |

---

## 四、適配設計關鍵決策分析

### 4.1 為什麼「直接共裝同一份檔案」行不通？

本輪實測已證明三大硬性協議分歧，決定必須採 **`Core（純邏輯與真源） + Harness Adapters（轉譯與部署層）`**：

1. **Hooks I/O 契約不可互通**：
   - ZCode：`type: "process"` + `args[]`、snake_case、`hookSpecificOutput.additionalContext`、`decision: "block"`。
   - Antigravity：`type: "command"`（`cmd /c` / `sh -c`）、**嚴格 camelCase protojson**、`injectSteps: [{ systemMessage: { systemMessage } }]`、`decision: "continue"`、根目錄 `hooks.json`、頂層具名 map。
   - MiniMax：`type: "command"` + `commandWindows`、`timeout`（秒 1–10）、小寫工具名 `edit`/`write`。
   - Claude Code：`type: "command"`、exit 2 阻擋、`permissionDecision`、`settings.json` 內嵌。
   → **解法**：Core 提供與宿主無關的純函數邏輯（`memory-ops`、`store`、`entrypoints`、`guard`、`skill-budget`）與標準事件輸入/輸出 IR（Intermediate Representation）；每個 Adapter 附極薄的 **shim 封裝器（~30–50 行）** 負責 stdin/stdout 協議轉譯，避免重複維護多份業務邏輯。
2. **能力邊界不對稱（必須顯式降級，禁止靜默丟棄）**：
   - 無斜槓命令（Antigravity、MiniMax）→ 自動將 `commands/*.md` 降級封裝為對應 Skill（附觸發詞說明）。
   - 無用戶級 `AGENTS.md`（MiniMax）→ `doctor` 與安裝輸出明示需寫入專案根 `AGENTS.md`，並改以 Skill 觸發補強。
   - 無 `PreToolUse` 或專案 hooks 待信任（ZCode／MiniMax 專案層）→ 優先裝於用戶級插件，若目標不支援則輸出 `DEGRADED` 清單。
3. **Copy vs Junction 策略（Windows 實務）**：
   - **Windows Junction**（不需管理員權限，不像 file symlink）：適合純靜態資產（`skills/<name>/`），與本機 `~/.gemini/config/skills/` 既有做法一致。但注意兩坑：① 目標與源在不同磁碟或移除目錄時須先 `unlink`/刪除 junction 本體，避免工具遞迴刪真源；② Node ESM 經 junction 執行時 `import.meta.url` 會解析為真實路徑，CLI 入口必須雙側 `realpathSync`（已於 `memory-loop 1.2.0`、`skill-forge 1.2.3` 實證修復）。
   - **Render + Copy**：適合插件包與 hooks（不同 harness 需不同 `plugin.json`、`hooks.json` 與薄 shim），且可做發版快照與 SHA-256 樹哈希鎖定。
4. **設定合併安全**：
   - 本倉已有慘痛前車之鑑：`~/.zcode/cli/config.json` 若寫壞 JSON 或把 `skills.metadataBudget` 寫成字串，整份使用者設定會被宿主置空。
   - 規則：**只改自己宣告的鍵路徑（owned keys）**；寫入前必做 `config.json.bak-<ts>` 備份；寫入走 `.tmp` + `renameSync` 原子替換；寫後立即重讀 `JSON.parse` 並斷言未觸碰區塊（`plugins`/`mcp`/`userSettings`）與備份 `deepStrictEqual`。
5. **版本漂移偵測**：
   - 透過鎖檔記錄 `sourceSha256`（倉內真源樹哈希）與 `renderedSha256`（產出裝態樹哈希）。
   - `doctor` 同時比對「倉內源 ↔ 鎖檔 `sourceSha256`」（偵測源更新未重裝）與「鎖檔 `renderedSha256` ↔ 實際安裝目錄」（偵測安裝態被手動改壞或宿主覆蓋），徹底取代脆弱的 mtime 判斷。

---

## 五、遷移路線、退役條件、成本與最壞情況

### 5.1 路線原則：以 `zcode-plugin` 為唯一真源，Antigravity 先行驗證

1. **為何不新開第三個倉庫**：新開倉庫會立刻製造第三份真源；在 `zcode-plugin` 內以模組化方式引入 `core`／`adapters`／`cli`，現有 `plugins/`、`skills/`、`subagents/` 與 ZCode 市場完全零破壞相容。
2. **為何 Antigravity 先行驗證沉澱**：
   - 本機 Antigravity `2.43.1` 已就緒，且其協議差異最大（protojson camelCase、根目錄 `hooks.json`、無自訂斜槓命令、插件 `agents/` 支援），先拿它打通能一次逼出 Core/Adapter 抽象層的真實接縫。
   - 驗證策略：先以單一最小切片（`memory-loop` 1.2.0 的 `SessionStart` 注入 + `/memory-add` 降級為 Skill + `jtstudio-code-review` 技能同步）在 Antigravity 實機開新會話跑通並沉澱踩坑，再擴展至 `project-guardrails` 與 `skill-forge`。

### 5.2 `minimax-code-plugin` 退役條件（硬閘門，缺一不可）

`D:\Code\JTStudio\minimax-code-plugin` 只有在同時滿足下列 **5 項條件** 後才可標記封存／退役（加墓碑 README 指向 `zcode-plugin`）：

1. `minimax` adapter 能從 `zcode-plugin` 單源自動產出 4 個完整包（`skill-forge`、`memory-loop`、`project-guardrails`、`review-agents`），且通過現有 `minimax-code-plugin` 的 `validate.mjs` 與 `contract-check.mjs` 全部檢查。
2. 產出的 4 個包在實機 MiniMax Code 新會話完成等價激活驗收（4 個插件無診斷、`SessionStart`/`PreToolUse`/`Stop` 實測觸發、`review-agents` 可派發）。
3. `install` / `update` / `uninstall` / `doctor` 在 MiniMax 沙箱與本機實跑皆冪等通過，且 `uninstall` 不傷及既有使用者設定。
4. `zcode-plugin` CI（Ubuntu + Windows／Node 22+）已納入 `minimax` adapter 的契約測試與渲染快照回歸。
5. 至少連續完成 **1 次功能更新**（例如 `memory-loop` 或 `project-guardrails` 改版）經單倉命令同步至 ZCode + Antigravity + MiniMax 三端無手工補丁。

### 5.3 成本、風險與最壞情況

| 面向 | 評估 | 緩解與回滾預案 |
|---|---|---|
| **初期開發成本** | 中（約 3–5 個迭代：Core 抽取＋CLI 骨架＋Antigravity adapter 實測＋ZCode/MiniMax adapter 接線） | 嚴格分階段：Phase 1 只做只讀 `doctor`＋Antigravity 最小切片，驗證可行再擴張 |
| **宿主協議變動風險** | 高（Antigravity／Cursor／Codex 均快速演進，hooks schema 可能變更） | 每個 Adapter 內建契約自檢（借鑑 `minimax-code-plugin/scripts/contract-check.mjs`），未知版本先 `dry-run` 警告不強寫 |
| **ZCode 兩跳市場衝突** | 中（ZCode GUI 市場有自己的鏡像與版本快取機制） | ZCode adapter 不繞過或篡改 ZCode 內部安裝快取，只管「技能/子 agent 同步 + 檢查/導引 GUI 更新 + `healthcheck`/`accept` 驗收」 |
| **設定檔損毀風險** | 高（曾發生 `config.json` 遺失 `skills.metadataBudget` 或格式錯導致整份置空） | 寫前必備份、白名單鍵合併、原子替換、寫後解析＋未改區塊 `deepStrictEqual` 驗證，任一失敗自動回滾備份 |
| **最壞情況（Worst Case）** | ① 抽象過度導致 `zcode-plugin` 原有插件結構複雜化；② Antigravity 實機 hooks protojson 與文件有出入導致靜默 fail-open 無法注入；③ 誤刪本機 9 份安裝態專有語言清單或壞掉 `~/.gemini/config/config.json` | ① 現有 `plugins/` 保持為 ZCode 市場原生結構不動，Adapter 只讀不反侵入；② Phase 1 先做單一最小探針驗證 Antigravity `SessionStart` 真實回灌，若受阻則降級為 Skills+Rules+MCP 模式（仍省 80% 同步成本）；③ 鎖檔 `owned-only` 原則＋寫前備份確保隨時可一鍵恢復原狀 |

---

## 六、來源與實測證據索引

1. **Antigravity 內建官方文件**（本機 `2.43.1`）：`C:\Users\Ben\.gemini\antigravity\builtin\skills\agy-customizations\SKILL.md` 及 `docs/{hooks,plugins,rules,skills,mcp_servers,json_configs}.md`。
2. **本機實測證據（2026-12-31 唯讀查詢）**：`Antigravity.exe` `2.43.1`、`C:\Users\Ben\.gemini\config\{config.json,mcp_config.json,plugins/,skills/}`、`C:\Users\Ben\.gemini\config\plugins\firebase\agents\firestore-rules-author.md`、`C:\Users\Ben\.agents\.skill-lock.json`（27,576 B）。
3. **本倉與下游移植倉實證**：`docs/analysis/zcode-capability-gaps.md`、`docs/linkage-map.md`、`D:\Code\JTStudio\minimax-code-plugin\{README.md,scripts/install.ps1}`。
4. **公開資料（2025–2026）**：`vercel-labs/skills`（`npx skills`）、`pstack` / `open-pstack`、Claude Code 官方 Hooks／Skills／Subagents 文件、Cursor 官方 Rules／Skills／Hooks／Subagents／MCP 文件、OpenAI Codex CLI 官方 `config.toml`／`AGENTS.md`／Skills／MCP 文件。
