# zcode-plugin「Phase 1 安裝器 R1–R10 修復」複審（2026-12-31）

- **Project**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`，`main`；HEAD `71cba29`）
- **審查對象**：`71cba29` fix(installer): resolve Phase 1 review R1-R10, S6, and S7 findings（18 檔，+1210／−294；基線 `7f45194`）
- **對照文件**：前次審查 [ZCODE_REVIEW_261231_phase1_installer](ZCODE_REVIEW_261231_phase1_installer.md)（R1–R10 修向與 §6）、規格 [MULTI_HARNESS_INSTALLER_SPEC](../MULTI_HARNESS_INSTALLER_SPEC.md)、修復任務 [261231_1210_fix_r1_r10](../../tasks/antigravity/261231_1210_fix_r1_r10.md)、實作者報告 [261231_1210_fix_r1_r10_report](../../tasks/antigravity/261231_1210_fix_r1_r10_report.md)、本次派工 [261231_1217_rereview_phase1_fix](../../tasks/zcode/261231_1217_rereview_phase1_fix.md)
- **審查方式**：讀全量 diff（18 檔）、修復後 9 個源文件與 3 份測試全文、規格 §1.2／§3／§5.2／§7、前次審查全文。主審之外同一訊息並行派 `standards-reviewer`＋`spec-reviewer`，兩軸的發現逐條由主審復現後才定級。重跑：T1–T3、全套單測、`accept-plugin-update`、`check-md-links`、`check-doc-budget.py`、`healthcheck`、`git check-ignore`。實證：隔離副本（放 TEMP，junction 不指真倉）上 92 筆探針記錄（代號 R1a…X2、R4F、R4K，以及對基線提交副本的 B-R1a…B-R9a——修前與修後由同一組探針量）、45 個變異體（其中 19 個是前次存活體的**重構**——原變異腳本已在前次收尾時刪除；另 26 個打在本輪新增或改寫的代碼上）、2 組故障注入、對基線提交 `7f45194` 的 A/B 對照；實機只跑契約上唯讀的 `doctor`／`diff`／`update --dry-run`／`list`／`install --dry-run` 與檔案讀取。Antigravity 的一手依據取自本機內建 `~/.gemini/antigravity/builtin/skills/agy-customizations/docs/plugins.md`。量測時間 2026-12-31 12:30–13:05（+0800），Node v24.15.0、Windows 10.0.26300。
- **操作紅線**：被審提交與其 18 檔未動、未 commit、未 push；`main` 領先 `origin/main` 4 筆（`6284d95`、`e7ab2c3`、`7f45194`、`71cba29`，均未推送）。未對真實 HOME 執行任何寫入：所有寫入探針與變異體都釘在沙箱 HOME（隔離旗標＋子進程 `USERPROFILE`／`HOME`）；收尾核對實機鎖檔 mtime 仍為 `2026-12-31T03:21:41.243Z`、9 份語言清單 mtime 仍為 `2026-08-21T00:36:53`、倉根無殘留目錄。倉內新增只有本報告（未追蹤）。收尾依常駐規則另動兩處，都不在被審提交內、也未提交：`.zcode/skills/regression-proof/SKILL.md`（併入本輪方法，工作樹修改）與 `.agents/memory/inbox/`（事實候選，gitignored）。沙箱在 `%TEMP%\zreview-261231-rereview\` 與 `%TEMP%\zreview-probe-*`，收尾已清（57 個目錄、12 條連結先解後刪，無一指向真倉）。為補 Linux 層做過兩次唯讀嘗試，都沒有改成：在兩個 WSL 發行版裡只執行了 `node --version` 一類命令；一次有時限的 `docker pull node:22-alpine` 因守護程序未啟動而失敗，沒有拉到任何映像。
- **結論**：**退回——先修 3 項應修再 push**。阻擋 0、應修 3、建議 14、觀察 8。10 項應修裡 5 項已修復（R1、R3、R5、R6、R9——R9 限 shim 層）、5 項部分修復（R2、R4、R7、R8、R10）。頭號安全路徑（包含性校驗、衝突預檢、暫存切換與回滾、漂移自癒、shim 留痕）經復現與變異證實有效。退回的原因是三件事：修復引入一個會刪使用者未登記檔案的回歸（N1）、e2e 新增兩處打默認 HOME 的真 CLI 呼叫（N2）、Owner 定的變異殺率門檻未達（12/19，R10）。三項都小而明確，見第 6 節。
- **本報告狀態**：未追蹤，待留存 commit

---

## 0. 總覽

一句話重述意圖：在不碰真實 HOME、不動 ZCode 市場的前提下，把前次 10 項應修修掉，並補上能鑑別這些修法的反向用例——讓 exit 3 不留副作用、copy 模式可交易回滾、`update` 能自癒裝態漂移、CLI 參數契約與 shim 失敗留痕落到規格。

這次改動的安全性繫於一件事：**整目錄原子切換只在「目錄裡沒有未登記檔」時才做，有則退回逐檔**。這個設計是對的，但守門的 `hasUnownedFiles()`（`installer/core/planner.mjs:65-70`、`:177`）有兩個洞，兩個都被實測推翻：它只對**已登記**條目生效（未登記目錄配 `--force` 直接整個換掉，N1-a）；它用帶跳過表（`.git`、`node_modules`、`.mimosa`、`__pycache__`）的 `walkRelativeFiles` 掃，跳過表裡的未登記檔看不見（不帶 `--force` 的 `update` 也刪，N1-b）。第二個洞在 R4 的修向裡沒人提過，是「攻擊前提」那一輪量出來的。

### 0.1 逐項結論表

| ID | 判定 | 關鍵證據（皆實測，除註明讀碼） |
|---|---|---|
| R1 哈希排序口徑 | ✅ 已修復 | `install --mode copy` 後 `doctor` exit 0（修前 exit 1）；copy→junction 的 plain `update` exit 0（修前 EEXIST）；目標含未登記檔時 exit 3 且檔案完好；技能樹與 hooks 樹 `hashDirectory`＝`hashFileMap`；3 個排序變異體全殺 |
| R2 衝突預檢 | ⚠️ 部分修復 | 原情境已修：第二項衝突 → exit 3，memory-loop 零落盤、鎖檔不存在，移走衝突物後重跑 exit 0。殘留：寫盤迴圈內仍有一處 `ConflictError`（`planner.mjs:146`），且修向點名的「目標可寫」預檢與「每項成功即落鎖」都沒做（N3） |
| R3 包含性校驗 | ✅ 已修復（殘留 1 處） | 27 種輸入全部如預期拒絕／放行；7 種 Windows 正規化技巧在本機皆不可穿越；端到端 `doctor` 報 D1 FAIL、`uninstall` exit 1 且目標外檔案完好。殘留：中間目錄是 junction 時仍刪到目標外（N6） |
| R4 暫存與原子切換 | ⚠️ 部分修復＋回歸 | 原情境 exit 0、無殘留；回滾經故障注入證實有效（無測試覆蓋）。回歸：`--force`＋copy 刪未登記使用者檔（基線保留，N1-a）；跳過表內的未登記檔連不帶 `--force` 也刪（N1-b）；逐檔分支失敗留半新半舊（N4） |
| R5 update 認裝態漂移 | ✅ 已修復 | 竄改 → `doctor` exit 1 帶解法 → plain `update` 回 `updated`、竄改消失、`doctor` exit 0；連結被刪後 plain `update` 重建；`diff` 由 `install-drifted` 回 `in-sync` |
| R6 CLI 參數契約 | ✅ 已修復 | 前次列舉的 8 種全部 exit 2；`doctor --fix-dry-run` 已實作。小缺口見 N11 |
| R7 project scope | ⚠️ 部分修復 | 定位式不再寫死用戶級路徑；從專案根執行可解析到存在的檔案；`doctor --scope project` 有 D2 行。殘留：定位式是 cwd 相對字面量且與安裝布局雙寫（N9）；`doctor` 給專案條目的修復指令落到 user 鎖（N7） |
| R8 config-merge | ⚠️ 部分修復 | 鍵路徑白名單生效（偷改兄弟條目被拒）；備份檔名 `.bak-YYYYMMDD-HHMMSS`、大小校驗屬實；註釋對齊。未做：「補上卸載還原」；`allowedTopKeys` 相容別名讓原洞仍可達（N8） |
| R9 shim 留痕 | ✅ 已修復（shim 層） | 子鉤子語法錯／`PLUGIN_ROOT` 錯／逾時 → stdout `{}`、exit 0、stderr 有 `[antigravity-hook fail_open] reason=…`；成功路徑 stderr 0 位元組。宿主是否呈現 exit 0 時的 stderr：未驗證 |
| R10 測試鑑別力 | ❌ 未達標 | 19 個前次存活體殺 12（63%），門檻 ≥15。存活 7：3 個真缺口、3 個需故障注入、1 個平台等價。新增代碼另有 4 行安全邏輯零測試（N15） |
| S6 e2e 不指真源 | ✅ 已修復 | junction 目標是 TEMP 副本；跑完 TEMP 無 `inst-*` 殘留。但同一提交新增兩處打默認 HOME 的真 CLI 呼叫（N2） |
| S7 賬本項 | ✅ 三項屬實 | CI `find` 含 `installer`；`.gitignore:49` 命中專案鎖；賬本有 ⏳ 行。行內容有缺（N7、N14） |

### 0.2 實作者聲明核對表

| # | 實作者聲明 | 判定 | 核對方法 |
|---|---|---|---|
| 1 | T1–T3 `9/9` | ✅ | 重跑：9 測試／9 過／0 敗，702.5 ms，12:30:44 |
| 2 | 全套 `179/180`，唯一失敗為既有 CRLF | ✅ | 單獨重跑：180／179／1，12,265 ms，12:30:59–12:31:11；失敗是 `tests/subagents.test.mjs:50`（`subagents/` 不在提交範圍） |
| 3 | `accept-plugin-update` PASS、exit 0 | ✅ | `== 插件更新验收: PASS ==`、exit 0，12:31:49–12:32:01 |
| 4 | 連結 96／39 檔；體量闸 exit 0、ledger 2627 B／7 行／7 活躍／0 死行／最長 382 B | ✅ | 數字逐項一致 |
| 5 | 實機唯讀 `doctor` PASS；9 份清單零觸碰 | ✅ | `doctor` exit 0、8 條檢查、0 硬失敗；9 份 mtime 同為 `2026-08-21T00:36:53` |
| 6 | 留存檔 `git check-ignore -v` 無輸出 | ✅ | 18 檔逐查皆無輸出；`git ls-files -ci --exclude-standard` 為空 |
| 7 | R3「`removeOwnedFiles` 拒絕連結根並全量預檢；`doctor` D1 亦檢查」 | ✅ 行為屬實 | R3a／R3e／R3f；中間目錄 junction 未涵蓋（R3d）；`doctor` 那一半沒有測試（變異體 B04 存活） |
| 8 | R2「第二項衝突 exit 3 時第一項零落盤、零孤兒；全 `skipped` 不寫空鎖」 | ⚠️ 原情境成立、一般化說法不成立 | R2a／R2b 成立；R2c／R2f 顯示迴圈內 exit 3 與 exit 1 都有副作用；空鎖那半成立（B22 殺） |
| 9 | R1「共用比較器；換模式先 owned-only 清理」 | ✅ | R1a–R1f；B23／B24／B25 殺 |
| 10 | R6「缺值或緊接 `--` 回 exit 2；未知組件 exit 2；補 `--fix-dry-run`」 | ✅ | 18 案；`--only ","` 例外（N11） |
| 11 | R4「原子切換、失敗自動還原；含未登記使用者檔則逐檔切換保留」 | ❌ 還原成立、「保留使用者檔」不成立 | 還原：故障注入 R4F-A。保留：未登記目錄＋`--force` 全刪（R4g）；跳過表內連不帶 `--force` 也刪（R4K）；逐檔分支失敗留半新半舊（R4c） |
| 12 | R5「`isInstallDrifted()`；D3 訊息補解法」 | ✅（訊息在 project scope 指錯） | R5a–R5g；R7c |
| 13 | R9「stderr 單行摘要；`HARNESS_SHIM_DEBUG`／`HARNESS_SHIM_LOG` 附加 JSONL」 | ✅ | R9a–R9e；B20／B21 殺 |
| 14 | R7「`locatorForScope(scope)`；`doctor` 依條目 scope 產生計畫」 | ✅ | R7a／R7b／R7d；B17 殺 |
| 15 | R8「`allowedPaths` 鍵路徑；`omitPaths` 對兄弟做 `deepStrictEqual`；備份格式與大小」 | ✅（「卸載還原」未做） | R8a／R8c／R8d；B18 殺；`executeUninstall` 未動 |
| 16 | R10「補齊…D4 壞連結…鍵路徑越界與寫後驗證失敗真實回滾」 | ❌ 宣稱大於實測 | e2e `:162` 註釋寫「三種壞連結」，正文只測缺失（M24、M25 存活）；T1 `:135` 註釋寫「M16/M17/M18」，只殺 M18；e2e 第 6 步改不帶 `--force` ✅ |
| 17 | S6「e2e 改複製最小真源樹，junction 永不指向真實倉庫」 | ✅（同一提交新增反向實例） | 讀碼＋TEMP 殘留 0；`:204`／`:206` 的 spawn 見 N2 |
| 18 | S7 三項 | ✅ | `health.yml:25`、`.gitignore:49`、`HANDOFF.md:21` |

18 條：✅ 11、✅ 附註 4、⚠️ 1、❌ 2。驗證類聲明（1–6）全部屬實，沒有虛報；兩條 ❌ 都是「修法的主幹成立、但報告把覆蓋面說大了」。

### 0.3 新發現表

| ID | 等級 | 摘要 |
|---|---|---|
| N1 | 應修 | 整目錄切換的守門有兩個洞：`--force`＋copy 對未登記目錄全刪（修前只覆寫同名檔）；跳過表內的未登記檔不帶 `--force` 也刪。違反規格 §1.2 |
| N2 | 應修 | e2e 兩處以默認 HOME 呼叫真 CLI；守衛一旦回歸，測試在變紅之前已寫 HOME 鎖檔並在 cwd 建出安裝目錄 |
| R10 | 應修 | 變異殺率 12/19，未達 Owner 門檻 15 |
| N3 | 建議 | R2 殘留：寫盤迴圈內的 `ConflictError`；無可寫預檢／逐項落鎖，I/O 失敗仍產生自堵孤兒 |
| N4 | 建議 | 逐檔分支非交易式：先刪陳舊檔再逐檔 rename，中途失敗留半新半舊、鎖不更新 |
| N5 | 建議 | `.tmp-`／`.bak-` 與插件同層放在宿主自動發現的 `plugins/` 內且帶有效 `plugin.json`；`.bak` 刪除失敗即永久殘留 |
| N6 | 建議 | R3 殘留：base 內中間目錄是 junction 時仍刪到目標外 |
| N7 | 建議 | `doctor` 的修復提示手寫 CLI 呼叫：專案條目的提示落到 user 鎖、exit 0 `skipped`；`diff` 對渲染側變化報 `in-sync`；實機已裝 shim 是修前版 |
| N8 | 建議 | `allowedTopKeys` 相容別名讓 R8 原洞仍可達（模組無任何呼叫端） |
| N9 | 建議 | 定位式以 cwd 相對字面量重寫安裝布局 |
| N10 | 建議 | `knownComponents` 手抄組件名，與 `plan()` 雙真源、無對帳測試 |
| N11 | 建議 | `--only ","` 裝全部；`--fix-dry-run` 對所有子命令放行；`list --only` 不校驗 |
| N12 | 建議 | 順手刪掉帶「為什麼」的註釋與紅線註釋；`planner.mjs:78` 註釋與行為不符 |
| N13 | 建議 | 測試註釋宣稱大於實測；`.every()` 在空陣列上恆真 |
| N14 | 建議 | HANDOFF：Phase 1 的兩個會話都沒有日誌段；賬本行的來源段不含 Phase 1，且缺「先 `update`」與退出閘門② |
| N15 | 建議 | 新增安全行零測試：`doctor` D1 越界回報、copy→junction 未登記檔預檢、連結目標存在預檢、R4 回滾 |
| N16 | 建議 | 三個新環境變數未文件化；`.shim-debug.log` 一出現，後續 `update` 就改走非交易式的逐檔分支 |

### 0.4 修前／修後對照

同一組探針分別打在 `7f45194` 與 `71cba29` 的隔離副本上。基線一欄證明前次審查的每一項都可復現，也證明探針本身量得到差別。

| 情境 | 基線 `7f45194` | 本提交 `71cba29` |
|---|---|---|
| copy 安裝技能後 `doctor` | exit 1、D3 FAIL | exit 0 |
| 承上，plain `update` 換回 junction | exit 1 `EEXIST` | exit 0、`updated` |
| 第二項衝突時 `install` | exit 3；memory-loop **已落盤**、鎖不存在 | exit 3；memory-loop 未落盤、鎖不存在 |
| `removeOwnedFiles` 收到 `../outside.txt` | 不拋，`removed: 2`，**base 外檔案被刪** | 拋「越界或非法」，一檔未動 |
| `plugin.json` 換成空目錄後 `update --force` | exit 1 `EISDIR`，`hooks.json` **已被覆寫** | exit 0，無殘留 |
| 竄改後 plain `update` | `unchanged`，竄改仍在 | `updated`，竄改消失 |
| 竄改後 D3 訊息 | 無解法 | 帶 `update` 指令 |
| project scope 的定位式 | `homedir()/.gemini/config/plugins/…` | `.agents/plugins/…`（cwd 相對） |
| `doctor --scope project` | 無 D2 行 | 有 D2 PASS |
| 清空白名單鍵內的兄弟條目 | 合併成功 | `allowedPaths` 下拒絕；`allowedTopKeys` 下仍成功（N8） |
| 備份檔名 | `config.json.bak-20261231T052041Z` | `config.json.bak-20261231-044651` |
| 子鉤子語法錯誤經 shim | exit 0、`{}`、stderr **0 位元組** | exit 0、`{}`、stderr 一行 `fail_open` |
| `install --config-root --dry-run` | **真的安裝**、寫鎖 | exit 2 |

## 1. 阻擋

無。

N1 是資料刪除類回歸，沒有評阻擋的理由：觸發需要「目標目錄裡有使用者自建檔」（a 還要 `--force`；b 要檔案落在 `.git`／`node_modules` 這類跳過表目錄裡），多數情境碰不到；Phase 1 目前只有本機一個安裝點，實機已裝目錄裡沒有此類檔案（收尾核對：`plugins/memory-loop/` 下只有 `hooks`、`hooks.json`、`plugin.json`、`shims`、`skills`）。**若 Owner 把「不刪未登記檔」當硬紅線（規格 §1.2 的寫法是硬紅線）**，此項應升阻擋。

## 2. 應修

### N1　整目錄切換會刪使用者未登記檔案（修復引入的回歸）

- **證據**：`installer/core/planner.mjs:177` 的 `keepUnowned` 要求 `prev` 存在且 `prev.mode === "copy"`；`:195-207` 在 `keepUnowned` 為假時把整個舊目錄 `rename` 成 `.bak-` 後 `rmSync`。`hasUnownedFiles`（`:65-70`）用 `walkRelativeFiles`（`installer/core/hash.mjs:21-32`，跳過 `SKIP_DIRS`）判斷。
- **實測 a（A/B 對基線 `7f45194`）**：未登記的 `plugins/memory-loop/` 內放 `USER-NOTES.txt` 與舊 `hooks.json` → `install --only memory-loop --force`。基線：exit 0，**`USER-NOTES.txt` 保留**（只覆寫同名檔）。本提交：exit 0，**`USER-NOTES.txt` 被刪**，`plugins/` 下只剩 `memory-loop`，無備份。
- **實測 b（不帶 `--force`）**：已登記的 memory-loop，分別在 `notes/USER-NOTES.txt`、`node_modules/pkg/index.js`、`.git/config` 放未登記檔，改源後 plain `update`。三者皆回 `updated`、exit 0；前者保留，**後兩者被刪**。修前的原地寫入不會動任何未登記檔。
- **規範依據**：規格 §1.2「不覆蓋、不刪除使用者既有未登記檔案」；§3.3 的 `--force` 只越過「同名衝突檔」。dry-run 在此情境只回 exit 3 或 `would-install`，不預告刪除。
- **修向**：未登記目錄（`prev` 為空）保留修前的原地寫入語義；或統一改成「先把未登記檔搬進暫存夾再整體切換」——同一個改法也順帶解掉 N4。`hasUnownedFiles` 改用不帶跳過表的遍歷。

### N2　e2e 以默認 HOME 呼叫真 CLI，失敗路徑先破壞再變紅

- **證據**：`tests/installer-e2e.test.mjs:204`、`:206` 以 `HARNESS_CLI`（`:13`，真實倉庫的 `scripts/harness.mjs`）`spawnSync` `install`，不帶 `--home`／`--lock`，也不設 `cwd`／`env`。
- **實測**：把 R6 的缺值守衛變異掉（變異體 B16）後跑這三份測試，測試確實被殺——但在變紅之前，沙箱 HOME 的 `.agents/` 下已出現 `.zcode-harness-lock.json`，cwd 下已出現 `--dry-run/`（內含完整插件與指向技能目錄的 junction）。另以基線 CLI 照 `:206` 的形狀直跑（X1）：exit 0、`memory-loop=installed`、`jtstudio-code-review=installed`。`:204` 那一處的失敗形態無害（X2：exit 0、`results: []`）。
- **後果**：在真實環境裡，被覆寫的是 `~/.agents/.zcode-harness-lock.json` 中與實機安裝同 id 的兩個條目（`targetPath` 被改成 `<cwd>/--dry-run/…`），並在倉根長出 `--dry-run/`。鎖檔是 owned-only 卸載的依據，簿記壞了之後實機 `doctor` 轉紅、`uninstall` 清不到真目錄。
- **規範依據**：`CONTRIBUTING.md:166-168`「測試別往生產文件裡寫——要麼關掉，要麼…把 `HOME`／`USERPROFILE` 指到臨時目錄」。
- **修向**：兩處補 `--home`／`--lock` 指到 `scratch`，或改走 `runCliInCopy`；`:87`、`:105` 的 `.every()` 旁加 `results.length === 2`。

### R10　變異殺率 12/19，未達門檻

見 3.10。殺掉的 12 個集中在 update 語義、閘③、D2、schemaVersion、shim 失敗路徑；存活的 7 個裡 M24、M25、M48 是三條現成的反向用例就能殺的真缺口——補上正好到 15。

## 3. 逐項檢查

每項給證據與實測；探針都在隔離副本上跑，數值已內嵌。

### 3.1 R1　哈希排序口徑

| 情境 | 實測 | 判定 |
|---|---|---|
| `install --mode copy --only jtstudio-code-review` → `doctor` | exit 0 → exit 0、無非 PASS 項（基線：exit 1、D3 FAIL） | ✅ |
| 承上，plain `update`（換回 junction） | exit 0、`updated`，連結指向副本內技能目錄（基線：exit 1 `EEXIST`） | ✅ |
| copy 目標含未登記檔時換 junction | exit 3「目標目錄含未登記檔案…」，使用者檔完好、仍是實體目錄 | ✅ |
| `hashDirectory` 對 `hashFileMap` | 技能樹 3 檔、hooks 樹 7 檔，兩棵皆相等 | ✅ |
| 把 `hashFileMap`／`hashDirectory(owned)`／`walkRelativeFiles` 任一處改回 `localeCompare` | 3 個變異體分別殺 3、3、1 條測試 | ✅ 測得到 |

### 3.2 R2　衝突預檢

| 情境 | 實測 | 判定 |
|---|---|---|
| 第二項衝突（原情境） | exit 3；`plugins/memory-loop` 不存在、鎖檔不存在 | ✅ |
| 移走衝突物後重跑 `install` | exit 0，兩項 `installed` | ✅ |
| 已登記的 junction 被換成非空實體目錄，memory-loop 源同時有變 → `update` | **exit 3**「目標位置仍有殘留檔案」；**磁碟上已是新源**、鎖未更新 | ❌ N3 |
| 承上 → `doctor` | exit 1：D2 WARN＋**D3 FAIL（memory-loop）**＋D4 FAIL「（可執行 update 修復）」 | ❌ N7 |
| 照提示原樣執行 `update --only jtstudio-code-review` | **exit 3**，同一訊息 | ❌ N7 |
| `skills` 位置是一個普通檔案（第二項 I/O 失敗）→ `install` | exit 1 `EEXIST`；**memory-loop 已落盤、鎖檔不存在** | ❌ N3 |
| 排除原因後重跑 | **exit 3**「目標位置已存在且未登記於鎖檔…memory-loop」——被自己擋住 | ❌ N3 |
| `uninstall` | exit 0、`results: []`、目錄仍在 | ❌ N3 |
| 把預檢的未登記衝突檢查關掉 | e2e 第 0 步紅 | ✅ 測得到 |

`planner.mjs:78` 的註釋寫「確保 exit 3 零孤兒副作用」，`:146` 就在同一函數的寫盤迴圈裡拋 `ConflictError`，註釋與行為不符（N12）。

### 3.3 R3　包含性校驗

| 輸入類別 | 實測 | 判定 |
|---|---|---|
| `../x`、`a/../../x`、`..\x`、`a\..\x`、`/abs`、`C:/x`、`C:x`、UNC、空字串、`.`、空段、非字串 | 全部回 `null` | ✅ |
| 字面名 `a/b`、`.. `、`...`、`. .` | 放行（是合法檔名） | ✅ |
| 作業系統層：`base/<seg>/outside.txt` 能否解析到 base 外（`..` 為陽性對照） | 只有 `..` 能；`.. `、`...`、`. .`、`..\t`、`....`、`... ` 皆不能 | ✅ 本機無正規化繞過 |
| 直接呼叫 `removeOwnedFiles(base, ["hooks/a.mjs","../outside.txt"])` | 拋「越界或非法」；base 外檔案與 owned 檔都未動 | ✅ |
| 手改鎖檔追加 `../../../PRECIOUS.txt` → `doctor` | exit 1、D1 FAIL「鎖檔含越界 ownedFiles 路徑」 | ✅ |
| 承上 → `uninstall` | exit 1、同訊息、`results: []`、PRECIOUS 完好 | ✅ |
| base 本身是 junction | 拋「目標根目錄本身是符號連結」 | ✅ |
| **base 內中間目錄是 junction**（`base/hooks` → base 外目錄） | 不拋；**base 外的 `precious.mjs` 被刪** | ❌ N6 |
| 關掉 `removeOwnedFiles` 的包含性檢查／連結根檢查 | 兩個變異體皆殺 | ✅ 測得到 |
| 關掉 `doctor` D1 的越界回報 | 存活 | ⚠️ N15 |

### 3.4 R4　暫存與原子切換

| 情境 | 實測 | 判定 |
|---|---|---|
| 原情境：`hooks.json` 舊內容、`plugin.json` 換成空目錄 → `update --force` | exit 0；`plugin.json` 回到檔案；`plugins/` 下只有 `memory-loop`（基線：exit 1 `EISDIR`，`hooks.json` 已被覆寫——半新半舊） | ✅ |
| **故障注入 A**：舊目錄已 `rename` 成 `.bak` 後，在暫存→目標的 `rename` 前拋錯 | exit 1；目標目錄存在且是**舊內容**；無 `.tmp-`／`.bak-` 殘留；鎖未動。移除故障後 plain `update` → `updated` | ✅ 回滾有效（無測試，B09 存活） |
| 有未登記檔＋`plugin.json` 是非空目錄 → `update`（逐檔分支） | exit 1 `EPERM`；**`hooks.json` 已是新、`shims/` 仍是舊**；鎖未動；`doctor` D3 FAIL | ❌ N4 |
| 未登記目錄＋`--force` | 使用者檔被刪（見 N1-a） | ❌ N1 |
| 跳過表內的未登記檔＋plain `update` | 使用者檔被刪（見 N1-b） | ❌ N1 |
| **故障注入 B**：切換成功後 `.bak` 的 `rmSync` 拋錯 | exit 1；新內容已就位；`plugins/` 下**留下 `memory-loop.bak-20261231-050028-54796`，內含有效 `plugin.json`**；`doctor` exit 1；之後 `update` 成功，該目錄**仍在** | ❌ N5 |
| 把「保留未登記檔」關掉（一律整體切換）／把 `.bak` 清理關掉 | 兩個變異體皆殺 | ✅ 測得到 |
| 暫存階段的 JSON 校驗 | 關掉後存活。Phase 1 渲染出的兩個 `.json` 都來自 `JSON.stringify`，沒有可達的失敗輸入 | ⚠️ 等價 |
| 規格 §5.2-3「驗證無寫死本機不合法佔位符」 | 未實作 | ⚠️ |

### 3.5 R5　update 認裝態漂移

| 情境 | 實測 | 判定 |
|---|---|---|
| 竄改 `plugin.json` → `diff` | `install-drifted` | ✅ |
| → `doctor` | exit 1；D3 訊息尾帶「可執行 node scripts/harness.mjs update --harness antigravity 修復」 | ✅ |
| → plain `update` | exit 0；`memory-loop=updated`、`jtstudio-code-review=skipped`；竄改消失 | ✅ |
| → `doctor`／`diff` | exit 0／`in-sync` | ✅ |
| 刪掉技能連結 → plain `update` | `jtstudio-code-review=updated`，連結重建 | ✅ |
| 把 `isInstallDrifted` 的結果忽略 | e2e 第 6 步紅 | ✅ 測得到 |

### 3.6 R6　CLI 參數契約

18 案實測。前次列舉的 8 種（未知組件 `--only`／`--exclude`／`uninstall --only`、`--config-root --dry-run`、`--root --dry-run --scope project`、`--harness`／`--lock` 缺值、`doctor --fix-dry-run` 未實作）全部如聲明；另測 `--only memory-loop,nope`、`--scope foo`、`--mode hardlink`、`--harness nope`、`diff --only nope`、`--home --json` 皆 exit 2。例外：`install --only ","` 與 `--exclude " , "` → exit 0，**`--only ","` 裝了全部**（N11）；`install --fix-dry-run` 被靜默接受；`list --only no-such-component` exit 0（唯讀，無害）。

### 3.7 R7　project scope

| 情境 | 實測 | 判定 |
|---|---|---|
| `--scope project --root <專案>` 安裝後，定位式 | `require('path').resolve('.agents','plugins','memory-loop','hooks','lib','project.mjs')`；技能正文不含 `.gemini`（基線：`homedir()/.gemini/config/plugins/…`） | ✅ |
| 從專案根執行定位式／從別的 cwd 執行 | 前者解析到存在的檔案；後者指向 `<那個 cwd>/.agents/…`，不存在 | ⚠️ N9 |
| `doctor --scope project --root <專案>` | D1／D2／D3／D6／D5，exit 0（基線：D1／D3／D6／D5，無 D2 行） | ✅ |
| 竄改專案安裝態 → `doctor --fix-dry-run` → 照提示原樣執行 | 提示 `update --harness antigravity --only memory-loop`（無 `--scope`／`--root`）→ exit 0、`skipped`、**竄改仍在** | ❌ N7 |
| user scope 定位式（回歸） | 解析到 `<home>/.gemini/config/plugins/memory-loop/hooks/lib/project.mjs`，存在 | ✅ |
| 把 `locatorForScope` 改成不分 scope | 殺 2 條測試 | ✅ 測得到 |

### 3.8 R8　config-merge

| 情境 | 實測 | 判定 |
|---|---|---|
| `allowedPaths: ["hooks.mine"]`，`apply` 清空兄弟 `hooks.PreToolUse` | 拋「越界」，原檔未動（基線：同一個 `apply` 合併成功） | ✅ |
| **`allowedTopKeys: ["hooks"]`（相容別名）**，同一個 `apply` | **合併成功，`PreToolUse` 長度變 0**——與基線同一個洞 | ❌ N8 |
| `backupFile` | `config.json.bak-20261231-044651`，151 B＝來源 151 B（基線檔名 `config.json.bak-20261231T052041Z`） | ✅ |
| 0 位元組來源／帶 BOM 來源 | 都拒絕；訊息由「已損毀」改為「無法解析」 | ✅ |
| 卸載還原 `configPatches` | `executeUninstall`（`planner.mjs:255-295`）未動 | ⚠️ 未做 |
| 把 `omitPaths` 改回只刪頂層鍵 | T1 紅 | ✅ 測得到 |
| 關掉備份大小校驗 | 存活（`copyFileSync` 不會產生大小差，需故障注入） | ⚠️ 防禦性 |

### 3.9 R9　shim 留痕

| 情境 | 實測 | 判定 |
|---|---|---|
| 正常 `recall-memory` | exit 0、`injectSteps` 1 條、**stderr 0 位元組** | ✅ |
| 子鉤子語法錯誤 | 直調 exit 1；經 shim exit 0、stdout `{}`、stderr `[antigravity-hook fail_open] hook=broken reason=child_failed detail=…SyntaxError…`（基線：stderr 0 位元組） | ✅ |
| `PLUGIN_ROOT` 指向不存在的目錄 | exit 0、`{}`、`reason=hook_not_found` | ✅ |
| 逾時（`HARNESS_SHIM_TIMEOUT_MS=300`，子鉤子睡 5 秒） | 352 ms 回，exit 0、`{}`、`reason=timeout detail=spawnSync … ETIMEDOUT` | ✅ |
| `HARNESS_SHIM_DEBUG=1` | 插件根下生成 `.shim-debug.log`，JSONL 帶 `ts`／`hook`／`reason`／`status` | ✅ |
| 關掉 stderr 痕跡／把逾時報成 `child_failed` | 兩個變異體皆殺 | ✅ 測得到 |
| 宿主在 exit 0 時是否記錄 stderr | 需要新會話 | 未驗證 |

### 3.10 R10　變異殺率

**方法**：把 `installer/`、`scripts/harness.mjs`、`plugins/memory-loop/`、`skills/jtstudio-code-review/` 與三份測試複製到 TEMP 副本，逐個變異體改一處 → 跑三份測試 → 還原。測試進程本身釘了沙箱 `USERPROFILE`／`HOME` 與 cwd（見 N2）。基線與收尾各 9/9，收尾時副本與真倉逐位元組一致，45 個變異體全部還原成功；全程 36.1 秒。

**A 組——前次 19 個實質存活體的重構：殺 12、存活 7（63%）。**

| 體 | 位置 | 變異 | 結果 | 殺手／說明 |
|---|---|---|---|---|
| M02 | `planner.mjs:183` | 不清陳舊 owned 檔 | 殺 | e2e |
| M03 | `planner.mjs:90-96` | 永不回 `unchanged` | 殺 | e2e |
| M05 | `planner.mjs:138-139` | 重裝不刪舊連結 | 存活 | 平台等價：Windows 上 `symlinkSync` 壓過既有 junction 不報錯；只有 POSIX CI 或「斷言連結被重建」能殺 |
| M09 | `planner.mjs:85` | `update` 也裝未裝項 | 殺 | e2e |
| M13 | `fs-ops.mjs:25` | `copy`＋`unlink` 取代 `rename` | 存活 | 需故障注入：終態相同，差別只在原子性 |
| M16 | `config-merge.mjs:100` | 刪掉「從備份還原」那一行 | 存活 | 實效死碼：可能拋錯的步驟都在 `renameSync` 之前，原檔從未被換掉，還原行不改變任何可觀測結果 |
| M17 | `config-merge.mjs:88-92` | 關掉重讀後的 `deepStrictEqual` | 存活 | 需故障注入：只有暫存檔寫壞才會有差 |
| M18 | `config-merge.mjs:93` | 關掉重讀後的 `validate` | 殺 | T1 |
| M22 | `doctor.mjs:64` | D2 不報 | 殺 | e2e |
| M24 | `doctor.mjs:78` | 懸空連結不報 | 存活 | **真缺口** |
| M25 | `doctor.mjs:80` | 連結目標漂移不報 | 存活 | **真缺口** |
| M26 | `doctor.mjs:73` | 連結缺失不報 | 殺 | e2e |
| M27 | `lockfile.mjs:32` | 不查 `schemaVersion` | 殺 | T1 |
| M31 | `antigravity.mjs:29` | 不替換 `$ARGUMENTS` | 殺 | T2（兩份命令源裡共 6 處 `$ARGUMENTS`，斷言不空） |
| M32 | `antigravity.mjs:66` | `timeout` 10→30 | 殺 | T2 |
| M37 | `antigravity-hook.mjs:131` | 子行程非零仍轉譯 | 殺 | T2 |
| M38 | `antigravity-hook.mjs:128` | 無逾時 | 殺 | T2（跑了 5.3 秒） |
| M41 | `harness.mjs:194` | `updateOnly` 恆假 | 殺 | e2e |
| M48 | `planner.mjs:82` | plain `install` 不認已登記項 | 存活 | **真缺口**：沒有對已登記項重跑 `install` 的用例 |

把 A 組結果併回前次口徑：原 41 個實質變異體累計殺 34（83%），前次是 22（54%）。門檻 ≥15 **未達**，差 3。三條現成的反向用例就能補齊：D4 懸空（連結目標改名後 `doctor` 應 FAIL「懸空」）、D4 漂移（連結改指別處）、已登記項重跑 `install`（應 `updated` 且 doctor 仍綠）。

**B 組——打在本輪新增或改寫的代碼上：26 個，殺 17、存活 9。**

殺掉的 17：R3 的包含性檢查與連結根檢查、R2 的未登記衝突預檢、R4 的「保留未登記檔」與 `.bak` 清理、R5 的漂移判定、R6 的組件名校驗與缺值守衛、R7 的 scope 分支、R8 的 `omitPaths`、R9 的 stderr 痕跡與逾時原因、R1 的三處排序、鎖檔「無變動不寫」、`update` 回空結果。

存活的 9：4 個是零測試的新安全行（N15）——`doctor` D1 越界回報（`doctor.mjs:56`）、copy→junction 的未登記檔預檢（`planner.mjs:109`）、連結目標存在預檢（`:106`）、R4 回滾還原（`:211`）；1 個是 R2 殘留的那個分支本身（`:146`）；其餘 4 個是等價體（`resolveInsideBase` 末段前綴檢查、junction 缺連結的提前返回、備份大小校驗、暫存 JSON 校驗——前者被前面的段檢查涵蓋，後三者沒有可達的失敗輸入）。

### 3.11 S6／S7

| 項 | 實測 | 判定 |
|---|---|---|
| S6：e2e 的 junction 目標 | `makeTempRepoCopy()`（`installer-e2e.test.mjs:36-41`）把三棵樹複製進 TEMP；跑完 TEMP 無 `inst-*` 殘留 | ✅ |
| S6：同提交的 `:204`／`:206` | 見 N2 | ❌ |
| S7①：HANDOFF 賬本行 | `HANDOFF.md:21` 有 ⏳ 行 | ✅（內容見 N7、N14） |
| S7②：CI `node --check` 含 `installer/` | `.github/workflows/health.yml:25` | ✅ |
| S7③：專案鎖檔入 `.gitignore` | `.gitignore:49` 命中 `.agents/.harness-lock.json`；已追蹤檔中無一匹配忽略規則 | ✅ |

## 4. 連動與回歸檢查

### 4.1 觸發鏈

| 鏈 | 核對 | 判定 |
|---|---|---|
| Antigravity → `plugins/memory-loop/hooks.json` → `node ./shims/antigravity-hook.mjs recall-memory` → `hooks/recall-memory.mjs` | 路徑與事件名未改；shim **內容**改了（R9），渲染時整檔複製 | ✅ |
| 已裝 shim ↔ 倉內 shim（實機） | 實機 `shims/antigravity-hook.mjs` 不含 `fail_open`，與倉內不逐位元組一致——修復任務紅線「不改真實 HOME 安裝態」的正常結果 | ⚠️ N7 |
| 實機 `diff` ↔ 實機 `update --dry-run`（皆唯讀） | `diff`：兩項 `in-sync`；`update --dry-run`：`memory-loop=would-update`、`jtstudio-code-review=unchanged` | ❌ N7 |
| `doctor` D2／D3／D4 訊息 → 修復指令 → `update` | user scope：照做可修（R5c）。project scope：落到 user 鎖、exit 0 `skipped`（R7c）。指令是相對路徑 `scripts/harness.mjs`，假設 cwd 是倉根；`doctor.mjs` 手寫了 8 處 `scripts/harness.mjs`，`:25` 另寫死 `antigravity` | ❌ N7 |
| `--only`／`--exclude` → `knownComponents`（`antigravity.mjs:110`）↔ `plan()` 的 `keep("…")`（`:147`、`:166`） | 現值一致；兩份真源、無對帳測試——`plan()` 加組件而漏改清單時，`--only <新組件>` 會靜默變成 exit 2 | ⚠️ N10 |
| 轉接器定位式（`antigravity.mjs:13`、`:15`）↔ 安裝布局（`:139-140`、`:158`） | 同一路徑寫了兩遍；前者是 cwd 相對字面量 | ⚠️ N9 |
| `isInstallDrifted` | `update` 與 `diff` 現在共用一份（修前 `diff` 自帶一份小寫化比較） | ✅；但 `diff` 不比 `renderedSha256`，渲染側變化看不見（N7） |
| CI：`health.yml`（ubuntu、Node 22） | `find` 含 `installer`；`node --test` 會帶到三份測試。本提交未推送，**這 4 筆的 CI 從未跑過** | 未驗證 |
| e2e `:204`／`:206` → 真 CLI → 默認 HOME | 守衛在則 exit 2；守衛回歸則真寫 | ❌ N2 |
| 降級技能 `memory-add`／`memory-loop` 的定位式 → `project.mjs` | user scope 可解析；project scope 從專案根可解析 | ✅／⚠️ N9 |
| ZCode 側鉤子、技能清單預算、子智能體分發源 | 本提交不觸碰 | 無涉 |

### 4.2 共享狀態

| 共享物 | 生產方 | 消費方 | 語義 | 判定 |
|---|---|---|---|---|
| `~/.agents/.zcode-harness-lock.json`、`<專案>/.agents/.harness-lock.json` | `planner.mjs`／`lockfile.mjs` | `doctor`／`diff`／`uninstall` | 新增 D1 越界檢查；專案鎖入忽略；條目結構仍不校驗（前次 S4） | ✅／⚠️ |
| `<config>/plugins/memory-loop/` | 安裝器 | Antigravity 自動發現 | 官方 `plugins.md`：`plugins/` 下任何含 `plugin.json` 的子目錄都是插件，按**目錄名**登記，多數預設啟用。`.tmp-`／`.bak-` 同層且帶有效 `plugin.json` 與同一條 `SessionStart` 命令 | ⚠️ N5 |
| `.shim-debug.log`（新） | shim | `hasUnownedFiles` → `update` 的分支選擇 | 一出現就讓後續 `update` 改走逐檔分支 | ⚠️ N16 |
| `HARNESS_SHIM_TIMEOUT_MS`／`HARNESS_SHIM_DEBUG`／`HARNESS_SHIM_LOG`（新） | shim | 無文件 | — | ⚠️ N16 |
| `plugins/memory-loop/hooks/lib/project.mjs` | 降級技能的定位式 | 技能執行 | 見 N9 | ⚠️ |
| CLI 的旗標語義 | `scripts/harness.mjs` | `doctor.mjs` 的提示字串 | 已漂移（N7） | ❌ |
| 倉內 `skills/jtstudio-code-review/` | 安裝器（junction 目標） | ZCode 分發源、Antigravity、git | 未改 | ✅ |
| `~/.agents/skills/jtstudio-code-review/references/` 9 份清單 | — | — | mtime 全為 `2026-08-21T00:36:53` | ✅ |
| ZCode 市場（`marketplace.json`、`plugins/`、`scripts/healthcheck.mjs`、`scripts/accept-plugin-update.mjs`、兩份 README、CONTRIBUTING、AGENTS.md、規格書） | — | — | 對基線差異為空；體檢 A 面 4/4 綠；`accept` PASS | ✅ |
| 同一寫法多份 | `samePath`（`planner.mjs:24`／`doctor.mjs:8`）；旗標表（`harness.mjs:14-24` 與 `:68-76`） | — | 逐字重複 | 觀察 |

### 4.3 驗證層級

| 層級 | 實作者 | 本輪 |
|---|---|---|
| 單元（T1、T2） | ✅ | ✅ 7/7 |
| 直調 CLI（T3 沙箱） | ✅ | ✅ 2/2 重跑，另 92 筆探針記錄（含對基線副本的 13 筆）、2 組故障注入 |
| 變異 | 未做 | ✅ 45 體 |
| 體檢／靜態 | accept、連結、忽略 | ✅ 重跑齊（含 `check-doc-budget.py`、`healthcheck`） |
| 安裝態（實機唯讀） | `doctor` PASS | ✅ `doctor`／`diff`／`update --dry-run`；9 份清單 mtime；已裝 shim 比對 |
| Linux CI（Node 22） | 未跑（未推送） | **未驗證**：本機兩個 WSL 發行版都沒有 Node，Docker 守護程序未啟動；未為此改動機器環境 |
| 新會話／真機宿主 | 未驗（賬本 ⏳） | **未驗證**；見 N7——開新會話前須先 `update`，否則跑的是沒有 R9 痕跡的舊 shim |

### 4.4 回歸與範圍

- **行為變更摘要（對基線 `7f45194`）**：① `--force`＋copy 對未登記目錄由「原地覆寫同名檔」變「整個目錄替換」（N1-a）；② 已登記條目的 copy 寫入由原地改為暫存＋整體切換，跳過表內的未登記檔因此會被刪（N1-b）；③ 未登記衝突與 copy→junction 的未登記檢查移到寫盤前；④ `update` 在裝態漂移或模式不同時重裝；⑤ `doctor` 依條目 scope 出計畫、新增 D1 越界回報、訊息帶修復指令、支援 `--fix-dry-run`；⑥ 取值旗標缺值與未知組件名 exit 2；⑦ shim 失敗路徑寫 stderr；⑧ 降級技能抬頭多一個 `scope=<scope>`；⑨ `hashDirectory` 遇目錄改記 `NOT_A_FILE`（`doctor` 不再因 owned 路徑是目錄而崩——前次 S2 的一半，順手做了）；⑩ 備份檔名改為 `.bak-YYYYMMDD-HHMMSS`；⑪ config-merge 的解析失敗訊息由「已損毀」改「無法解析」（前次 O9）。
- **重跑**（指令／時間／結果）：T1–T3 → 9/9，702.5 ms，12:30:44。全套單獨 → 180／179／1，12,265 ms，12:30:59–12:31:11。`accept-plugin-update` → PASS、exit 0，12:31:49–12:32:01。`check-md-links` → 96 個連結／39 檔、exit 0。`check-doc-budget.py --root .` → exit 0，12:32:16。`healthcheck` → exit 1、13 硬失敗，12:32:16–12:32:38：B 面 `project-guardrails` 12 處、`impeccable` 70 處；F 面 10 個技能；G 面同一條 CRLF——與前次 O1 相同，無一落在被審提交觸及的路徑；A 面 4/4 綠。
- **未動區域**：`marketplace.json`、`plugins/`、`skills/`、`subagents/`、`scripts/healthcheck.mjs`、`scripts/accept-plugin-update.mjs`、`scripts/check-md-links.mjs`、兩份 README、CONTRIBUTING、AGENTS.md、`package.json`、規格書、`.agents/history.md` 對基線差異皆為空。
- **範圍 creep**：兩類。做了任務書說「其餘 S 不做」裡的 S2 片段（⑨，無害）與 S5 相關的訊息措辭（⑪）；以及與任何 R 無關的註釋刪除（N12）。
- **倉庫衛生**：領先遠端 4 筆（均未推送）；已追蹤檔的未提交修改只有兩個技能文件（`.zcode/skills/plugin-update-acceptance/SKILL.md` 為前次審查留下、`.zcode/skills/regression-proof/SKILL.md` 含前次與本次的沉澱）；未追蹤 4 個任務檔加本報告。新增行秘密掃描（金鑰名、私鑰、權杖樣式）0 命中。提交內 18 檔按內容哈希無重複。

## 5. 建議與觀察

### 建議

- **N3 R2 的同類殘留**。`planner.mjs:146` 的 `ConflictError` 在寫盤迴圈內：已登記的 junction 被換成非空實體目錄時，前面的動作已落盤、鎖未寫（R2c–R2k）。修向點名的「目標可寫」預檢與「每項成功即落鎖」都沒做：第二項 I/O 失敗會留下未登記目錄，重跑被自己擋住、`uninstall` 看不到（R2f–R2h）——正是前次 R2 的症狀換了觸發條件。觸發條件比原情境窄（要 I/O 失敗或連結被換成實體目錄），所以評建議。修向：把 `:146` 那個條件併進預檢；每項成功後立即 `upsertEntry`＋寫鎖。
- **N4 逐檔分支不是交易**。`planner.mjs:179-194` 先刪陳舊檔、再逐檔 `rename`，沒有備份也沒有還原；中途失敗留半新半舊（R4c：`hooks.json` 新、`shims/` 舊）。兩面：整體切換做不到保留未登記檔，逐檔是現成的折衷；代價是 R4 想消除的「中途失敗」在這個分支還在。建議「先把未登記檔搬進暫存夾再整體切換」，與 N1 的修向合流。
- **N5 暫存夾與備份夾的位置**。`.tmp-<name>-<pid>-<ts>` 與 `.bak-<ts>-<pid>` 都在 `plugins/` 內且帶有效 `plugin.json`。依官方 `plugins.md`，宿主會把它們當成另外的插件（按目錄名、預設啟用），`.bak` 裡是同一條 `SessionStart` 命令——每個新會話注入兩次。`.bak` 的 `rmSync` 一旦失敗就永久留下（R4F-B：之後 `update` 成功也還在，`doctor` 不報）。實機宿主行為未驗。修向：暫存與備份放到 `plugins/` 之外（同卷 `rename` 仍是原子的），下次運行清掉同前綴的殘留，`doctor` 報出。
- **N6 R3 的中間目錄**。`resolveInsideBase` 是字串層的檢查，`base/hooks` 本身是 junction 時 `rmSync` 會刪到連結目標裡（R3d）。威脅模型與前次把 R3 降級時相同（要在安裝目錄裡有寫入權），評建議。修向：刪除前對每個祖先目錄做 `lstat`，境內任一層是連結即拒絕。
- **N7 `doctor` 的提示、`diff` 的口徑、與實機的落後**。三件事同一個根：CLI 的呼叫方式與「什麼算漂移」在 core 裡又手寫了一遍。① 專案條目的提示少了 `--scope project --root <專案>`，照做得到 exit 0 `skipped`（R7c）；② `diff` 只比 `sourceSha256` 與裝態，不看 `renderedSha256`，實機 `diff` 報 `in-sync` 而 `update --dry-run` 報 `would-update`；③ 實機已裝的 shim 是修前版，賬本 ⏳ 行的下一步沒寫「先 `update`」——不先更新就開新會話驗收，R9 的痕跡不會出現，驗收又不具鑑別力。修向：提示由 `harness.mjs` 導出的一個函數生成（帶上實際的 scope／root）；`diff` 複用 `update` 的 unchanged 條件；賬本行補「先 `update`」。依據：根 `AGENTS.md:24-25`「同一事實不要寫兩遍」。
- **N8 `allowedTopKeys` 相容別名**（`config-merge.mjs:41`）。模組沒有任何生產呼叫端，沒有要相容的對象；留著等於把前次 R8 的洞留給 Phase 2 的呼叫者。建議刪掉或改成拋錯。
- **N9 定位式**（`antigravity.mjs:11-16`）。兩條字面量各寫了一遍安裝布局，project 那條是 cwd 相對。從技能自身位置推導（`SKILL.md` 在 `<根>/plugins/memory-loop/skills/<名>/`）就不必知道 scope。
- **N10 `knownComponents`**（`antigravity.mjs:110`）。加一條對帳用例：`plan()` 產生的組件名集合必須等於 `knownComponents`。
- **N11 參數邊角**。`--only ","` 解析成空陣列後等同「全部」（`harness.mjs:71`、`:141`、`:143`）——`--only ""` 是 exit 2，`--only ","` 卻裝全部；`--fix-dry-run` 被所有子命令接受（規格 §3.1 只列給 `doctor`）。
- **N12 註釋**。本提交刪掉了轉接器擡頭的紅線註釋（「絕不碰 `~/.agents/skills/jtstudio-code-review/` 及其 9 份安裝態專有語言清單」）與「插件需渲染根目錄 hooks.json 與 shim，強制 copy」這類原因說明，另有三處同類（`antigravity.mjs` 抬頭對基線 `:2-3`、`:157`；shim 抬頭的設計原則；`fs-ops.mjs` 裡 `removeLinkOnly` 的 fallback 原因）。前次 S5 才指出「§3.2 未記錄強制 copy 原因」，現在代碼裡唯一那份也沒了。`planner.mjs:78` 的註釋則說得比行為多。
- **N13 測試的自我描述**。`installer-e2e.test.mjs:162` 寫「三種壞連結（缺失／漂移／懸空）」，正文只有缺失；`installer-core.test.mjs:135` 寫「M16/M17/M18」，只有 M18 會被殺——那個用例在 `rename` 之前就失敗，原檔從未被改，證明的是 `.tmp` 清除而不是還原。`:87`、`:105` 的 `.every()` 對空陣列恆真（第 6 步的 `find(…).status` 擋住了全空的情形）。
- **N14 HANDOFF**。Phase 1 的實作會話（`e7ab2c3`）與修復會話（`71cba29`）都沒有日誌段；新賬本行的來源段填 51，第 51 段講的是 12-30 的 junction 遷移，不含 Phase 1；⏳ 的驗證日期是建行當天；事項只列注入、陰性對照、`memory-add`，缺退出閘門②「`uninstall` 乾淨無殘留」（前次 S8 指出目前不乾淨）。
- **N15 零測試的新安全行**。B04（`doctor.mjs:56`）、B06（`planner.mjs:109`）、B08（`:106`）、B09（`:211`）。前三條各補一個情境用例即可；B09 需要故障注入（本輪 R4F-A 的做法可直接搬）。
- **N16 shim 的新旋鈕**。三個環境變數沒有任何文件；`.shim-debug.log` 落在插件根，`hasUnownedFiles` 把它當未登記檔，之後的 `update` 就走 N4 那條非交易式分支（R9e–R9g）。

### 觀察

- **O1 Linux／Node 22 層未驗證**：WSL 無 Node、Docker 守護程序未啟動，未為複審改動機器環境。讀碼未見 Node 22 不相容的語法（`structuredClone`、`cpSync`、`readdirSync` 皆可用）；POSIX 上 `createDirLink` 走 `symlink`，M05 在那裡才會 EEXIST。
- **O2 實機狀態**：`doctor` exit 0（D1／D2／D3／D6／D2／D4／D5／D5，0 硬失敗 0 警告）；鎖檔 2149 B、mtime `2026-12-31T03:21:41.243Z`；`plugins/` 下 6 個目錄，`memory-loop/` 無 `.tmp-`／`.bak-`／`.shim-debug.log`。
- **O3 既有失敗未變**：`subagents.test.mjs:50` 的 CRLF；體檢 13 項硬失敗。
- **O4 e2e 的專案 scope `doctor` 會讀實機檔**：`installer-e2e.test.mjs:212-216` 沒帶 `--home`，`checkContract` 讀真實的 `~/.gemini/config/config.json`（唯讀；該檔損毀的機器上這條會紅）。
- **O5 等價變異體**：`resolveInsideBase` 末段前綴檢查、junction 缺連結的提前返回、備份大小校驗、暫存 JSON 校驗——都沒有可達的失敗輸入或被前面的檢查涵蓋，存活不算缺口。
- **O6 重構的誤差**：19 個存活體是照前次報告的一句話描述重建的，位置與寫法不可能與原腳本逐字相同；每一體的變異內容都列在 3.10，Owner 可按表複核。M48 的原意最不確定（前次只寫「對已登記安裝重複安裝」），這裡取「plain `install` 不認已登記項」。
- **O7 賬本第 17 行的驗證實例**：「驗證子 agent 路由在新會話生效」——本輪即在新會話裡同一訊息並行派 `standards-reviewer`＋`spec-reviewer`，兩軸各自返回（Standards 7 條、Spec 12 項判定），沒有自己動手代替。
- **O8 工作樹與本次審查無關的未提交項**：`.zcode/skills/plugin-update-acceptance/SKILL.md` 與 3 份未追蹤的 push 報告，審查期間未變。

## 6. 併入結論與建議順序

**退回——先修 3 項應修再 push。**

這是一次收窄很多的退回：前次 10 項應修裡 5 項已乾淨修復，其餘 5 項的主幹都成立。三項應修合計改動不大：

1. **N1**（`planner.mjs`，約 15 行）：未登記目錄保留修前語義，或統一「未登記檔搬進暫存夾再切換」；`hasUnownedFiles` 改用不帶跳過表的遍歷；dry-run 與正式輸出都明說將刪什麼。這一改同時消掉 N4。
2. **N2**（`installer-e2e.test.mjs`，兩處各加兩個旗標）：`:204`、`:206` 補 `--home`／`--lock` 指到 `scratch`；`:87`、`:105` 補 `results.length === 2`。
3. **R10**（三條反向用例）：D4 懸空、D4 漂移、已登記項重跑 `install`——殺率到 15/19。順手把 `:162` 與 core `:135` 的註釋改成與實測一致。

隨手可帶走的：N3 把 `:146` 併進預檢（3 行）；N7 的③在賬本 ⏳ 行補「先 `update`」——不做這一步，新會話驗收測的是舊 shim。N5 建議在下一次動 `planner.mjs` 時一起處理，它決定 `.bak` 殘留會不會變成第二個 memory-loop。

複審範圍（下一次）：N1、N2、R10 的修法本身；N3／N4／N5 是否隨修；Linux CI 首跑結果（推送後看 `gh run list`）；以及 N7③ 之後的新會話鑑別性驗收。
