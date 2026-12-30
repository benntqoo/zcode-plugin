# zcode-plugin「skills.metadataBudget 與 Node 24 計數假紅修復」複審（2026-12-31）

- **Project**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`，`main`，HEAD `746285a`）
- **審查對象**：`746285a` fix(scripts): support Node 24 test reporter counts in healthcheck and acceptance（7 檔，+406／−8；父提交 `f55d443`）
- **對照文件**：前次審查 `docs/review/ZCODE_ACTIVATION_261230.md` §6.1、§6.2；原任務 `tasks/antigravity/261231_0019_fix_budget_false_red.md`；實作者報告 `tasks/antigravity/261231_0019_fix_budget_false_red_report.md`；本次派工 `tasks/zcode/261231_0025_quick_rereview_budget.md`
- **審查方式**：讀完整 diff 與四份對照文件；親量 `~/.zcode/cli/` 下三份配置快照（只取鍵名、型別與 deepStrictEqual，不印值）；以本會話（修復後新開）的技能清單當探針；把 Node v24.15.0 的真實 TAP／spec／spec+ANSI 輸出同時餵新舊兩版解析器；重跑 `accept-plugin-update.mjs`、`healthcheck.mjs`、`healthcheck.mjs --ci` 與全量 `node --test`；用 `--import` 預載把時鐘釘在四個日期，重跑同一份 `tests/entrypoints.test.mjs`；對體檢 B／F 面的紅項做換行符正規化後重比；GitHub API 核遠端頭；密鑰掃描與重複 blob 清點。codegraph：本倉原未索引，依使用者級常設規則補建（`.gitignore:41` 已忽略，`git status` 無痕）。兩軸子 agent（standards-reviewer、spec-reviewer）並行輔審，回報逐條核證後併入下文。
- **操作紅線**：未修改程式碼、未 commit、未 push、未改任何設定或技能；ahead 1。本報告是本次在倉內唯一新增的檔案（未追蹤）；取證輸出放在倉外暫存目錄，審查結束已刪除。
- **結論**：**可併入**。阻擋 0、應修 1（既有缺陷，非本提交引入）、建議 4、觀察 6。派工六項全部屬實，前次 6.1、6.2 兩條已修且無回歸；唯一的應修是 `tests/entrypoints.test.mjs` 的跨年日曆炸彈，每年 12-31 當天發作。
- **本報告狀態**：未追蹤，待留存 commit

---

## 0. 總覽

### 0.1 派工六項結論

| # | 驗證項 | 判定 | 關鍵證據 |
|---|---|---|---|
| 1 | config `metadataBudget=30000` 為裸正數，`plugins`／`mcp` 未動 | ✅ 屬實 | 原始行 `"metadataBudget": 30000`，`typeof number`、有限、正數；`plugins`、`mcp` 與備份 `config.json.bak_261231` deepStrictEqual，「現值去掉 `skills`」≡ 備份（§3.1） |
| 2 | `parseNodeTestCounts` 相容 TAP／spec／ANSI | ✅ 屬實 | 真實 Node 24.15.0 輸出六份全讀對；舊正則在四份 spec 輸出上全讀不到（§3.2） |
| 3 | accept PASS | ✅ 屬實 | 00:36:10–00:36:22 重跑：`== 插件更新验收: PASS ==`、exit 0、C 面 `47 条全过` |
| 4 | G 面計數正確 | ✅ 屬實 | 體檢 G 面 `通过 169 / 失败 2`；另跑全量 TAP：`# tests 171`、`# pass 169`、`# fail 2`，行首彙總各恰一行 |
| 5 | commit 範圍排除沉澱 inbox、未 push | ✅ 屬實 | 7 檔全列、無 `.agents/` 路徑；GitHub API：遠端 `main`＝`f55d443`，即父提交（§3.4） |
| 6 | `not ok 23` 跨日到期測試是否真缺陷 | ✅ 真缺陷，在測試不在鉤子 | 釘時鐘重跑同一測試檔：12-29、12-30、2027-01-01 各 28／28，12-31 為 27／1（§2 R1） |

### 0.2 前次發現逐條對賬

| ID | 前次等級 | 狀態 | 證據 |
|---|---|---|---|
| 6.1 `skills.metadataBudget` 遺失，技能清單退化 | 高 | ✅ 已修；丟失根因仍未查明（見 R4） | 設定已回填。本會話即修復後新開的會話：清單 56 條全部帶描述（使用者級 15／專案級 7／市場插件 1／官方插件 31／應用內置 1）；開場注入與 MCP 工具都在——配置若被宿主以 `config_file_invalid` 拒收，這些會一起消失 |
| 6.2 Node 24 下 C／G 面計數解析失效 | 中 | ✅ 已修且無回歸 | §3.2、§3.3 |

