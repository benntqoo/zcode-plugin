# `memory-loop` 優化規格調研報告

- **調研日期**：2026-12-30
- **專案與工作目錄**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`）
- **任務檔**：`tasks/antigravity/261230_1933_memory_loop_research.md`
- **操作紅線**：純調研與規格提案，未修改任何插件代碼、未 commit、未 push。
- **核心定位**：`memory-loop` 是**跨 Agent / 跨 IDE / 跨機器遷移的可攜記憶真值層**（隨 git 走，落在 `<repo>/.agents/memory/MEMORY.md`），與 IDE 自帶本機記憶分層互補，不重複造 IDE 私有黑盒；**全自動抓取回覆已證偽**（實測 3 倉 511 候選九成垃圾、274 條只蒸出 3 條，`plugins/memory-loop/README.md:16-18`）。

---

## 一、Hook 能力邊界（ZCode vs MiniMax Code）

證據來源：
- **ZCode**：`docs/analysis/zcode-capability-gaps.md`（反編譯 `zcode.cjs` 運行時契約）、`plugins/memory-loop/hooks/lib/io.mjs`、`plugins/skill-forge/hooks/stop-skill-nudge.mjs`。
- **MiniMax Code**：本機內建權威契約 `C:\Users\Ben\.minimax\.builtin-skills\plugin-creator\references\local-plugin-hooks.md`、`D:\Code\JTStudio\minimax-code-plugin\scripts\contract-check.mjs`。

### 1.1 事件與能力矩陣

| Hook 事件 | ZCode | MiniMax Code | 能否注入上下文 (`additionalContext`) | 能否讀 transcript / 本回合改動 |
|---|---|---|---|---|
| `SessionStart` | ✅ (`startup\|resume\|clear\|compact`；`resume` 實測不觸發但保留防禦) | ✅ (`startup\|resume\|clear\|compact\|fork`) | ✅ 兩側皆可 | MiniMax stdin 含 `transcript_path`；ZCode 是否傳 `transcript_path` **未驗證** |
| `SessionEnd` | ❌ 不支援 | ✅ (`clear\|logout\|resume\|other`) | ❌ 僅觀察（禁止輸出 stdout，3s 總預算） | MiniMax 含 `transcript_path`；不適合觸發模型互動 |
| `UserPromptSubmit` | ✅ | ✅ (無 matcher) | ✅ 兩側皆可（MiniMax 亦支援 `decision: "block"`） | 可讀 `prompt`；**每輪都跑**，重複注入會燒上下文 |
| `PreToolUse` | ✅ | ✅ (`tool_name` 小寫) | ✅ MiniMax 可；ZCode 僅 `permissionDecision`（`additionalContext` **未驗證**） | 可讀 `tool_name` / `tool_input` |
| `PostToolUse` | ✅ | ✅ (`tool_name` 小寫) | ✅ 兩側皆可（`impeccable` 已實測 ZCode 消費） | 可讀 `tool_name` / `tool_input` / `tool_response`，可累計改檔紀錄 |
| `PostToolUseFailure` | ✅ | ❌（併入 `PostToolUse`） | **未驗證** | 同上 |
| `PermissionRequest` | ✅ | ✅ | ❌（只回許可決策） | 不適用 |
| `Stop` | ✅ (無 matcher) | ✅ (無 matcher) | 透過 `decision: "block"` + `reason` 推模型續跑 1 輪 | 兩側 stdin 均含 `stop_hook_active`、`last_assistant_message`；MiniMax 另含 `transcript_path`；**兩側均不直接提供本回合改檔清單**（需靠 `git status` 或 `PostToolUse` 累計） |
| `SubagentStart` / `SubagentStop` | ❌ 不支援 | ✅ (`agent_type`) | `SubagentStart` 可；`SubagentStop` 可 `block` | `SubagentStop` 含 `last_assistant_message` |
| `PreCompact` / `PostCompact` | ❌ 不支援（只能靠 `SessionStart(compact)` 事後補刀） | ✅ (`manual\|auto`) | `PreCompact` 可 `block` 延後普通壓縮；`PostCompact` 僅觀察 | 僅 `trigger` |

### 1.2 I/O 契約與硬邊界

| 維度 | ZCode | MiniMax Code |
|---|---|---|
| Handler 形制 | `type: "process"` + `args[]` + `timeoutMs`（毫秒） | `type: "command"` + `commandWindows` + `timeout`（1–10 秒，整數） |
| 總預算／並發 | **未驗證**（無公開硬上限文件） | 普通事件共享 **15 秒**、`SessionEnd` 共享 **3 秒**；同時最多 8 指令 |
| 體積上限 | **未驗證**（現以 `MEMORY_LOOP_MAX_CHARS=4000` 保守控制） | stdin ≤ **1 MiB**；stdout/stderr ≤ **64 KiB**；注入文字 ≤ **65,536 字元**；溢出即殺進程 |
| 非同步 Hook | schema 有 `async: boolean`，但語意**未驗證** | **明確禁止** `async` / `prompt` / `agent` / `http` / `mcp_tool` |
| 錯誤語意 | 放行 = 空輸出 + exit 0；非 0 記 `hook.run.failed`；插件用 `emitFailOpen` 寫入 `~/.zcode/hooks/plugin-telemetry.jsonl` | exit 0 + 合法 JSON；exit 2 = block；其他非 0 fail-open；遙測寫 `${PLUGIN_DATA}/telemetry.jsonl` |
| 數據目錄持久性 | 重裝插件會清空 `ZCODE_PLUGIN_DATA`（`AGENTS.md:20`），狀態必須可從零重建 | `${PLUGIN_DATA}` 為宿主持久目錄，仍應設計成可從零重建 |

---

## 二、半自動寫入（Stop Nudge）

### 2.1 可行性與誤報控制

- **可行性**：ZCode 與 MiniMax Code 的 `Stop` 均提供 `stop_hook_active`、`last_assistant_message`、`session_id`、`cwd`，且支援 `{"decision":"block","reason":"..."}`（`skill-forge/hooks/stop-skill-nudge.mjs` 已驗證可行）。
- **核心挑戰**：`Stop` block 會讓模型多跑一整輪（使用者等待 + 燒 token），若與 `skill-forge` 同時觸發，會造成**雙重打擾**（甚至連續 block 兩次）。
- **防誤報四道閘設計**：
  1. **震盪閘**：`stop_hook_active === true` → 立即放行。
  2. **節流閘**：每 `session_id` 最多提醒 1 次（狀態落 `PLUGIN_DATA/memory-nudge-state.json`，上限 200 筆自動剪枝；與 `skill-forge` 同構）。
  3. **已寫抑制閘**：若 `last_assistant_message` 已提及 `/memory-add` / `memory-add` / `inbox/`，**或**本倉 `inbox/` 內已有 `mtime >= session 開始時間（或近 10 分鐘內）` 的候選檔 → 放行（代表本輪已寫過）。
  4. **精準觸發與「與 `skill-forge` 互斥分區」閘**：
     - **實質工作證據**：本輪有改檔或跑測試（讀 `git status --porcelain` 非空，或 `last_assistant_message` 含測試／環境／外部系統關鍵訊號且長度 ≥ 120 字）。
     - **與 `skill-forge` 共存策略（關鍵）**：因兩插件的 `PLUGIN_DATA` 彼此隔離，無法共享狀態檔；最乾淨的零耦合方案是**訊號互斥分區**：
       - `skill-forge` 守「`DONE_RE && LESSON_RE && PATH_RE`（可複用多步方法論）」。
       - `memory-loop` Stop nudge **主動避讓**：若同一段 `last_assistant_message` 已命中 `skill-forge` 的三訊號組合，**`memory-loop` 直接放行**（讓 `skill-forge` 單獨提醒，避免雙重 block）；`memory-loop` 只在命中「外部環境怪癖 / 工具限制 / 帳號權限 / 用戶偏好 / 事實更正」類訊號（`ENV_FACT_RE`）且未命中 `skill-forge` 時才提醒。
       - 進階可選：透過環境變數 `MEMORY_LOOP_STOP_NUDGE=on|off`（**預設建議先 `off` 或 opt-in 灰度**）讓使用者可控開關。

### 2.2 成本、風險與守衛

- **成本**：每次 `Stop` 多起一個 Node 進程（~30–60 ms）；命中時多 1 輪 LLM 對話。若跑 `git status --porcelain` 在大倉約 50–150 ms（需設 `timeout: 500ms` 並 fail-open）。
- **靜默失效風險**：
  - `last_assistant_message` 在未來宿主改欄位名時變空 → 永遠靜默放行。
  - `PLUGIN_DATA` 重裝清空 → 單次跨重裝可能多提醒 1 次（低害）。
  - 誤報率過高會導致使用者厭煩並停用整個插件。
- **healthcheck 守衛**：單測覆蓋四道閘（含「命中 `skill-forge` 三訊號時 `memory-loop` 主動讓路」的互斥夾具）；遙測 E 面監控 `memory-loop` 的 `block` 比例（若 `block / (block + pass) > 15%` 即訊號過寬）。
- **建議優先級**：**P2（選配 / 預設關閉，先觀測手動 `/memory-add` 覆蓋率再決定是否啟用）**。理由：現有 `SessionStart` `ADD_HINT` + 倉庫 `AGENTS.md` 一行規則已無額外輪次成本；`Stop` block 屬高侵入手段。

---

## 三、蒸餾自動觸發（Inbox ≥ N / 待確認 Diff）

### 3.1 方案設計

因 Hook 為同步輕量腳本（無 LLM 調用能力，MiniMax 上限 10 秒），「自動蒸餾」的正確邊界是**由 Hook 觸發提示，由模型產出 Diff，由人確認後才落盤與清收件箱**：

1. **門檻升級提示（`SessionStart`）**：
   - 新增可配置門檻 `MEMORY_LOOP_DISTILL_THRESHOLD`（預設 `5` 條）與過期門檻 `MEMORY_LOOP_DISTILL_MAX_AGE_DAYS`（預設 `14` 天）。
   - 當 `pending < threshold` 且未超齡：維持現行溫和提示（「需要時運行 `/memory-loop`」）。
   - 當 `pending >= threshold` 或最舊候選 ≥ 14 天：`SessionStart` 升級為**結構化待蒸餾清單**（於 `additionalContext` 內附每條候選的 `[type] fact (ts)` 一行摘要，上限 800 字元），並提示模型：「若使用者同意，可先執行 `/memory-loop --dry-run` 產出 `MEMORY.md` 建議 diff 供確認」。
2. **確認介面（兩階段 `/memory-loop`）**：
   - 擴充 `/memory-loop` 支援 `--dry-run`（或預設預覽模式）：模型讀 `MEMORY.md` + `pending` → 輸出分類表（並入 / 合併 / 取代 / 丟棄）與目標 `MEMORY.md` 變更 diff → **等待使用者回覆確認** → 確認後寫入 `MEMORY.md` 並執行 `clear-inbox`。
3. **失敗回退與原子順序**：
   - **順序鐵律**：先備份 `MEMORY.md` → 寫入新 `MEMORY.md`（先寫 `.tmp` 再 `renameSync` 原子替換）→ 驗證新檔非空且含 `<!-- memory-loop -->` 標頭 → **最後才執行 `clear-inbox`**。
   - 若任一步失敗：保留 `inbox/` 完整不動；`MEMORY.md` 可隨時由 `git checkout -- .agents/memory/MEMORY.md` 或 `.MEMORY.md.bak` 回退，絕不出現「收件箱清了但記憶沒寫進去」的資料遺失。

### 3.2 成本、風險與守衛

- **成本**：極低（`SessionStart` 本來就會呼叫 `listInbox(ctx)`，只需加計數與日期比較，0 額外 IO）。
- **靜默失效風險**：
  - 門檻過高導致候選長期堆積無人蒸餾；或清單塞太多字元擠壓 `MEMORY.md` 的 4,000 字元預算（解法：候選摘要單獨限額 ≤ 800 字元，不侵蝕 `MEMORY.md` 配額）。
  - 模型跳過確認直接 `clear-inbox`（解法：把 `--dry-run` / 先報 diff 再清收件箱寫成 `/memory-loop` 命令硬步驟）。
- **healthcheck 守衛**：在 `healthcheck.mjs`（或 `project.mjs status`）增加 `oldestPendingDays` 與 `pendingOverThreshold` 欄位，體檢時可見積壓警告；單測覆蓋門檻觸發與摘要截斷。
- **建議優先級**：**P0（納入 MVP）**。低成本、零新事件依賴、直接解決「收件箱忘了蒸餾」的真實斷點。

---

## 四、注入相關性排序（4,000 字元內分層與排序）

### 4.1 現況痛點（已從代碼確認）

`plugins/memory-loop/hooks/recall-memory.mjs:46-50` 現行邏輯為**純前綴硬截斷**：
```js
if (mem.length > MAX_CHARS) {
  const cut = mem.lastIndexOf("\n", MAX_CHARS);
  mem = `${mem.slice(0, cut > MAX_CHARS * 0.8 ? cut : MAX_CHARS)}\n…（已截断，完整内容见 ${memFile}）`;
}
```
後果：一旦 `MEMORY.md` 超過 4,000 字元，**排在檔案後半段的所有條目永久不會被注入**，且目前沒有任何體檢會對「已超 4,000 字元截斷」發出告警（靜默失憶）。

### 4.2 分層＋相關性排序方案

借鑑 Claude Code（`MEMORY.md` 作為索引 + topic 檔）與 Cursor（`alwaysApply` + `globs`）：

1. **兩層結構（向下相容現有單檔 `MEMORY.md`）**：
   - **常駐層（`MEMORY.md`）**：控制在 2,500–3,500 字元內，按 `##` 主題分區，保留高頻必讀事實與指向細部主題檔的指針。
   - **按需檢索層（`<memoryDir>/topics/<slug>.md` + CLI `search`）**：較長的專題事實拆至 `topics/`，不佔 `SessionStart` 預算；新增 `node project.mjs search <關鍵字>` 供模型按需檢索（零外部依賴，純子字串／標籤匹配）。
