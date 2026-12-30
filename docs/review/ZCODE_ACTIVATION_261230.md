# zcode-plugin「memory-loop 1.2.0 ／ skill-forge 1.2.3 激活驗收」報告（2026-12-31）

- **Project**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`，`main`，HEAD `f55d443`）
- **開場核對**（任務檔第 1 行）：專案名 `zcode-plugin` ✅、工作目錄 `D:\Code\JTStudio\zcode-plugin` ✅、本會話首條訊息可見 SessionStart 注入 ✅ —— `#1 [memory-loop]` 三段（記憶正文／「收件箱有 4 條待蒸餾」／`/memory-add` 提醒）＋ `#2 [entrypoints]`（待辦 6 項、體量行）。無不符，照常開工。
- **驗收對象**：啟用清單 `~/.zcode/cli/plugins/installed_plugins.json` 裡的 memory-loop `1.2.0`（`updatedAt` 2026-12-30T15:16:38.518Z）與 skill-forge `1.2.3`（`…15:16:39.766Z`）。本會話 `sess_01107646-6830-4fc4-bed2-5800618064c1` 於 15:21:06Z（23:21:06 本地）開場，是更新後第一個新會話。
- **對照文件**：任務檔 `tasks/zcode/261230_2321_activation_acceptance.md`；專案技能 `plugin-update-acceptance`；HANDOFF 第 45、50、51 段；審查報告 `ZCODE_REVIEW_261230_memory_p0p1.md`、`ZCODE_REREVIEW_261230_r1r2.md`、`ZCODE_REREVIEW_261230_memory_fix.md`。
- **驗收方式**：跑 `node scripts/healthcheck.mjs` 與 `node scripts/accept-plugin-update.mjs --workspace <本倉>`；自寫唯讀比對工具做「倉內源 ↔ 市場鏡像 ↔ 安裝快取」三方逐位元組比對；經啟用清單取 `installPath`（即 `C:\Users\Ben\.zcode\…` junction 路徑）實跑安裝態 CLI 與鉤子直調；在倉外沙箱對安裝態跑 43 條探針（memory-loop）與 9 條（skill-forge 鉤子）；讀宿主日誌與鉤子遙測；以本會話自身收到的注入做對照。環境：Windows 10.0.26300、Node v24.15.0、Git Bash。
- **操作紅線**：未改代碼、未 commit、未 push。倉內新增僅本報告（未追蹤）；另按專案收尾規則往 gitignored 收件箱寫了 1 條事實候選（`157f6298a13176a5`，見 6.1）。取證輸出、探針腳本與沙箱都在倉外暫存目錄，結束後刪除。
- **結論**：**兩個插件的激活驗收通過**。派工五項裡本會話驗證得到的部分全部屬實；第 3 項（`/memory-loop --dry-run` 真實觸發）斜槓命令無法自觸發，已用等價 CLI 走完只讀步驟，真實觸發待使用者會話實測。另查出 1 個與本次更新無關、卻影響每一個會話的環境問題，建議優先處理：`skills.metadataBudget` 設定遺失，技能清單已退化成「只有名字和路徑」（6.1）。
- **本報告狀態**：未追蹤，待留存 commit

---

## 0. 總覽

### 0.1 派工五項結論

| # | 驗證項 | 判定 | 關鍵證據 |
|---|---|---|---|
| 1 | 體檢 A／B／C 面；兩插件激活／鏡像／安裝快取一致 | ✅ 屬實 | A：`memory-loop  manifest 1.2.0 = marketplace 1.2.0 = 激活 1.2.0`，skill-forge 同為 `1.2.3`；B：兩者「緩存 = 倉庫源（逐位元組一致）」；C：`0 ERROR / 1 WARN`（WARN 是既有的 `marketplace.json` 頂層 `owner`）。三方比對：memory-loop 11/11 檔、skill-forge 10/10 檔，倉內源 ↔ 鏡像 ↔ 快取兩兩逐位元組相同 |
| 2 | 經 `C:\Users\Ben\.zcode` 註冊表／junction 路徑實跑 `project.mjs status`、`skill-budget.mjs --json` 有輸出；沙箱 add 實際寫入 | ✅ 屬實 | `status` exit 0、325 B JSON，與真實路徑（`D:\IDE\zcode-cache\…`）的輸出逐位元組相同；`--json` exit 0、48,596 B 合法 JSON；沙箱 add 落盤 `<指紋>.json`（456 B，中文、引號、反斜線、彎引號無損），同文再寫 `duplicate:true` 不增檔；43 條探針全過 |
| 3 | `/memory-loop --dry-run` 真實觸發 | ⚠️ 未驗（無法自觸發），等價 CLI 已走 | 斜槓命令不在 Skill 工具的可用清單裡，agent 叫不動。等價做法：照命令文檔走完只讀的步驟 1–5（`status`／`audit`／`pending`＋分類表＋變更提案，未寫任何檔），見第 3 節。**真實觸發待使用者會話實測** |
| 4 | 檢視器生成與複製指令抽查 | ✅ 屬實（瀏覽器 UI 未驗） | 沙箱 66,768 B／16 條，本倉 42,317 B／13 條＋收件箱 4 行；零外鏈；頁內腳本 `node --check` 通過；複製指令實跑 4 條全過（Bash heredoc 的歸檔與新增、PowerShell 5.1 here-string 的歸檔與新增），中文載荷無損 |
| 5 | 門檻預警、注入排序證據 | ✅ 屬實 | 預警：4 條 → 普通提示，5 條 → 結構化預警（理由 `5/5`、引導 `--dry-run`、摘要 453 字 ≤ 800）；13 天 → 普通，15 天 → 預警。排序：4,579 字的記憶裁到 3,997 字，鉤子輸出與安裝態模組 `rankAndSelectMemory()` 逐字相同；路徑親和改變入選集合；不規則文字回退按行截斷。注入順序：真實會話 ＝ 安裝態鉤子直調 ＝ 遙測時序 |