### 0.3 實作者聲明核對表

| 聲明 | 判定 | 方法與結果 |
|---|---|---|
| 先備份為 `config.json.bak_261231`（928 B） | ✅ | `stat`：928 B，mtime 2026-12-30 16:04:11（+08） |
| `skills.metadataBudget` 為裸正數；`plugins`／`mcp` 逐欄位保留 | ✅ | §0.1 第 1 項 |
| 安裝態 `skill-budget.mjs --json` 讀到 `budget 30000`、`total 10144` | ✅ | 00:33 重跑：`budget 30000`，`certain.chars 10144` 與報告一致。報告的 `total` 是「不含應用自帶」口徑並已載明；本會話內跑同一腳本得 `total 20752`（另含 builtin 26 條／10582 字），兩數出自不同環境，不矛盾 |
| 新會話清單帶回描述（報告列為未驗） | ✅ 本輪補驗 | 見 §0.2 的 6.1 |
| accept PASS、C 面 `47 条全过` | ✅ | 重跑，逐字相同 |
| G 面 `通过 169 / 失败 2` 並列出兩條 `not ok` | ✅ | 重跑，逐字相同 |
| D 面 exit 0、H 面 87 個連結可達 | ✅ | 重跑：帳本 2354 B／6 行／6 活躍／0 死行；87 個相對連結全部可達（32 個檔） |
| `acceptance.test.mjs` 12／12 | ✅ | TAP 重跑：`# pass 12`、`# fail 0` |
| 新增留存檔 `git check-ignore -v` 無輸出 | ✅ | 7 檔逐查：exit 1、無輸出 |
| `not ok 23` 是跨日至 12-31 的到期測試；`not ok 161` 是既有 CRLF 項 | ✅ | §2 R1；161＝`tests/subagents.test.mjs:43`「implementer：仓库里的文件应当是 LF」 |
| 未 push | ✅ | §0.1 第 5 項 |
| （報告未寫）體檢整體結果 | ⚠️ 未記載，但不是反駁 | 重跑：`healthcheck` 為 `FAIL（13 硬失败）`、`--ci` 為 `FAIL（1 硬失败）`；紅項全在受驗範圍外，與前次 §6.9 逐項相同（見 O2） |

### 0.4 新發現表

| ID | 等級 | 摘要 |
|---|---|---|
| R1 | 應修（既有） | `tests/entrypoints.test.mjs` 的「MM-DD 未到期」夾具在 12-31 跨年，測試必敗 |
| R2 | 建議 | 兩支腳本的 spawn 參數與失敗行篩選仍逐字重複；`^✖｜^ℹ` 兩支在釘死 TAP 後不可達 |
| R3 | 建議 | 單測只餵手寫 spec 字串，CI 只跑 Node 22：真實 reporter 的格式漂移沒有防線 |
| R4 | 建議 | 預算配置是一次性回填——丟失根因未查、沒有再發偵測，技能仍把「GUI 不會沖掉」寫成事實 |
| R5 | 建議 | 使用者級鐵律 1 未履行：Node 24 reporter 這個坑沒有沉澱成技能 |
| O1–O6 | 觀察 | 見 §5 |

## 1. 阻擋

無。

## 2. 應修

### R1（既有，非本提交引入）`tests/entrypoints.test.mjs` 的跨年日曆炸彈

- **位置**：`tests/entrypoints.test.mjs:329-330`（`future = now + 1 天`）、`:342`（以 `mdOf(future)` 寫成 MM-DD）、`:354`（斷言 `/\[⏳\] MM-DD 写法但还没到期/`）。
- **機制**：鉤子 `overdueDays`（`plugins/project-guardrails/hooks/lib/entrypoints.mjs:470-499`）對 MM-DD 一律補本年度——註解 `:466` 明文，清單末句也聲明「年份为推断」。今天是 12-31，`future` 落到明年 01-01，補回本年度就成了 2026-01-01，判「過期 364 天」。測試作者只替「過去日期跨年」留了 `mdPastIsOverdue`（`:331-332`），沒替「未來日期跨年」留。
- **實證**（同一測試檔、同一鉤子，只用 `--import` 預載 `mock.timers` 釘住 `Date`；2026-12-31 00:38 重跑）：