2. **超過 `MAX_CHARS` 時的智慧排序截斷（取代無腦前綴截斷）**：
   - 以 `MEMORY.md` 的 `##` 區塊或逐條項目（`- **...**`）為單位評分，優先保留高分條目直到填滿 `MAX_CHARS`：
     - **路徑親和分（+3）**：取 `git status --porcelain`（當前改動檔，100ms timeout fail-open），若條目內出現對應目錄／檔名（例如 `plugins/memory-loop`、`android/`），優先保留。
     - **類型權重（+2 / +1）**：`pitfall` / `convention` 優先於 `preference` / `pointer`。
     - **時效分（+1）**：條目含近 30 天日期 `YYYY-MM-DD` 加分。
     - **必留標記（+10）**：標有 `[pin]` 或位於 `## 核心` 區塊的條目永不裁切。
   - 被裁掉的條目在尾部附一行索引提示：「另有 N 條未注入（主題：X, Y），可用 `project.mjs search` 或直接讀 `MEMORY.md`」。

### 4.3 成本、風險與守衛

- **成本**：中低（純 JS 解析 Markdown 標題與條目約 80 行代碼，無外部套件；`git status` 為可選加分項，設短超時並可關閉）。
- **靜默失效風險**：
  - 現行最嚴重的靜默失效就是**超過 4,000 字元無預警截斷**。
  - 若 `MEMORY.md` 格式不規則導致條目切分錯誤 → 必須保留回退：解析結果為空時直接回退現行按行截斷。