### 0.2 已驗／未驗

**已驗**（本會話實跑，或有直接證據）

- 四個插件的版本三方對帳；memory-loop 與 skill-forge 的倉內源、市場鏡像、啟用快取兩兩逐位元組相同；project-guardrails 與 impeccable 的 B 面紅是純 CRLF 差異（6.9）。
- 經啟用清單路徑實跑安裝態：`status`、`audit`、`pending`、`view`、`skill-budget.mjs --json`、`skill-budget.mjs` 純文字，以及記憶鉤子 `recall-memory.mjs`、skill-forge 的 `session-skill-rules.mjs` 與 `stop-skill-nudge.mjs` 直調。
- 沙箱寫入鏈路：add（stdin 與 `--fact` 兩種）、去重、非法類型拒寫、`pending`、`clear-inbox`、`write-memory` 原子寫與備份、缺標記拒寫、`archive`、`search`。
- 門檻預警的兩個觸發條件（條數、最舊天數）與邊界；相關性裁剪、路徑親和、回退截斷；四段注入的先後順序。
- 檢視器生成與四條複製指令的實跑。
- 宿主日誌對帳：本會話外掛解析 `completed`、`diagnosticCount 0`（`hookCount 20`），開場上下文 `written`，`hook.run.failed 0`，41 次已完成的工具呼叫每次都有各鉤子的放行行。
- 更新後的鉤子遙測 77 筆裡沒有 `pass`／`context` 以外的結果；整份遙測檔 `fail_open` 為 0。

**未驗**（如實標注）

- `/memory-loop --dry-run` 的真實斜槓觸發，以及 `/memory-add`、`/skill-forge`、`/skill-audit` 的斜槓觸發。
- skill-forge 的 Stop 鉤子在真實會話裡的表現（回合結束才觸發），與 `compact|clear` 的真實重注入（只有直調）。
- 檢視器在瀏覽器裡的行為：按鈕、剪貼簿、頁內 `buildAddCmd()` 本體（本輪用同一個導出函數 `serializePayloadJson` 與內嵌的 `addHead` 拼出等價指令再執行）。
- PowerShell 7（本機只有 5.1.26100.10248）。
- 其它倉的開場體量塊；`--ci` 模式；GitHub Actions 的遠端 CI。
- 6.1 的修法本身（恢復預算後清單是否帶回描述）——需使用者操作後開新會話才能看。

---

## 1. 項 1：體檢 A／B／C 面與三方一致性

### 1.1 本次更新實際改了什麼（舊快取 → 新快取）

| 插件 | 檔數 | 新增 | 內容變更 |
|---|---|---|---|
| memory-loop 1.1.3 → 1.2.0 | 9 → 11 | `hooks/lib/memory-ops.mjs`、`hooks/lib/viewer.mjs` | `plugin.json`、`commands/memory-add.md`、`commands/memory-loop.md`、`hooks/lib/project.mjs`、`hooks/lib/store.mjs`、`hooks/recall-memory.mjs`、`README.md` 共 7 檔 |
| skill-forge 1.2.2 → 1.2.3 | 10 → 10 | 無 | `plugin.json`、`scripts/skill-budget.mjs` 共 2 檔 |

與提交說明相符：skill-forge 這一版只有 P1（junction 下 CLI 入口判定取 realpath）與版本號；memory-loop 是整套 P0／P1。

### 1.2 體檢三面