| 釘住的今天 | `# tests` | `# pass` | `# fail` | 「⏳ 过期天数」用例 |
|---|---|---|---|---|
| 2026-12-29 | 28 | 28 | 0 | ok |
| 2026-12-30 | 28 | 28 | 0 | ok |
| **2026-12-31** | 28 | 27 | 1 | **not ok**：實際輸出 `[⏳过期 364 天] MM-DD 写法但还没到期` |
| 2027-01-01 | 28 | 28 | 0 | ok |

- **判定**：真缺陷，但在測試、不在產品。鉤子的行為符合它的成文規則；測試依賴牆鐘，又只處理了一個方向的跨年。每年 12-31（機器本地時區）當天必敗，隔天自愈。本提交沒碰這兩個檔（測試最後改於 2026-11-30），不是回歸。
- **影響**：G 面與 `--ci` 在這一天恆紅，會蓋住當天的真回歸。遠端 CI 的 runner 是 UTC（`.github/workflows/health.yml`：ubuntu、Node 22），所以 UTC 的 12-31 全天——即 +08 的今天 08:00 到明天 08:00——`node --test` 與 `healthcheck --ci` 兩步都會因這條轉紅。
- **修法方向**：比照 `mdPastIsOverdue`，由規則推出期望——`future` 與 `now` 不同年時，該行應為「⏳过期 N 天」（N＝今天距本年度同一月日），否則才是 `[⏳]`。另一條路是讓 `buildTableBlock` 收 `today` 參數（目前 `:524` 內部直接 `new Date()`），測試裡釘死。「按最近年份推斷」屬產品取捨，不在本條內。

## 3. 逐項檢查

### 3.1 項 1 —— config（2026-12-31 00:33 量測）

| 快照 | 大小 | mtime（+08） | 頂層鍵 |
|---|---|---|---|
| `config.json`（現值） | 975 B | 2026-12-31 00:21:09 | `plugins`、`mcp`、`skills` |
| `config.json.bak_261231`（修前） | 928 B | 2026-12-30 16:04:11 | `plugins`、`mcp` |
| `config.json.bak_261230`（更早） | 695 B | 2026-12-22 06:18:10 | `plugins` |

- `skills` 只有 `metadataBudget` 一鍵；原始行 `"metadataBudget": 30000`，無引號、非字串。
- `plugins`、`mcp`：現值 ↔ 修前備份 deepStrictEqual；「現值去掉 `skills`」≡ 備份。`mcp` 之下只有 `servers.codegraph`。
- 現值 mtime 早於提交時刻 13 秒（00:21:09 對 00:22:14），之後未被改寫。
- 順帶的時間線（供 R4）：`bak_261230` 的內容日期是 2026-12-21T22:18:10Z，與安裝清單裡 project-guardrails（22:18:09Z）、impeccable（22:18:10Z）的更新時刻相差不到 1 秒——修前最後一次寫入就是那次插件更新，`skills` 在那之前或那一刻已經不在。12-26 以前的宿主日誌已輪轉，無法再往前追。

### 3.2 項 2 —— 解析器對真實輸出（00:34–00:35；Node v24.15.0）

| 輸入 | 新（本提交） | 舊（父提交的 `/^# pass (\d+)/`） |
|---|---|---|
| `acceptance.test.mjs`，TAP | `12／0` | `12／0` |
| 同檔，spec 不帶色 | `12／0` | 讀不到 |
| 同檔，spec＋`FORCE_COLOR=1`（64 個 ESC） | `12／0` | 讀不到 |
| 同檔，不指定 reporter、stdout 為管道 | `12／0` | 讀不到 |
| 全量套件，TAP | `169／2` | `169／2` |
| 全量套件，spec＋ANSI（762 個 ESC，含失敗） | `169／2` | 讀不到 |

- 第 4 行坐實假紅的前提：Node 24.15.0 在管道下默認就是 spec（`✔ …`、`ℹ pass 12`），舊正則必得 `? / ?`。
- 真實的帶色 spec 行形如 `ESC[34mℹ pass 12ESC[39m`——色碼在 `ℹ` 之前，剝掉 SGR 後才對得上 `^` 錨點。
- 正則面：CRLF 過（`\s*$` 吃得下 `\r`）；輸出裡行首的 `# pass`／`# fail` 各恰一行，沒有縮進的子彙總，「取第一個命中」在此正確；只剝 SGR，而 spec reporter 目前也只發 SGR。

### 3.3 項 3、4 —— 驗收與體檢重跑（00:36:10–00:37:06）