- **healthcheck 守衛**：`project.mjs status` 輸出 `truncated: chars > MAX_CHARS` 與 `usageRatio`；`healthcheck.mjs`（或 `doc-budget`）在 `MEMORY.md` 達 80%（3,200 字元）報 WARN、超 100% 報提示；單測驗證排序穩定性、路徑親和命中與不規則 Markdown 回退。
- **建議優先級**：**P0（超限告警＋索引提示納入 MVP）**；**P1（路徑親和排序＋`topics/`＋`search` CLI）**。

---

## 五、遺忘與衝突（Supersede / 過時檢測 / 矛盾處理 / 元數據）

### 5.1 條目元數據設計（人可讀、Git 友善、零資料庫）

- **收件箱 `inbox/<id>.json`（已是結構化 JSON）**：在 `store.mjs` `normalizeFact` 向下相容新增可選欄位：
  - `confidence`: `"high" | "medium" | "low"`（預設 `"high"`；推斷或未實測項標 `"medium"`/`"low"`）
  - `supersedes`: `string`（可選，指出被取代的舊事實關鍵字或舊結論摘要）
  - `scope`: `string[]`（可選，影響的模組／路徑前綴，沿用現有 `files` 欄位亦可合併）
- **蒸餾後 `MEMORY.md`（維持純 Markdown 可掃讀性）**：
  - 統一條目尾端或括號約定：`（YYYY-MM-DD，实测/实证）`（本倉 `.agents/memory/MEMORY.md` 其實已自發採用此格式！），必要時加可選輕量註記 `[conf:med]`、`[files: path/to/dir]`，**不引入冗長 YAML frontmatter per-entry**（會浪費 4,000 字元注入預算）。