```
[A] ✅ impeccable 4.12.5 = marketplace 4.12.5 = 激活 4.12.5
    ✅ memory-loop  manifest 1.2.0 = marketplace 1.2.0 = 激活 1.2.0
    ✅ project-guardrails  manifest 1.1.15 = marketplace 1.1.15 = 激活 1.1.15
    ✅ skill-forge  manifest 1.2.3 = marketplace 1.2.3 = 激活 1.2.3
[B] ✅ memory-loop  缓存 = 仓库源（逐字节一致）
    ✅ skill-forge  缓存 = 仓库源（逐字节一致）
    ❌ project-guardrails  12 处差异      → 6.9：純 CRLF
    ❌ impeccable  70 处差异              → 6.9：純 CRLF
[C] ✅ 结果: 0 ERROR / 1 WARN           → WARN：marketplace.json 頂層 owner
```

`~/.zcode` 確認是 junction：`lstat` 為符號連結，`realpath` = `D:\IDE\zcode-cache\.zcode`。鏡像目錄 `~/.zcode/cli/plugins/marketplaces/zcode-plugin/` 於 23:16 本地定格，其 `marketplace.json` 與各 `plugin.json` 的版本與倉內一致。

### 1.3 三方逐位元組比對（略過 `.mimosa`／`.git`／`__pycache__`，與體檢 B 面同口徑）

| 插件 | 倉內源 ↔ 快取 | 倉內源 ↔ 鏡像 | 鏡像 ↔ 快取 |
|---|---|---|---|
| memory-loop 1.2.0（11 檔） | 全同 | 全同 | 全同 |
| skill-forge 1.2.3（10 檔） | 全同 | 全同 | 全同 |
| project-guardrails 1.1.15（12 檔） | 僅 CRLF | 全同 | 僅 CRLF |
| impeccable 4.12.5（71 檔） | 70 檔僅 CRLF、1 檔全同 | 全同 | 同左 |

四個插件都沒有「版本號是新的、檔案是半成品」的陳舊快照。

---

## 2. 項 2：經註冊表／junction 路徑實跑安裝態

### 2.1 路徑怎麼取的

照 `commands/memory-loop.md` 的寫法從啟用清單取（不寫死版本號、不猜快取目錄）：

```bash
ML=$(node -e "const p=require(require('os').homedir()+'/.zcode/cli/plugins/installed_plugins.json').plugins.find(x=>x.name==='memory-loop');if(!p)process.exit(1);process.stdout.write(p.installPath)")/hooks/lib/project.mjs
```

得到 `C:\Users\Ben\.zcode\cli\plugins\cache\zcode-plugin\memory-loop\1.2.0/hooks/lib/project.mjs`；skill-forge 同法得 `…\skill-forge\1.2.3`。這正是收件箱候選 `01708c9c` 記的失效路徑（P1 修前經此路徑呼叫會靜默空跑）。

### 2.2 有輸出

| 呼叫 | 結果 |
|---|---|
| `node "$ML" status` | exit 0，325 B：`root=D:\Code\JTStudio\zcode-plugin`、`memoryDir=…\.agents\memory`、`pending=4`、`memoryChars=3487`、`maxChars=4000`、`truncated=false`、`usageRatio=0.872`、`oldestPendingDays=0`、`pendingOverThreshold=false`、`topicsCount=0`、`archiveCount=0`。改用真實路徑 `D:\IDE\zcode-cache\…` 再跑一次，輸出逐位元組相同 |
| `node "$SF" --json` | exit 0，48,596 B 合法 JSON：`budget=20000`、`total=20752`、可確定 32 條 10,144 字（使用者級 15／專案級 7／市場插件 10）、應用自帶 26 條 10,582 字（上限估計）、`entries` 58、`scriptSkillRoots=21`、`hostSkillRoots=19`、`notes=[]`、`costs=[]` |
| `node "$SF"`（純文字） | `20,752 / 20,000 字符（104%）`＋自檢行「宿主最近一次啟動記錄 19 個帶 skill 的插件根，腳本計了 21 個」 |

`total` 超過 `budget` 這件事不是兩個插件的問題，是 6.1。

### 2.3 沙箱 add 實際寫入（倉外，`<暫存>/sb-*/`，放 `.agents/` 標記讓它成為最近的專案根）

43 條探針 43 過。與 add 直接相關的：