| 指令 | exit | 關鍵輸出 |
|---|---|---|
| `node scripts/accept-plugin-update.mjs` | 0 | `== 插件更新验收: PASS ==`；C 面 5 個測試檔 `47 条全过（跑在激活的安装缓存上）` |
| `node scripts/healthcheck.mjs` | 1 | G：`exit 1，通过 169 / 失败 2`＋兩條 `not ok`＋`# pass 169`／`# fail 2`；bash 套件 79 條全過；D exit 0；H 87 個連結可達；整體 `FAIL（13 硬失败）` |
| `node scripts/healthcheck.mjs --ci` | 1 | G 同上；整體 `FAIL（1 硬失败）` |

### 3.4 項 5 —— commit 範圍與推送

- 7 檔：`docs/review/ZCODE_ACTIVATION_261230.md`（A）、`scripts/accept-plugin-update.mjs`（M）、`scripts/healthcheck.mjs`（M）、`tasks/antigravity/261231_0019_fix_budget_false_red.md`（A）、其報告（A）、`tasks/zcode/261230_2321_activation_acceptance.md`（A）、`tests/acceptance.test.mjs`（M）。沒有任何 `.agents/` 路徑。
- 遠端：`GET api.github.com/repos/benntqoo/zcode-plugin/commits/main` → `f55d443`（2026-12-30T15:19:36Z）；本地 `git rev-list --left-right --count origin/main...main` → `0 1`。
- 衛生：`git check-ignore -v` 7 檔無輸出；密鑰掃描（8 組模式，只報名不報值）0 命中；追蹤的重複 blob 只有 `plugins/memory-loop/hooks/lib/io.mjs` ≡ `plugins/project-guardrails/hooks/lib/io.mjs`（有意的自包含拷貝，既有）。

### 3.5 項 6 —— `not ok 23`

見 §2 R1。

## 4. 回歸檢查

- **行為變更**：兩處子進程加 `--test-reporter=tap`；計數解析改呼叫共用的純函數（同時認 `#` 與 `ℹ`、剝 SGR）；失敗分支的篩選正則多兩個分支。
- **未動區域**：`plugins/`、`skills/`、vendored 上游、`.agents/`、Python 體量閘全部零觸碰——無需版本號 bump，不觸發「兩側同語義」的約束。
- **依賴方向**：`healthcheck.mjs:36` 新增 `import { parseNodeTestCounts } from "./accept-plugin-update.mjs"`。後者有直調守衛（`:507-513`，按 `process.argv[1]` 判斷才跑 `main()`），且早被 `tests/acceptance.test.mjs` 匯入，匯入無副作用——體檢各面照常跑完可證。
- **測試重跑**：見 §3.3。本機套件在 HEAD 為紅（169／2），兩條都是既有項（R1 與 `subagents.test.mjs:43` 的 CRLF）；與前次 §6.9 的「169/170」相比，多出的 1 條是新增的 `parseNodeTestCounts` 用例，多出的 1 條失敗是今天才發作的 R1。
- **未驗證**：遠端 CI 要 push 後才跑。CI 用 Node 22，本機只有 24.15.0，`--test-reporter=tap` 在 22 上的行為未實跑。

## 5. 建議與觀察

### 建議

- **R2 殘留的重複與不可達分支**。`scripts/healthcheck.mjs:431-440` 與 `scripts/accept-plugin-update.mjs:323-336` 的 spawn 參數、失敗行篩選正則仍逐字重複——本次只把「計數」抽成了共用函數，重複是既有的，兩份副本這回也是同步改的。另外 `^✖|^ℹ (pass|fail)` 兩支在兩處都釘死 TAP 之後匹配不到任何行（帶色的 spec 行以 ESC 開頭，`trim()` 不剝 ESC）。方向：由 `accept-plugin-update.mjs` 再導出一個「跑 node --test 並彙總」的小函數，兩邊共用，順手刪掉不可達的兩支。改動小，下次動這兩支腳本時做即可。
- **R3 對 reporter 格式漂移沒有防線**。單測的四個輸入都是手寫字串；今天核過真實格式與之相符，但 Node 日後只要在 `ℹ pass N` 後面多一個後綴，`\s*$` 就會靜默失效、回到 `? / ?`。而且 CI 只跑 Node 22，Node 24 這條路只有本機在走。方向：單測補一份從真實 reporter 擷取的夾具，或加一條「對臨時檔跑 `node --test` 再解析」的整合用例；CI 的 `node-version` 加上 24。
- **R4 預算配置的持久性**。本次是一次性回填。丟失根因沒查（前次 §6.1 記「何時遺失未查明」，§3.1 的時間線是現有線索的極限），再發時沒有任何東西會報——清單只會無聲地退回只剩名字。而專案技能 `zcode-host-internals` §二仍把「GUI 重寫配置不會沖掉它」寫成事實，HANDOFF 第 45 段明記那條「只讀到代碼，沒有拿壞值實測」。方向：技能該句補上「未實測」並指向本節；體檢加一面（只在非 `--ci` 跑），斷言使用者級配置裡 `skills.metadataBudget` 是正數——每 2 天的定時體檢就能把再發抓出來。
- **R5 鐵律 1 未履行**。「Node 24 在管道下默認 spec、`^# pass` 解析必失效」正是使用者級 AGENTS.md 鐵律 1 點名要沉澱的非顯然坑，實作者繞過了但沒寫技能。依預算紅線，併進既有技能即可：`plugin-update-acceptance`（C／G 面是它的本行）或 `regression-proof`。本輪的釘時鐘重現法（`--import` 預載＋`mock.timers` 的 `Date`）也適合併進 `regression-proof`。本會話限於只審不改，同樣沒有寫。