### 5.2 衝突與取代（Supersede）機制

- **寫入期**：`/memory-add` 允許帶 `--supersedes "<舊說法關鍵詞>"`（例如 2026-12-30 更新 `~/.zcode/skills/` 狀態時直接標記取代 2026-12-01 舊條目）。
- **蒸餾期**：`/memory-loop` 讀到 `supersedes` 欄位時，強制定位並**替換或刪除** `MEMORY.md` 內對應舊條目（不並存兩條矛盾事實），在蒸餾報告中單獨列出「已取代 N 條」；若兩條無 `supersedes` 的候選互相矛盾，維持現行規則「以日期更新、證據更硬者為準，無法判定則標出問使用者」。
- **審計留痕**：`MEMORY.md` 本身受 git 版本控制，被取代／刪除的歷史自然留在 `git log -p .agents/memory/MEMORY.md`，無需再維護第二份冷歸檔檔（除非超過 200 行且使用者希望保留冷查）。

### 5.3 確定性過時檢測（`node project.mjs audit`）

不依賴 LLM 即可執行的 3 項過時檢查：
1. **斷徑檢測**：掃描 `MEMORY.md` 與 `inbox/*.json` 中反引號包裹的倉內相對路徑（如 `plugins/xxx/...`、`scripts/xxx.mjs`）或 `files[]`，若 `existsSync` 為 `false` → 標記為「疑似過時（引用路徑已不存在）」。
2. **長壽未複核檢測**：提取條目日期 `YYYY-MM-DD`，超過 180 天且位於「本機環境」區塊者標記「待複核」。
3. **體量與重複檢測**：回報 `MEMORY.md` 字元數佔 `MAX_CHARS` 百分比，以及 `inbox/` 內與 `MEMORY.md` 字面高度重疊的候選。