| 探針 | 結果 |
|---|---|
| 根目錄解析 | `root` 是沙箱本身（最近的 `.agents` 勝出，沒有落到上層的 home）；`--cwd <home>` 時 CLI 回 `{error}`、exit 1，鉤子空輸出、exit 0 |
| `add`（stdin 餵多行中文，含 `'`、`"`、`\`、`$HOME`、反引號、彎引號 `don’t`；另帶 `--evidence`、兩個 `--file`、`--confidence`、`--supersedes`） | `{"added":true,"id":"335e5000b214eb3f","duplicate":false,"pending":1}`；`inbox/335e5000b214eb3f.json` 落盤 456 B，各欄位原樣、逐行去首尾空白後多行保留 |
| `add --fact "…"` | `pending` 2 |
| 同文再寫 | `{"added":false,"id":"335e5000b214eb3f","duplicate":true,"pending":2}`，檔數不變 |
| 非法類型 | `{"error":"未知类型「nosuchtype」—— 只认 convention / pitfall / fact / preference / pointer"}`，exit 1，未寫檔 |
| `clear-inbox` | 回 `{cleared:1, pending:0}`，`inbox/` 目錄一併刪除；之後鉤子只剩 `/memory-add` 提醒一段 |

### 2.4 真實專案上的一次 add（收尾時）

經同一條註冊表路徑往本倉收件箱寫 6.1 那條候選：`{"added":true,"id":"157f6298a13176a5","duplicate":false,"pending":5}`，`inbox/157f6298a13176a5.json` 1,034 B 落盤。這是 P1 修前「經 /memory-add 寫的候選不會落盤」那個症狀的反例，在真實環境成立。

---

## 3. 項 3：`/memory-loop --dry-run`

**無法自觸發。** Skill 工具的可用清單裡沒有 `memory-loop`（它是插件命令，不是技能），agent 沒有叫它的入口。按任務檔的預案改走等價 CLI：命令文檔的步驟 1–5 本來就是只讀的（`status` → 讀 `MEMORY.md` 與全部候選 → 逐條判斷 → 輸出分類表與變更 diff 後停住），`--dry-run` 只是「停在這一步」的意思。以下即停在此步，**未寫任何檔、未清收件箱**。

### 3.1 現狀

`status`：`pending=4`（執行當下；收尾新增後為 5）、`memoryChars=3487/4000`（87.2%）、`oldestPendingDays=0`。
`audit`：`ok=false`，兩條 WARN ——「MEMORY.md 接近注入上限（3487/4000 字符，87% ≥ 80%）」、「发现 1 处引用路径已不存在」（`.mimosa/security-policy.json`，見 6.3）。

收尾往收件箱寫入第 5 條候選（2.4）之後再跑一次：`audit` 與體檢 M 面多了一條「收件箱待蒸馏积压：5 条（最旧 0 天）」—— 門檻已到，下一次開場的注入會升級成結構化預警（5.1）。體檢其餘各面與寫入前逐行相同。

### 3.2 逐條判斷（分類表）

| # | 候選 | 類型 | 判斷 | 依據 |
|---|---|---|---|---|
| 1 | `94a19732` Git Bash 反斜槓折疊與路徑轉換的機制 | pitfall | **取代並併入**現有條目「Bash 工具會吃掉一層反斜槓，`/tmp` 路徑 node 不認」 | 同一主題；候選補上機制（argv 連寫 `\\`→`\`、單個不受影響）與另一個方向（`/` 開頭的參數被轉成 Windows 路徑、`MSYS_NO_PATHCONV=1`），並聲明 R4 的歸因以本條為準 |
| 2 | `8e7ff42d` PowerShell 5.1 的彎引號與原生命令傳參 | pitfall | **併入**（新條目，壓縮） | `MEMORY.md` 沒有 PowerShell 條目；「載荷走 stdin 或檔案」的繞法會復用 |
| 3 | `b83873df` 本機工具位置與版本 | fact | **併入**（壓縮） | Git 在 `D:\Env\Git`、`C:\Program Files\Git` 不存在、只有 PowerShell 5.1、Node v24.15.0 的 `node --test` 是 spec reporter；換機器會變，須帶日期 |
| 4 | `01708c9c` junction 下 `isDirectEntry` 判假而空跑 | pitfall | **併入**，但改寫成「歷史＋現狀」 | 本次驗收已證實安裝態 1.2.0／1.2.3 經註冊表路徑有輸出（第 2 節）。條目若照原文寫，下一個會話會以為 add 仍不落盤 |
| 5 | `157f6298`（本輪收尾新增）技能清單預算設定遺失 | fact | **併入** | 6.1；`MEMORY.md` 與 HANDOFF 第 45 段「預算 30000」的說法已與現實相反 |

丟棄 0、歸檔 0。

### 3.3 體量影響（dry-run 最該看的數字）

現狀 3,487/4,000。五條壓縮後淨增粗估 500–600 字，落在 4,000–4,100 —— **會超出注入上限**，照現狀裝不下。要落地得同時騰空間，三個可選方向：

- 「Mimosa 提交門禁」條目引用的策略檔已不存在（6.3），該條本來就要重核，可縮成指向技能 `mimosa-gate-diagnostics` 的一行。
- 「GitHub 直連不通」條目已指向技能 `upstream-skill-port`，可再縮。
- 或把「本機工具怪癖」整簇（Bash／PowerShell／工具位置）下沉到 `topics/host-quirks.md`，`MEMORY.md` 留一行索引 —— 代價是這些恰是每個會話都會用到的東西，要搜尋才看得到。

### 3.4 待使用者實測

在會話裡真實觸發 `/memory-loop --dry-run`，看模型是否如文檔所述停在分類表與 diff、不動檔案；可與 3.2 對照。下一次開場應該會看到收件箱 5 條的結構化預警（已到門檻），順便是 5.1 的真實會話版。

---

## 4. 項 4：檢視器生成與複製指令抽查

### 4.1 生成

| 對象 | 輸出（都指定 `--out` 到倉外，沒寫進倉） | 大小 | 條目 |
|---|---|---|---|
| 沙箱 | `viewer-sandbox.html` | 66,768 B | 記憶 16 條，`audit.truncated=true` |
| 本倉 | `viewer-real.html` | 42,317 B | 記憶 13 條、收件箱 4 行；`chars=3487 (87%)`、斷徑 1（`.mimosa/security-policy.json`） |

- 零 CDN：沒有指向 `http(s)` 的 `script`／`link`／`iframe`／`img`，沒有 `@import url(` 或 `url(http`。
- 內嵌資料 `<script id="memory-data" type="application/json">` 可解析；`addHead` 有 Bash 與 PowerShell 兩種；記憶層每一條都預先算好 `archiveCmd`（兩種 shell）。
- 頁內腳本抽出後 `node --check` 通過。
- 複製指令的形態：`node '<絕對路徑>' <子命令> --cwd '<專案根>' --stdin-json <<'MEMLOOP_EOF'`（PowerShell 為 `@'…'@ | node …`）。載荷是純 ASCII 的單行 JSON（非 ASCII 與單引號都轉成 `\uXXXX`），不經 argv；指令裡沒有 `$ML`、`$(`。

### 4.2 複製指令實跑（沙箱）

| 指令 | 來源 | 結果 |
|---|---|---|
| Bash 歸檔（heredoc） | 內嵌 `archiveCmd.bash` 原樣交 `bash -c` | `{"archived":true,"from":"MEMORY.md","removedLines":1}`；條目自 `MEMORY.md` 移出、`archive/2026-12.md` 寫入、無 `.tmp` 殘留 |
| Bash 新增（heredoc） | `addHead.bash` ＋ 頁面同一套 JSON 序列化 | `{"added":true,…}`；落盤記錄裡中文、`'`、`$HOME`、反引號、`don’t` 全部原樣 |
| PowerShell 5.1 新增（here-string） | 同上的 pwsh 形態，寫成 `.ps1` 以 `-File` 執行 | `{"added":true,"id":"37a99c2be96de899",…}`；載荷原樣 |
| PowerShell 5.1 歸檔（here-string） | 內嵌 `archiveCmd.pwsh` | `{"archived":true,…}` |

> 探針本身踩了一次夾具坑，記下來免得下次重犯：`id` 是「類型＋正文」的指紋，pwsh 那條若沿用 Bash 那條的正文，得到的是正確的 `duplicate:true`（`id` 相同恰好證明 here-string 把中文載荷送對了），而不是 `added`。

### 4.3 一個觀察：內嵌的 `cliPath` 是真實路徑

檢視器內嵌的是 `D:\IDE\zcode-cache\.zcode\cli\plugins\cache\zcode-plugin\memory-loop\1.2.0\hooks\lib\project.mjs`，不是 junction 形態的 `C:\Users\Ben\.zcode\…` —— 即使是用 junction 路徑呼叫產生的。原因在 Node 載入 ESM 時把符號連結解析成真實路徑（`DEFAULT_CLI_PATH` 取自 `import.meta.url`）。目前兩種路徑都通，指令也帶著 `1.2.0` 釘死版本。詳見 6.5。

---

## 5. 項 5：門檻預警與注入排序

### 5.1 門檻預警（安裝態鉤子直調，沙箱）

| 收件箱狀態 | 注入的收件箱段 |
|---|---|
| 2 條、4 條 | 普通提示：「收件箱有 N 條待蒸餾的事實候選（…\inbox）。需要時運行 /memory-loop 蒸餾進 MEMORY.md —— 不運行也沒關係，不影響當前任務。」 |
| 5 條 | **結構化預警**：「收件箱有 5 條待蒸餾預警（已達 5/5 條門檻，…）。建議運行 /memory-loop --dry-run 先生成 MEMORY.md 變更 diff，待確認後再原子寫入並清空收件箱：」＋ 5 行 `- [類型] 正文前 110 字 [supersedes: …] (日期)`；摘要 453 字 ≤ 800；`status.pendingOverThreshold=true` |
| 最舊 13 天 | 普通提示 |
| 最舊 15 天 | **預警**：「最舊候選已積壓 15 天（門檻 14 天）」；`audit` 另報「收件箱待蒸餾積壓：1 條（最舊 15 天）」 |
| 0 條 | 沒有收件箱段 |

真實專案的對照：本會話開場是 4 條 → 普通提示，與上表第一行一致。

### 5.2 注入排序（相關性裁剪）

夾具：4,579 字的 `MEMORY.md`，`[pin]` 一條、坑兩條、中性填充 11 條、末尾一條提到 `probe-file.txt` 的中性條目 P（與填充等長）。

| 情境 | 入選 | 被裁 | 鉤子輸出 vs `rankAndSelectMemory()` |
|---|---|---|---|
| `git status` 裡沒有 P 提到的檔 | `[pin]`、坑一、坑二、F01–F09 | 3 條（含 P） | 逐字相同，3,924 字 |
| `git status` 裡有 `?? probe-file.txt` | `[pin]`、坑一、坑二、F01–F08、**P** | 3 條填充 | 逐字相同，3,997 字 ≤ 4,000 |

- 路徑親和確實改變了入選集合：P 從被裁變成入選，頂掉一條填充。鉤子內部那次 `git status --porcelain` 約 12–13 ms，遠在 150 ms 預算內。
- 輸出保持原分節與原文順序（`## 核心` 在 `## 杂项` 前，條目按文檔序），尾部附「…（已按相關性裁剪，另有 3 條未注入（主題：雜項）；可用 /memory-loop search 檢索或查看 <路徑>）」。
- 回退：5,051 字、無列表也無二級標題的文字 → 按行截斷（切在 4,000 前最後一個換行）＋「…（已截斷，完整內容見 <路徑>）」，輸出 4,084 字；鉤子與函數逐字相同。
- `status.truncated=true`、`audit` 報「已超出注入上限（4578/4000 字符，115%），將觸發相關性裁剪」。

> 夾具坑兩則（第一版探針因此給了假陰性）：(1) 排序是按分數貪心裝入，**最後一條若比別條短，會塞進剩餘預算**，不看分數也入選 —— 要驗親和，探針條目必須與其它條目等長；(2) 拆注入塊不能按空行切（記憶正文自己有空行），要按後續各段的固定開頭切。

### 5.3 注入順序（真實會話）

三路證據指向同一個順序：

1. **本會話收到的**：`#1 [memory-loop]`（記憶正文 → 收件箱提示 → `/memory-add` 提醒），`#2 [entrypoints]`（待辦帳本 6 項 → 體量行）。
2. **安裝態鉤子直調**（`recall-memory.mjs`，餵 `{"hook_event_name":"SessionStart","cwd":"D:\\Code\\JTStudio\\zcode-plugin"}`）：3 段，記憶正文 3,487 字（未超限、未裁剪，路徑報的是 `D:\Code\JTStudio\zcode-plugin\.agents\memory\MEMORY.md` 真實路徑）→ 4 條普通提示 → 提醒。`accept-plugin-update.mjs --workspace` 直調 `session-entrypoints.mjs` 打出的 9 行與本會話 `#2` 逐行相同。
3. **鉤子遙測**（`~/.zcode/hooks/plugin-telemetry.jsonl`）：15:21:06.022Z memory-loop `SessionStart context` → .107Z project-guardrails `pass`（規則鉤子，無輸出）→ .200Z project-guardrails `SessionStart context`。沒有 skill-forge 的 `SessionStart` 記錄 —— 它的 matcher 是 `compact|clear`，開場不觸發，符合設計。

四段齊全時的順序（沙箱，有 `topics/` 與 1 條候選）：記憶 → 專題提示 → 收件箱提示 → 提醒。鉤子直調耗時 11–65 ms（`hooks.json` 的 `timeoutMs` 是 5000）。

---

## 6. 驗收範圍外的發現

都與本次更新無關（第 1 節已證明兩個插件的安裝態與倉內源逐位元組相同），但驗收時撞見，按影響排序。

### 6.1（高）`skills.metadataBudget` 設定遺失，技能清單已退化

- **本會話的技能清單每行形如** `- agent-reach (file: C:\Users\Ben\.zcode\skills\agent-reach\SKILL.md)`，**沒有描述** —— 與 HANDOFF 第 45 段探針一「每行只剩名字和路徑」的退化形態一致。清單總長超過預算時宿主整份降級，所有技能同時失去觸發依據。
- **設定檔**：`~/.zcode/cli/config.json`（928 B，mtime 2026-12-30T08:04:11Z）頂層只有 `plugins`、`mcp`，沒有 `skills` 段。第 45 段記 12-01 已把 `skills.metadataBudget` 調到 30000；當時的備份 `config.json.bak-20261201-metadataBudget` 在 `~/.zcode/cli/`、`D:\IDE\zcode-cache\.zcode\` 下都找不到；`config.json.bak_261230`（695 B，mtime 12-21）裡也沒有 `skills`。**何時遺失未查明。**
- **用量**：安裝態 `skill-budget.mjs` 報預算 20000（回落缺省）、估總量 20,752（104%）。junction 遷移後 `~/.zcode/skills/` 的 7 條重新計入（第 51 段），約 1,887 字。
- **影響**：每個會話的技能自動觸發都失效，包括專案技能與 `jtstudio-code-review`；只能按路徑 `Read` 對應的 `SKILL.md`。賬本「驗證子 agent 路由在新會話生效」若在這段期間觀察「技能自動觸發」，結果會失真。
- **修法（需使用者操作，本輪未動）**：在 `~/.zcode/cli/config.json` 加回 `"skills": {"metadataBudget": 30000}`（必須是裸正數；寫成字串會讓整份使用者級設定置空 —— 第 45 段），開新會話確認清單帶回描述；或者停用／移走部分技能，把總量壓回 20,000 以下。

### 6.2（中）Node 24 下驗收腳本 C 面與體檢 G 面的計數解析失效

- Node v24.15.0 的 `node --test` 預設輸出是 spec reporter（`✔／✖／ℹ pass N`）。`scripts/healthcheck.mjs` 的 G 面與 `scripts/accept-plugin-update.mjs` 的 C 面都用 `/^# pass (\d+)/` 取數，拿到 `?`。
- 實測：驗收腳本 C 面報「❌ exit 0，通過 ? / 失敗 ?」，而同一組五個測試檔帶著 `ACCEPT_INSTALLED=1` 直接跑是 `ℹ tests 47 / pass 47 / fail 0` —— **假紅**。加 `--test-reporter=tap` 後出現 `# pass 9 / # fail 0`。
- 後果：Node 24 上 `accept-plugin-update.mjs` 永遠 FAIL；按程式邏輯，體檢 G 面即使套件全綠也會紅（`status === 0 && fail === "0"` 不成立），目前只是被 `subagents.test.mjs:43` 的真紅蓋住。
- 收件箱候選 `b83873df` 記了同一根因，但只提體檢 G 面；驗收腳本 C 面是本輪補上的。
- 修法建議（未執行）：子進程加 `--test-reporter=tap`，或同時相容 `ℹ pass`。

### 6.3（中）`.mimosa/security-policy.json` 不存在，記憶條目與技能敘述過時

- 安裝態 `audit` 報 `brokenPaths: [{file: "MEMORY.md", ref: ".mimosa/security-policy.json"}]`。倉內 `.mimosa/` 只有 `finding-ledger/`、`history/`、`hook-state/`、`hook-status/`、`reports/`（後兩者 23:59 仍在寫），沒有策略檔；`.gitignore:36` 忽略整個 `.mimosa/`。何時消失未查明。
- `MEMORY.md` 的「Mimosa 提交門禁」條目與技能 `mimosa-gate-diagnostics`（「本倉已調好」）都以這個檔存在為前提。體檢 M 面那條「1 處引用路徑已不存在」就是它。下次提交前值得看一眼門禁提示是不是回到了調適前的形態。

### 6.4（觀察）使用者級鉤子不見了，本會話沒有 `[session-context]` 段

- 專案記憶寫「使用者級鉤子在 `~/.zcode/hooks/`……開場注入裡『[session-context] 倉庫狀態』那段就是它寫的」。現在該目錄只有 `plugin-telemetry.jsonl` 一個檔；`~/.zcode/` 與 `~/.zcode/cli/` 下沒有別的設定檔，`config.json` 也沒有 `hooks` 段；本會話的開場注入裡沒有這一段。
- 未查明是有意移除還是無意遺失（保留的舊快取 `.zcode_old_261230` 裡也沒有 `hooks/`）。若是後者，那條記憶需要改寫。

### 6.5（低）檢視器複製指令釘著真實路徑與版本號

見 4.3。日後撤掉 junction 或快取目錄搬家，貼出去的指令會失效；插件升版後因舊版本目錄仍留在快取裡（6.7）暫時還能跑。屬設計取捨（絕對路徑是 R1 的修法），記錄備查。

### 6.6（低）CLI 沒有 `--dry-run` 旗標

`--dry-run` 只是斜槓命令給模型的流程開關；`project.mjs` 對未知旗標靜默忽略。沙箱實測 `clear-inbox --dry-run` 真的清空、`write-memory --dry-run` 真的寫入。命令文檔沒有叫模型把 `--dry-run` 傳給 CLI，正常流程踩不到；手敲會。可考慮讓 CLI 遇到它直接報錯。

### 6.7（資訊）舊版本快取目錄仍在

`…/cache/zcode-plugin/memory-loop/1.1.3`（9 檔）、`…/skill-forge/1.2.2`（10 檔），mtime 2026-12-22。啟用清單不指向它們，沒有影響。

### 6.8（低）`memoryChars`／`usageRatio` 把 CR 也計入

本倉 `MEMORY.md` 是 CRLF（56 對），計 3,487（87.2%）；按 LF 計是 3,432（85.8%）。兩者都過 80% 門檻，目前不改變結論；貼近上限時會早報。

### 6.9 體檢整體仍是 FAIL（13 硬失敗），全在受驗插件之外，且都是既有項

| 面 | 紅項 | 歸因 |
|---|---|---|
| B | project-guardrails 12 處、impeccable 70 處 | 純 CRLF：正規化後全等，倉內源 ↔ 鏡像逐位元組相同（賬本 A4/S8） |
| F | 10 條 | 8 條純 CRLF（codebase-design、diagnosing-bugs、domain-modeling、grilling、prototype、research、wizard、writing-for-agents）；`jtstudio-code-review` 是 9 份只在安裝態的語言清單（第 50 段有意不入庫）；`tdd` 的 `SKILL.md:38` 安裝態把 `code-review` 改成 `jtstudio-code-review`（第 50 段記為「patch 屬實」）。`code-review`、`pr` 本機未安裝被跳過（賬本 A5） |
| G | `tests/subagents.test.mjs:43`「implementer：倉庫裡的檔案應當是 LF」 | 賬本 A4/S8 的恆紅項；其餘 169/170 過，bash 套件 79/79 |

其餘各面：D ✅（帳本 2,354 B／6 行／6 活躍／0 死行）、H ✅（87 個相對連結全可達）、M ⚠️ 三條（接近上限、收件箱積壓 5 條、1 處斷徑；見 3.1 與 6.3）、E 只報不判。報告落盤後重跑體檢，結果仍是 `FAIL（13 硬失敗）`，紅項與上表逐項相同。

---

## 7. 建議的後續動作（均未執行，待拍板）

1. 恢復 `skills.metadataBudget`（或壓低清單總量），開新會話確認技能清單帶回描述 —— 6.1。
2. 核實 `.mimosa/security-policy.json` 與使用者級鉤子是否有意移除；記憶條目與技能敘述跟著改 —— 6.3、6.4。
3. 兩支腳本的 `# pass` 解析加 `--test-reporter=tap`（或相容 spec），讓驗收腳本在 Node 24 上能 PASS —— 6.2。
4. 在會話裡真實觸發 `/memory-loop --dry-run`，對照 3.2 —— 3.4。
5. 蒸餾時一併處理 3.2 的分類與 3.3 的體量（現狀裝不下五條）。
6. （可選）技能 `plugin-update-acceptance` 補三條：遷移或重裝 `~/.zcode` 後先確認 `skills.metadataBudget` 還在、清單沒退化；Node 24 下 C／G 面的假紅；5.2 的兩個夾具坑。本輪受限於「只驗收不改」，沒有動技能檔。

---

## 8. 可重現指令

```bash
cd /d/Code/JTStudio/zcode-plugin
node scripts/healthcheck.mjs                                   # A/B/C 見第 1 節；輸出含中文，建議重定向到檔案再讀
node scripts/accept-plugin-update.mjs --workspace D:/Code/JTStudio/zcode-plugin

# 經啟用清單取安裝態（junction 路徑）
ML=$(node -e "const p=require(require('os').homedir()+'/.zcode/cli/plugins/installed_plugins.json').plugins.find(x=>x.name==='memory-loop');if(!p)process.exit(1);process.stdout.write(p.installPath)")/hooks/lib/project.mjs
node "$ML" status
node "$ML" audit
node "$ML" pending
node "$ML" view --out <倉外路徑>.html                          # 不給 --out 會寫進 <memoryDir>/.viewer.html

SF=$(node -e "const p=require(require('os').homedir()+'/.zcode/cli/plugins/installed_plugins.json').plugins.find(x=>x.name==='skill-forge');if(!p)process.exit(1);process.stdout.write(p.installPath)")/scripts/skill-budget.mjs
node "$SF"
```

三方比對用的是倉外的一次性腳本（目錄樹逐檔比對，再做 CRLF→LF 正規化分類），口徑同 `scripts/healthcheck.mjs` 的 `diffTrees`。