### 觀察

- **O1** 前次 S5（`docs/review/` 與 `docs/reviews/` 並存）owner 已拍板維持。本報告依派工落在 `docs/review/`。`AGENTS.md:89` 與 `CONTRIBUTING.md:26` 寫的仍是 `docs/reviews/`，Standards 軸把它記為硬違規——依 owner 決定降為觀察，不再報。
- **O2** 體檢 13 個硬失敗的歸因（換行符正規化後重比，2026-12-31）：B 面 project-guardrails 12 處、impeccable 70 處全等（倉內源含 CR 2251／22061 位元組，安裝態 0）；F 面 10 條裡 8 條純換行符，另 2 條是前次已記的 `jtstudio-code-review` 9 份只在安裝態的語言清單（S3）與 `tdd/SKILL.md` 的安裝態改寫；G 面 1。`core.autocrlf=true`、無 `.gitattributes`。全是既有項（帳本 A4/S8、前次 §6.9），本提交未觸碰。
- **O3** 子 agent 路由已在本會話驗證：`~/.zcode/cli/agents/sess_1e3bacfe-…/agent_*/metadata.json` 的 `profileId` 分別為 `standards-reviewer`、`spec-reviewer`，`createdAt` 相差 98 ms（同一條訊息並行派發），皆 completed。帳本「驗證子 agent 路由在新會話生效」可據此結案；本輪只審不改，未動帳本。
- **O4** 記憶更正候選（本輪未寫 inbox）：(a) MEMORY.md「GitHub…直接走 `gh api`」——`gh` 不在 Bash 工具的 PATH 上（`command -v gh` 無輸出）；本倉公開，`curl https://api.github.com/…` 免驗證可用。(b) 收件箱「技能清單預算配置已丟失」已被本次修復推翻，蒸餾時以 `--supersedes` 處理。(c) 延續前次 O4：提交主題實際為英文，記憶裡「一行中文主題」的口徑與近 12 筆提交不符。
- **O5** `skill-budget.mjs` 的 `total` 不能當上限：它報 builtin 26 條，而本會話清單裡官方插件加應用內置有 32 條。清單帶不帶描述，只以會話自身為準。
- **O6** commit 多帶了激活任務的派工檔 `tasks/zcode/261230_2321_activation_acceptance.md`（派工字面只點名驗收報告與本任務檔）。它不在排除清單內，且 owner 決定 `tasks/` 留檔，可接受。

## 6. 併入結論與建議順序

- **結論：可併入。** 提交精確落在派工點名的三件事上：配置回填是裸正數且其餘段逐位元組不動，兩支腳本的解析對真實 Node 24 輸出有效，留存檔案無 inbox、無密鑰、未推送。實作者的十二條聲明十一條屬實，一條是漏記而非錯報；報告列為未驗的「新會話清單」由本會話補驗通過。
- **建議順序**：
  1. push 之前先修 R1（測試側幾行，單獨一筆提交）。否則在 +08 的今天 08:00 到明天 08:00 之間推送，CI 的兩步會因這條轉紅；要嘛趕在 08:00 前、要嘛等明天 08:00 後。
  2. R4：技能補「未實測」，體檢加一面守著預算配置。
  3. R5：把 Node 24 reporter 的坑與釘時鐘重現法併進既有技能。
  4. R2、R3：下次動這兩支腳本或 CI 設定時順手。
- **帳本對賬（本輪未動）**：R1、R4 待入帳本；「驗證子 agent 路由在新會話生效」可結案（O3）；A4/S8 可補上 O2 的量測。