### 5.4 成本、風險與守衛

- **成本**：低（`store.mjs` 加 2 個可選欄位約 20 行；`project.mjs audit` 約 60 行純 JS）。
- **靜默失效風險**：
  - 斷徑檢測誤把範例路徑（如 `<repo>/.zcode/skills/`、`foo/bar.ts`）當真實路徑報誤報 → 須過濾含 `<...>`、`*`、或非既有頂層目錄開頭的字串。
  - 若 `supersedes` 沒被 `/memory-loop` 強制檢查，矛盾事實仍會同時留在 `MEMORY.md` 誤導模型。
- **healthcheck 守衛**：`healthcheck.mjs` 新增（或併入 C/D 面）呼叫 `project.mjs audit`（僅 WARN 不阻擋提交），定期暴露斷徑與超限；單測覆蓋 `supersedes` 欄位校驗、斷徑過濾規則。
- **建議優先級**：**P0（`supersedes` 可選欄位＋`project.mjs audit` 斷徑與超限檢查納入 MVP）**；`confidence` 為 **P1**。

---

## 六、主流 Agent 記憶系統能力對照矩陣

資料來源：公開官方與技術文件（Claude Code `CLAUDE.md` / Auto Memory / `.claude/rules/` / Dreaming；Cursor `.cursor/rules/*.mdc` / Memories；ZCode 內建記憶見 `docs/analysis/zcode-capability-gaps.md:148-156`）。

| 能力維度 | Claude Code | Cursor | ZCode 原生記憶 | `memory-loop` 現況 (1.1.3) | `memory-loop` 提案 (v2) |
|---|---|---|---|---|---|
| 規則 vs 記憶分層 | `CLAUDE.md` + Auto Memory `MEMORY.md` | `.cursor/rules/*.mdc` + Cursor Memories | `AGENTS.md` + 內建 memory | `AGENTS.md`（規則）+ `MEMORY.md`（事實） | 同左，強化與 `doc-protocol` 分工 |
| 隨 Git 跨機／跨 IDE 可攜 | `CLAUDE.md` 可；Auto Memory **僅本機**（`~/.claude/projects/`） | Rules 可；Memories **僅本機/帳號** | **僅本機**（`~/.zcode/cli/memories/`，預設關） | **✅ 核心優勢**：`.agents/memory/MEMORY.md` 隨 git 跨 IDE | **✅ 維持並強化** |
| 寫入方式 | 自動寫入（依修正動態更新） | 背景自動抽取＋人工批准，或口頭命令 | 內建 extraction subagent | 手動 `/memory-add`（單檔防衝突） | 手動為主＋可選低干擾 `Stop` nudge（P2） |
| 蒸餾／整理 | 背景「Dreaming」自動清理矛盾與過時 | 人工於設定管理 | 無公開管理器 | 人工 `/memory-loop`（模型語意判斷） | 門檻觸發預警＋`--dry-run` diff 確認（P0） |
| 路徑／條件載入 | `.claude/rules/` 路徑範圍；`MEMORY.md` 200 行/25KB 索引 | `.mdc` `alwaysApply` / `globs` / `description` / `@` | 固定注入 | 固定前綴截斷（4,000 字元） | 必留核心＋路徑親和排序＋`topics/` 按需檢索（P1） |
| 過時／衝突處理 | Dreaming 定期重整 | 人工刪除 | 無 | 蒸餾時人工／模型口頭判斷 | `supersedes` 欄位＋確定性 `audit` 斷徑／超限檢查（P0） |
| 可觀測性／自檢 | `/memory`、`/context` | UI 面板 | 無 | `status` + 遙測 `fail_open` | `status` 增截斷率／積壓天數＋`audit` 進 `healthcheck`（P0） |

