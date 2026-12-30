# `memory-loop` HTML 檢視器與大專案分層補調研報告

- **調研日期**：2026-12-30
- **專案與工作目錄**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`）
- **依據文件**：
  - `tasks/antigravity/261230_1938_memory_html_research.md`
  - `tasks/antigravity/261230_1933_memory_loop_research_report.md`（前序主報告）
  - `tasks/antigravity/261230_1935_memory_loop_addendum.md`（大專案分層記憶與預算分配）
  - `tasks/antigravity/261230_1936_memory_loop_addendum2.md`（HTML 檢視器與 CRUD 回寫）
- **操作紅線**：純調研與規格提案，未修改任何代碼、未 commit、未 push。

---

## 一、大專案分層記憶設計（回應 Addendum 1）

4,000 字元上限對大型專案與長期歷史規劃必然不足，但直接拉高 `SessionStart` 注入量會稀釋模型注意力並逼近宿主上限（MiniMax stdout 64 KiB、ZCode 佔每輪上下文）。解法是**純文字分層＋零依賴檢索**，完全隨 git 走，不引入資料庫或付費 MCP：

### 1.1 目錄與分檔格式

```text
<repo>/.agents/memory/
├── MEMORY.md                 # 第一層：常駐索引與高頻核心事實（≤ 4,000 字元，SessionStart 必注）
├── topics/                   # 第二層：專題全文（按需檢索，隨 git，不自動注入）
│   ├── architecture.md       #   例：架構決策與曾否決方案
│   ├── historical-plans.md   #   例：大型階段規劃脈絡與里程碑背景
│   └── <module-or-domain>.md #   單檔建議 ≤ 200 行，保持可掃讀
├── archive/                  # 第三層：已取代／淘汰條目（軟刪歸檔，隨 git，預設不搜、可 --include-archive）
│   └── <YYYY-MM>.md
├── inbox/                    # 待蒸餾候選（單檔 JSON，公開倉 gitignore、私人倉可入 git）
│   └── <fingerprint>.json
└── .viewer.html              # 衍生檢視器（建議 gitignore，隨時由腳本 <50ms 重生）
```

### 1.2 4,000 字元注入預算分配（常駐層）

| 區塊 | 建議配額 | 內容與退化規則 |
|---|---:|---|
| 標頭與真值載體邊界 | ~200 字元 | `<!-- memory-loop -->` + 規則看 `AGENTS.md` / 進度看 `HANDOFF.md` |
| 核心常駐事實（`[pin]` + 高頻坑／約定） | ~2,400 字元 | 優先保留 `[pin]`、當前 `git status` 路徑親和命中、近期 `pitfall`/`convention` |
| `topics/` 專題索引表（每題一行） | ~600 字元 | `- topics/historical-plans.md：2026 Q3–Q4 重構脈絡與否決方案（14 條）` —— 讓模型知道「去哪裡查」 |
| `inbox/` 積壓預警摘要（達門檻才出現） | ≤ 800 字元 | `pending ≥ 5` 或最舊 ≥ 14 天時附精簡清單，不侵蝕核心事實配額 |

### 1.3 零依賴關鍵字／路徑檢索（`node project.mjs search`）

- 指令：`node "$ML" search <query> [--topic <slug>] [--path <rel>] [--include-archive] [--json]`
- 實作：純 Node `fs` 掃描 `MEMORY.md` + `topics/*.md`（可選 `archive/*.md`），支援多關鍵字 AND、不分大小寫、路徑前綴過濾，輸出 `檔案:行號 + 命中段落`。
- 成本與優勢：零外部依賴（不依賴系統 `grep`/`rg`，Windows/macOS/Linux 行為一致），百檔內耗時 < 30 ms；搭配 `MEMORY.md` 內的 `topics/` 索引表，模型按需下一次 CLI 即可精準撈出歷史規劃全文，不再因 4,000 字元截斷而遺棄歷史脈絡。

---

## 二、生成式單檔 HTML 檢視器功能面

### 2.1 生成架構與 Git 策略

- **入口**：`node "$ML" view [--out <path>] [--open]`（無需安裝任何前端建置工具或 npm 套件）。
- **資料內嵌**：腳本呼叫同一套 `project.mjs` 讀取 `MEMORY.md`、`topics/*.md`、`archive/*.md`、`inbox/*.json` 以及 `status` + `audit` 計算結果，序列化為 `<script id="memory-data" type="application/json">` 內嵌進單一自包含 HTML（純原生 CSS + ES6 JS，**零外部 CDN**，離線雙擊即開）。
- **是否入 git**：**強烈建議 `.gitignore`**（預設輸出至 `.agents/memory/.viewer.html`）。理由：HTML 是衍生視圖，入 git 會讓每次記憶微調都產生大量無意義 diff 且易造成雙源漂移；因為生成耗時 < 50 ms，隨時可重產。

### 2.2 功能面清單

| 模組 | 具體功能 | 資料來源 |
|---|---|---|
| **頂部健康儀表板** | `MEMORY.md` 字元數／4,000 進度條（<80% 綠、80–100% 黃、>100% 紅並標示被截斷條目數）；`inbox/` 積壓數與最舊天數；`audit` 斷徑數與過時數 | `project.mjs status` + `audit` |
| **搜尋與多維篩選** | 即時關鍵字全文搜尋（高亮命中）；依分層（常駐 / `topics` / `inbox` / `archive`）、類型（`convention`/`pitfall`/`fact`/`preference`/`pointer`）、健康標籤（正常 / 斷徑 / 超 180 天 / 已取代）篩選 | 內嵌 JSON 索引 |
| **全文閱讀與溯源** | 點擊卡片展開完整 Markdown 條目、日期、證據（`evidence`）、關聯路徑（`files`）、`supersedes` 取代鏈 | `MEMORY.md` + `topics/` + `archive/` |
| **收件箱審查視圖** | 並列顯示 `inbox/*.json` 候選與現有 `MEMORY.md` 潛在重複／衝突條目，協助人眼決策是否蒸餾 | `listInbox()` + 字面重疊比對 |

---

## 三、CRUD 回寫三路對比

| 維度 | 路線 A：單檔 HTML + File System Access API | 路線 B：按需本地 Node 小服務（`project.mjs serve`） | 路線 C：唯讀單檔 HTML + 一鍵複製 CLI / 候選指令 |
|---|---|---|---|
| **運作方式** | 雙擊 `file://` HTML，點擊按鈕叫瀏覽器選目錄授權後直接寫檔 | 執行 `node "$ML" serve` 啟 `http://127.0.0.1:<隨機埠>`，瀏覽器開頁操作 CRUD，用完 `Ctrl+C` 關閉 | 雙擊 `file://` HTML 瀏覽；表單填寫新增／修改／歸檔後，一鍵複製 CLI 指令（或 `/memory-add`）貼回終端／對話執行 |
| **瀏覽器與跨平台** | ❌ **僅 Chromium 桌面端**（Chrome / Edge 86+）；Firefox、Safari、行動瀏覽器全不支援（`undefined`，MDN 已確認） | ✅ **全平台、全瀏覽器**（Win/macOS/Linux + Chrome/Edge/Firefox/Safari） | ✅ **全平台、全瀏覽器**（無 API 相依） |
| **`file://` 限制與授權摩擦** | ❌ `showDirectoryPicker` 要求 Secure Context 與使用者手勢；直接 `file:///` 開啟常因 opaque origin / 本地安全策略受限，且每次重開都得重選目錄授權 | ✅ `http://127.0.0.1` 為標準安全上下文，無 `file://` 限制 | ✅ 純剪貼簿／文字框複製，無 `file://` 寫入限制 |
| **審計與防繞過** | ❌ **高風險**：瀏覽器直接覆寫 `MEMORY.md` 會繞過 `store.mjs` 指紋去重、欄位上限、原子寫入與 `audit` 校驗 | ✅ **高合規**：所有寫入 API 強制走 `store.mjs` / `project.mjs`（新增寫入 `inbox/` 走蒸餾，或修改／歸檔走原子替換＋格式驗證），修改落 git 工作樹可 `git diff` 審計 | ✅ **最高合規**：100% 經由既有 CLI / Agent 蒸餾通道，零繞過 |
| **開發與維運成本** | 中（需寫大量特徵偵測與降級路徑） | 中（約 150 行純 Node `node:http`，零外部套件） | **極低**（約 120 行 HTML 生成腳本） |
| **安全風險與靜默失效** | 瀏覽器更新收緊 `file://` 權限即靜默失效；誤選錯目錄寫壞其他檔案 | 若不設防，同機惡意網頁可 CSRF 打 localhost → **必做防線**：只綁 `127.0.0.1`、檢查 `Host`、啟動生成隨機一次性 token（放在 URL hash / `X-Memory-Token` header）、路徑嚴格鎖定在 `memoryDir` 內 | **零安全面**；風險僅為使用者忘記貼上執行 |

### 選型結論

1. **淘汰路線 A（File System Access API）**：跨瀏覽器斷裂（不支援 Firefox/Safari）、`file://` 實務受限，且繞過 `store.mjs` 校驗與蒸餾流程。
2. **採「C 為 MVP，B 為進階升級」的漸進架構**：
   - 前端共用同一份零依賴 HTML 模板。
   - **模式 C（`project.mjs view`，MVP）**：輸出唯讀單檔 HTML，支援完整搜尋／篩選／全文／儀表板，並提供「新增候選」「標記取代／歸檔」表單 → 一鍵複製對應 CLI 指令。
   - **模式 B（`project.mjs serve`，進階）**：當頁面偵測到由 `http://127.0.0.1` 提供服務且帶有效 token 時，自動把「複製指令」升級為直接呼叫本地 API 寫盤（新增仍落 `inbox/` 不繞過蒸餾；歸檔／編輯走原子寫入與格式檢查）。

---

## 四、「刪除 = Supersede / 歸檔」非真刪設計與 Git 審計

### 4.1 兩類資料的刪除邊界

- **未蒸餾候選（`inbox/*.json`）**：尚未進入真值層，垃圾候選允許直接 `discard`（移除該 `.json` 檔）。
- **已蒸餾記憶（`MEMORY.md` 與 `topics/*.md`）**：**一律不真刪**，執行「淘汰／刪除」即轉為 **Supersede / Archive**，保留「為何曾經這麼做、後來為何改掉」的決策脈絡。

### 4.2 歸檔資料格式與原子回寫流程

1. **使用者在 UI／CLI 觸發淘汰**：必須提供簡短原因（`--reason`，如「2026-12-30 已改用 junction」）及可選取代項（`--replaced-by`）。
2. **目標歸檔檔**：追加至 `<memoryDir>/archive/<YYYY-MM>.md`（採標準格式，便於 `search --include-archive` 檢索）：
   ```markdown
   - [superseded 2026-12-30 | from: MEMORY.md | reason: 已改用 junction 指向 D 盤] **本机技能只装在 `~/.agents/skills/`**（2026-12-01）
   ```
3. **原子寫入順序**：
   - 先將歸檔條目以「寫 `.tmp` → `renameSync`」寫入 `archive/<YYYY-MM>.md`；
   - 再從原活躍檔（`MEMORY.md` 或 `topics/<slug>.md`）移除該行並原子寫回；
   - 若第二步失敗，原檔不動、歸檔僅多一條可冪等去重的紀錄，**絕不發生資料蒸發**。
4. **Git 審計閉環**：
   - 所有修改只落 git 工作樹，**工具永不自動 `git commit`**；
   - 使用者執行 `git diff .agents/memory/` 即可一目了然看到「活躍檔 `-` 一行、歸檔檔 `+` 一行（附日期與理由）」，兼顧日常掃讀精簡與完整歷史追溯。

---

## 五、與 P0/P1 整合點、優先級、MVP 與驗收方式

### 5.1 整合點（單一真源原則）

| 現有／規劃元件 | 與 HTML 檢視器／分層記憶的整合方式 |
|---|---|
| `project.mjs`（路徑唯一真源） | `view`、`serve`、`search`、`audit`、`archive` 全部掛為 `project.mjs` 子命令，共用 `resolveProject(cwd)` 與 `memory.dir` 覆蓋規則，絕不另寫第二套路徑解析 |
| P0 `audit` 與截斷偵測 | HTML 檢視器頂部儀表板直接消費 `audit` 的 JSON 輸出（斷徑、>80% 體量告警、積壓天數），兩處口徑 100% 一致 |
| P0 `supersedes` 與蒸餾 | UI 新增操作一律寫入 `inbox/<id>.json`（帶 `supersedes` 可選欄），不跳過 `/memory-loop` 語意蒸餾；UI 刪除操作統一呼叫 `archive` 軟刪 |
| P1 `topics/` 與 `search` | 檢視器自動掃描 `topics/*.md` 並在前端分頁展示，與 `project.mjs search` 讀同一套分層目錄 |
| `minimax-code-plugin` 移植 | 全部為純 Node CLI 能力（無宿主專用 Hook 變更），可零差異同步移植至 MiniMax 版 |

### 5.2 建議優先級與 MVP 範圍

| 階段 | 優先級 | 範圍 |
|---|---|---|
| **第一階段（前序 P0）** | **P0** | 蒸餾門檻預警＋兩階段 diff 確認＋截斷告警＋`supersedes` 欄位＋確定性 `project.mjs audit` |
| **第二階段（大專案分層 + 檢視器 MVP）** | **P1** | `topics/` 分層與索引慣例＋`project.mjs search`（零依賴檢索）＋`project.mjs archive`（軟刪歸檔）＋**路線 C 單檔唯讀 HTML 檢視器（`project.mjs view`，內嵌搜尋／篩選／全文／儀表板＋一鍵複製 CLI 指令，預設 `.gitignore`）** |
| **第三階段（進階互動 CRUD）** | **P2** | **路線 B 按需本地小服務（`project.mjs serve`，`127.0.0.1` + 一次性隨機 token）**，復用同份 HTML 前端解鎖直接點擊新增（進 `inbox`）／歸檔（進 `archive/`）／編輯（原子回寫） |

### 5.3 驗收方式（針對第二階段 MVP）

1. **單元測試（`tests/`）**：
   - `search` 夾具測試：驗證跨 `MEMORY.md` + `topics/*.md` 關鍵字命中、`--include-archive` 隔離、無外部命令依賴。
   - `archive` 夾具測試：驗證軟刪原子順序（先寫歸檔再移出活躍檔）、格式含日期／來源／理由、原活躍檔不再含該行。
   - `view` 夾具測試：驗證生成的單檔 HTML 為有效 UTF-8、內嵌 JSON 可解析、無任何 `http://`/`https://` 外部 CDN 引用、且正確轉義 `</script>` 防 XSS 注入。
2. **靜態與鏈接守衛**：
   - `.viewer.html` 經 `git check-ignore -v` 確認已忽略；既有 `healthcheck.mjs` 與 `tests/memory-dir.test.mjs` 全綠。
3. **人工端到端驗收**：
   - 在本倉執行 `node plugins/memory-loop/hooks/lib/project.mjs view`，於離線瀏覽器雙擊開啟，確認儀表板數字與 `project.mjs status` 一致、搜尋／篩選／全文展開正常、一鍵複製的 CLI 指令可直接於終端執行並通過。