### 6.1 `memory-loop` 真正該補的缺口 vs 刻意不做項

- **值得補的缺口**：
  1. 蒸餾門檻預警與 `--dry-run` diff 確認流程（解決積壓與誤改風險）。
  2. `MEMORY.md` 截斷可視化與超限保護（解決靜默失憶）。
  3. `supersedes` 欄位與確定性 `audit`（斷徑＋超限＋積壓檢測）。
  4. `MEMORY.md` 超過預算時的相關性排序與 `topics/` 按需檢索。
- **刻意不做項（設計紅線）**：
  1. **不做無審核全自動抓取回覆**：已於 3 倉 511 候選證偽（九成垃圾），違反高信噪比原則。
  2. **不做背景常駐 LLM「Dreaming」精靈**：ZCode / MiniMax 均無背景免費 LLM Hook 能力，且未經確認改寫入 git 的 `MEMORY.md` 會污染版本庫。
  3. **不做向量資料庫／Embedding 索引**：引入外部依賴與二進位狀態，破壞純文字、零依賴、可 `git diff` 的可攜真值層定位。
  4. **不吞併 `AGENTS.md` / `HANDOFF.md` / `skills/`**：嚴守 `doc-protocol` 單一真值載體邊界（規則、進度、做法不進記憶）。
  5. **不用 `UserPromptSubmit` 每輪重複注入全量記憶**：已在設計決策中明確排除（浪費每輪上下文）。

---

## 七、總結優先級與最小可行版（MVP）範圍

| 優先級 | 項目 | 預估改動面（ZCode + MiniMax 雙倉同步） | 驗收與 `healthcheck` 守衛 |
|---|---|---|---|
| **P0（MVP）** | **蒸餾門檻預警＋兩階段確認**（`MEMORY_LOOP_DISTILL_THRESHOLD=5` / 14 天、`SessionStart` 附摘要、`/memory-loop --dry-run` 先 diff 後 `clear-inbox`、原子寫入） | `recall-memory.mjs`、`commands/memory-loop.md`、`store.mjs` | 單測門檻與截斷；`status` 回報 `oldestPendingDays` |
| **P0（MVP）** | **截斷告警＋確定性 `audit`＋`supersedes` 欄位**（`project.mjs audit` 查斷徑／超 80% 體量／積壓、`add --supersedes`） | `store.mjs`、`project.mjs`、`commands/memory-add.md`、`healthcheck.mjs` | 單測斷徑過濾與 `supersedes`；`healthcheck` 顯示 WARN |
| **P1（第二階段）** | **相關性排序＋`topics/` 按需檢索**（`[pin]` + 路徑親和 + 類型權重 + `project.mjs search`） | `recall-memory.mjs`、`project.mjs` | 單測排序穩定性、路徑親和命中、不規則檔回退 |
| **P2（觀測後決定）** | **選配 `Stop` 半自動提醒**（預設關閉 `MEMORY_LOOP_STOP_NUDGE=off`，與 `skill-forge` 訊號互斥避讓） | 新增 `stop-memory-nudge.mjs`、`hooks.json` | 單測互斥夾具；遙測 E 面監控 `block` 率 ≤ 15% |

### MVP 落地建議順序（待擁有者拍板後另開實作任務）

1. 先在 `zcode-plugin` 落地 **P0 兩項**（全部在現有 `SessionStart` 鉤子與 `project.mjs` / `store.mjs` CLI 內完成，**不新增 Hook 事件、不增加每輪延遲**），補齊 `tests/store.test.mjs` / `tests/memory-dir.test.mjs` 並 bump `memory-loop` 版本（四處同步）。
2. 實測一個週期確認 `audit` 零誤報、蒸餾門檻合適後，再同步移植至 `minimax-code-plugin`（改動同樣相容 MiniMax 1–10s timeout 與 64 KiB stdout 契約）並評估是否推進 P1。
