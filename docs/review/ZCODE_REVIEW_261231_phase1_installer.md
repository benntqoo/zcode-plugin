# zcode-plugin「Phase 1 單倉多 Harness 安裝器」審查（2026-12-31）

- **Project**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`，`main`；審查時 HEAD `e7ab2c3`，收尾時已前進到 `7f45194`——另一會話在審查期間提交的 docs(research)，不在審查範圍）
- **審查對象**：`e7ab2c3` feat(installer): implement Phase 1 multi-harness installer with Antigravity adapter（15 檔，+1710／−0，全部為新增；基準 `6284d95`）
- **對照文件**：規格 [MULTI_HARNESS_INSTALLER_SPEC](../MULTI_HARNESS_INSTALLER_SPEC.md)、調研 [multi-harness-installer](../research/multi-harness-installer.md)、任務檔 [261231_1118_phase1_installer](../../tasks/antigravity/261231_1118_phase1_installer.md)、實作者報告 [261231_1118_phase1_installer_report](../../tasks/antigravity/261231_1118_phase1_installer_report.md)、本次派工 [261231_1123_review_phase1](../../tasks/zcode/261231_1123_review_phase1.md)；無前次審查（首審）
- **審查方式**：讀全量 diff（15 檔逐行）、規格與調研全文、shim 所包裝的 ZCode 鉤子運行時（`plugins/memory-loop/hooks/`）、以及本機 Antigravity 2.43.1 內建官方文件 `hooks.md`／`plugins.md`（協議假設的一手依據）。主審之外同一訊息並行派 `standards-reviewer`＋`spec-reviewer` 兩軸，兩軸的發現逐條由主審復現後定級。重跑：T1–T3、`node --test tests/*.test.mjs`、`node scripts/healthcheck.mjs`、`node scripts/accept-plugin-update.mjs`、`git check-ignore -v`。實證：12 組沙箱探針（臨時 HOME，50 餘次 CLI 呼叫；文中 P1–P12 是探針腳本代號，原始輸出留在外部臨時目錄、收尾已清，關鍵數值已內嵌本報告）、43 個變異體（臨時副本）、實機唯讀量測（`doctor`／`diff`／已裝 shim 直調／檔案 mtime）。量測時間 2026-12-31 11:33 起（+0800），Node v24.15.0、Windows 10.0.26300。
- **操作紅線**：被審提交與其 15 檔未動、未 commit、未 push；收尾時 `main` 領先 `origin/main` 3 筆（`6284d95`、`e7ab2c3`，以及審查期間另一會話提交的 `7f45194`——3 個 docs／tasks 檔，不觸及任何被審路徑，`git diff e7ab2c3 HEAD -- <被審路徑>` 為空；均未推送）。未對真實 HOME 執行 `install`／`update`／`uninstall`；實機只跑唯讀的 `doctor`／`diff`／`list` 與檔案讀取。倉內新增檔案只有本報告（未追蹤）。收尾依常駐規則另動兩處，都不在被審提交內、也未提交：`.zcode/skills/regression-proof/SKILL.md`（依鐵律 1 併入本輪的沙箱探針與變異評分方法，工作樹修改）與 `.agents/memory/inbox/`（事實候選，gitignored）。沙箱在 `%TEMP%\zreview-*`，收尾已清（27 個目錄、7 條連結先解後刪，倉內真源完好）。
- **結論**：**退回——先修 10 項應修再 push**。阻擋 0、應修 10、建議 8、觀察 9。頭號安全路徑（owned-only 刪除、junction 安全移除、衝突 exit 3、D3 篡改偵測、鎖檔落盤）經變異證實有效，ZCode 市場與 9 份語言清單零觸碰屬實；但 10 項應修裡有 4 項是規格明定的安全機制未落實或順序做反（§5.2-3 暫存與原子切換、交易式衝突預檢、owned 路徑包含性、T3 的 `update` 回綠），另有 `--mode copy` 裝完即假告警、專案範圍裝出即指錯路徑。實機新會話注入屬已知待驗，不計缺陷，但 Phase 1 退出閘門②因此未達成（證據缺口評估見 3.9）。
- **本報告狀態**：未追蹤，待留存 commit

---

## 0. 總覽

一句話重述意圖：把 `zcode-plugin` 的插件與技能用一條零依賴 CLI 裝進 Antigravity，並以鎖檔、樹哈希、owned-only 卸載保證可確定性重現、可安全回退，同時不碰 ZCode 市場與本機專有檔案。

這次改動的安全性繫於一件事：**解除安裝只刪鎖檔登記的檔案，刪連結不傷真源**。前半在「安裝器自己產生的鎖檔」下以變異證實（M06／M07／M08／M11 全殺）；後半以探針證實 Node 24 的遞迴刪除不穿透 junction（P6-D）。被推翻的是隱含前提「鎖檔裡的路徑一定落在目標目錄內」（R3）。

### 0.1 派工重點結論

| # | 驗證項 | 判定 | 關鍵證據 |
|---|---|---|---|
| 1 | owned-only 卸載與 junction 安全刪除 | ⚠️ 部分 | 常規路徑 ✅（變異 M06／M07／M08／M11 殺；P6-D 真源完好）；但無包含性校驗可刪目標外檔案（R3）、exit 3 留下清不掉的孤兒（R2）、`--force` 遞迴刪使用者目錄（S1） |
| 2 | 設定合併四道閘回滾 | ⚠️ | 回滾分支實測可用（P9-B，原位元組還原）；閘①只到頂層鍵、全模組無生產呼叫者、回滾與閘③無測試（R8、R10） |
| 3 | 衝突 exit 3 | ❌ | 退出碼正確（變異 M01／M39 殺），但檢查在寫盤迴圈內：exit 3 時前項已落盤未登記，重跑被自己擋住、`uninstall` 清不掉（R2） |
| 4 | 鎖檔 hash 漂移 | ❌ | D3 抓得到篡改（M23 殺）；但 `hashDirectory` 與 `hashFileMap` 排序口徑不同，`--mode copy` 裝完即 D3 FAIL（R1）；plain `update` 對裝態漂移判 unchanged 不修（R5） |
| 5 | shim fail-open 與 protojson 轉譯 | ⚠️ | stdin 欄位、cwd 約定、timeout 單位、輸出形狀與官方文件逐項一致；實裝直調 84–100 ms 注入成功；但子鉤子崩潰、逾時、`PLUGIN_ROOT` 錯誤全被轉成成功的 `{}` 且無任何痕跡（R9） |
| 6 | 9 份語言清單零觸碰 | ✅ | 安裝器在 `~/.agents/` 下只有鎖檔一條寫入路徑；9 份 mtime 全為 2026-08-21T00:36:53Z，安裝時刻為 2026-12-31T03:21:41Z |
| 7 | ZCode 市場零破壞 | ✅ | 15 檔全新增；`marketplace.json`、`plugins/`、`scripts/healthcheck.mjs` 等差異為空；體檢 A 面 4/4 綠；`accept-plugin-update` PASS |
| 8 | 測試鑑別力（mutation／沙箱） | ❌ | 43 個變異體：殺 22、存活 20（19 實質＋1 等價）、1 無效；實質殺率 22/41＝54%；規格 §7 的 T3「改源測 D2」、T1「owned-only 差集」「回滾」無對應用例（R10） |
| 9 | 實機新會話注入 | ⚠️ 已知待驗 | 文件層與安裝態直調層已證實；宿主層未驗。現況下六種失敗長得一樣，驗收不具鑑別力（3.9） |

### 0.2 實作者聲明核對表

| # | 實作者聲明 | 判定 | 核對方法 |
|---|---|---|---|
| 1 | T1–T3 `8/8` 全過 | ✅ | 重跑 `node --test tests/installer-{core,adapters,e2e}.test.mjs`：8 測試／8 過／0 敗，652.96 ms，11:33:06 |
| 2 | 測試「涵蓋四道閘回滾」 | ❌ | 回滾分支 `installer/core/config-merge.mjs:85-93` 不被任何用例執行：把還原那一行刪掉，8/8 仍綠（變異 M16）。三個反向用例都在進入 `try` 之前就拋錯 |
| 3 | 全套 `178/179`，唯一失敗為既有 Windows CRLF | ✅ | 單獨重跑：179 測試／178 過／1 敗，12:01:14–12:01:25，與實作者數字一致；唯一失敗是 `tests/subagents.test.mjs:50`「仓库里的文件应当是 LF」（`subagents/implementer.md` 31 行 CRLF、mtime 12-28）。與體檢並發的那一輪是 180／178／2，多出的失敗是 `hook-fail-open` 的遙測污染（O2），多出的「測試」是它的檔案級 `after` 條目 |
| 4 | `accept-plugin-update.mjs` PASS、exit 0 | ✅ | 11:45:50–11:46:03 重跑：`== 插件更新验收: PASS ==`、exit 0 |
| 5 | `check-md-links`：90 個連結／37 檔 | ✅ | 體檢 H 面：「相對链接 90 个全部可达（37 个文件）」 |
| 6 | 新增檔 `git check-ignore -v` 無輸出 | ✅ | 15 檔逐查皆 exit 1（無輸出） |
| 7 | dry-run 計畫：memory-loop (copy)＋jtstudio-code-review (junction)＋兩條 DEGRADED | ✅（沙箱） | 沙箱重現同樣兩項與降級清單；未對真實 HOME 重跑 dry-run |
| 8 | 正式安裝 exit 0、兩項 installed | ✅（結果態） | 實機：已裝 11 檔與當前源渲染逐檔一致、無額外檔；鎖檔 2 條（copy／junction）；junction 指向倉內 `skills/jtstudio-code-review`。安裝動作本身未重跑 |
| 9 | `doctor` PASS：D1 2 條／D3 11 檔／D4 健康／D5 兩項／D6 兩條降級 | ✅ | 實機重跑完全一致：exit 0、8 條檢查、0 硬失敗 |
| 10 | shim 直調：`SHIM_EXIT=0`／`INJECT_STEPS=1`／`MSG_CHARS=4633`／`HAS_MEMORY=true` | ✅ | 以宿主形狀的 payload（cwd＝插件根、`PLUGIN_ROOT`＝插件目錄）重跑：exit 0、`injectSteps` 1、訊息 4633 字元、含 `[memory-loop] 本项目长期记忆`、100 ms |
| 11 | `references/` 11 檔，9 份語言清單零觸碰 | ✅ | 11 檔；9 份 mtime 2026-08-21T00:36:53Z；目錄 mtime 2026-12-30T18:05:20Z（兩份模板重鋪），均早於安裝 |
| 12 | P5：未更動亦未封存 `minimax-code-plugin` | ✅（限本提交） | 提交 15 檔無一涉及該倉；未檢視該倉自身狀態 |
| 13 | §三：新會話 `SessionStart` 注入、`memory-add` 寫 inbox 待驗 | ⚠️ 未驗證 | 實作者已明示未驗；本輪無法代驗（需 Owner 開新 Antigravity 會話） |
| 14 | `fs-ops.mjs`：「原子寫入、時間戳備份」 | ⚠️ 不完整 | `atomicWriteFile` 只用於鎖檔；插件的 11 個檔案不走它，是逐檔原地 `writeFileSync`（`installer/core/planner.mjs:101`，R4） |
| 15 | `planner.mjs`：「衝突保護 exit 3、owned-only 卸載」 | ✅（語義存在） | 兩種語義都在且被變異證實；exit 3 帶副作用（R2） |
| 16 | `config-merge.mjs`：「設定安全合併四道閘」 | ❌ | 閘①只比對頂層鍵：白名單 `hooks` 內的使用者兄弟條目被清空仍合併成功（P9-A）；模組無生產呼叫者 |
| 17 | ZCode 市場零破壞 | ✅ | 見 0.1 第 7 項 |
| 18 | hooks.json：具名 map、`type:"command"`、扁平 SessionStart | ✅ | 與官方 `hooks.md` 的檔案格式、事件結構表一致；D5 契約檢查同語義 |

18 條聲明：✅ 13、❌ 2、⚠️ 3。實作者報告沒有虛報已驗項目——待驗項明確標了未驗；問題出在報告沒聲稱的那一層：聲稱「涵蓋」的兩處（回滾、四道閘）測試或實作撐不住，以及規格 §5.2 的流程細節。

### 0.3 新發現表

| ID | 等級 | 摘要 | 來源 |
|---|---|---|---|
| R1 | 應修 | 兩種排序口徑使 `hashDirectory`≠`hashFileMap`：`--mode copy` 裝完 `doctor` 即 D3 FAIL，copy→junction 的 `update` 裸拋 EEXIST | 主審；Standards／Spec 軸同報 |
| R2 | 應修 | 衝突檢查在寫盤迴圈內：exit 3 留下已落盤未登記的前項，重跑自堵、`uninstall` 清不掉 | 主審；兩軸同報 |
| R3 | 應修 | `removeOwnedFiles` 無包含性校驗：鎖檔 `..` 條目可刪目標目錄外的檔案與同前綴兄弟目錄 | Standards 軸報（評阻擋），主審復現並降級 |
| R4 | 應修 | copy 模式逐檔原地直寫，無 `.tmp-<name>-<pid>` 暫存、無原子切換、無回滾（§5.2-3） | Spec 軸報（評阻擋），主審復現並降級 |
| R5 | 應修 | 裝態漂移時 plain `update` 判 unchanged；D3 訊息不給解法；T3 流程靠 `--force` | Spec 軸，主審復現 |
| R6 | 應修 | 未知組件名 exit 0；取值參數缺值吞掉其後旗標（含 `--dry-run`）；`doctor --fix-dry-run` 未實作 | 主審；兩軸同報 |
| R7 | 應修 | project scope：降級技能定位式寫死用戶級路徑，裝出即指錯；`doctor` 寫死 `scope:"user"`，project 條目無 D2 | Standards 軸，主審復現 |
| R8 | 應修 | config-merge 閘①只到頂層鍵（規格要求鍵路徑）；未接線；備份大小未驗證而註釋稱有 | 主審；Spec 軸同報 |
| R9 | 應修 | shim 把子鉤子崩潰、逾時、環境錯誤全轉成成功的 `{}` 且無任何痕跡，違反 CONTRIBUTING 鉤子輸出節 | Standards 軸，主審復現 |
| R10 | 應修 | 測試鑑別力 54%：update 語義、config-merge 閘③④、D2／D4 反向分支、shim 失敗處理全無用例；§7 矩陣缺項 | 主審（變異）；Spec 軸報（評阻擋） |
| S1 | 建議 | `--force`＋junction 模式遞迴刪除未登記的使用者目錄，無備份、dry-run 不預告 | 主審 |
| S2 | 建議 | `uninstall` 單檔失敗即中止且鎖檔不更新；`doctor` 遇 owned 路徑是目錄直接崩（裸堆疊、`--json` 無輸出） | 主審 |
| S3 | 建議 | 降級產物殘留 ZCode 用語：注入提示仍寫 `/memory-add`，技能寫 `/memory-loop`、`/skill-forge`、「GUI 更新」；「本文件不寫死任何目錄」與現況相反；`PLUGIN_ROOT` 覆蓋未校驗 | 主審 |
| S4 | 建議 | 鎖檔條目結構不校驗、並發無互斥、junction `update` 多餘重連、`list` 的 `installed` 語義、D1 缺檔 WARN 且短路 D5 | 主審 |
| S5 | 建議 | 規格對齊缺口：diff 缺「缺檔」「降級差異」、§3.2 未記錄強制 copy 原因、`core/ir.mjs` 未建、規格狀態行仍為 Draft | Spec 軸，主審核實 |
| S6 | 建議 | e2e 沙箱外溢：junction 目標是真源而非臨時副本；程序被殺會留下含 junction 的沙箱目錄 | 主審 |
| S7 | 建議 | 文件與收口：新 CLI 在 README／CONTRIBUTING／HANDOFF 零提及；待驗項未入賬本；CI 語法檢查未含 `installer/`；project 鎖檔未忽略 | 主審 |
| S8 | 建議 | 解除安裝殘留空父目錄與鎖檔，與退出閘門「乾淨無殘留」字面不符 | 主審 |
| O1–O9 | 觀察 | 見第 5 節 | — |

## 1. 阻擋

無。

兩軸各報了阻擋，主審復現後都降為應修，理由如下（不是否定發現，是定級）：

- **Standards 軸 → R3（owned 路徑無包含性校驗）**。降級理由：安裝器自己寫出的 `ownedFiles` 只來自轉接器（`walkRelativeFiles` 與字面量），正常流程不可能含 `..`；觸發條件是鎖檔被手改或外來；實測在這種情況下 `doctor` 會先報 D3 FAIL（exit 1），是唯一的事前緩衝；修法約三行。它是「破壞性操作少了一層縱深防禦」，不是現行功能對正常輸入做錯事。**若 Owner 把專案級鎖檔視為不可信輸入**（`.agents/` 入 git、跨機器克隆，且 `.gitignore` 沒有排除它），此項應升回阻擋。
- **Spec 軸 → R4（§5.2-3 暫存與原子切換全缺）**。降級理由：後果是「中途失敗留下半新半舊」，可由排除原因後的 `update --force` 收斂，無資料損失；§1.3 硬紅線②（宿主設定合併）由 `config-merge.mjs` 另行落實，不受此影響。屬規格流程步驟缺失。
- **Spec 軸 → R10（T3 D2、T1 回滾無測試）**。降級理由：程式的回滾分支本身實測可用（P9-B），缺的是測試與一句聲明；這讓 Phase 1 退出閘門①只算字面達成，但不構成「無法判斷工作成果」的阻擋。

## 2. 應修

### R1　雜湊排序口徑不一 → copy 模式假篡改告警

- **證據**：`installer/core/hash.mjs:34` 用預設 `sort()`（碼點序），`:54` 用 `localeCompare`；註釋（`:17`、`:51`）卻稱「已排序」「同口徑」。對 `skills/jtstudio-code-review` 的 3 個檔案，兩種順序分別是 `SKILL.md` 在前與在後，`hashDirectory`＝`744646f0…`、`hashFileMap`＝`eaf62ef6…`。最小對：`["SKILL.md","references/report-template.md"]`。
- **實測**（沙箱）：`install --mode copy --only jtstudio-code-review` → exit 0「installed」；緊接著 `doctor` → **exit 1、D3 FAIL「安裝態已漂移或被改動」**；`diff` → `install-drifted`。接著不帶 `--mode copy` 的 `update` → **exit 1、裸錯誤 `EEXIST: file already exists, symlink …`、`results: []`**（copy→junction 換模式：`planner.mjs:58-61` 既不刪舊目錄也不報衝突）。對照組：預設 junction 模式 `doctor` 全綠。
- **為什麼現在沒被發現**：memory-loop 的渲染檔名全是小寫，兩種排序恰好一致；T2 的 copy 用例（`tests/installer-adapters.test.mjs:51-64`）只斷言檔案存在，不比對雜湊。
- **情境**：規格 §3.2 明定 `--mode copy` 供「專案內入 git 或完全隔離」；使用者一裝就紅，`update` 不帶 force 修不了，帶 force 換模式又崩。
- **修向**：兩函式共用同一個比較器（建議都用預設 `sort()`，跨 locale 確定）；T2 copy 用例補一條 `hashFileMap(files) === hashDirectory(target, ownedFiles)`；換模式的 `update` 走「先移除舊形態」或 exit 3。

### R2　衝突檢查在寫盤迴圈內 → exit 3 留下清不掉的半成品

- **證據**：`installer/core/planner.mjs:23-42`——逐項處理，衝突檢查（`:39-42`）在每一項寫盤之前，而不是全部動作的 pre-flight；鎖檔在迴圈之後才寫（`:134-137`），拋錯即跳過。規格 §5.2-1 寫的是「Pre-flight（唯讀）… 衝突檢查 → 退出碼 3 停下」。
- **實測**（沙箱，預先放一個未登記的 `skills/jtstudio-code-review/USER-NOTES.md`）：`install` → exit 3（擋在技能項）；此時 **`plugins/memory-loop/` 已完整落盤、鎖檔不存在**。重跑 `install` → **exit 3，擋在 memory-loop 自己身上**。`uninstall` → exit 0、`results: []`、檔案仍在。`--dry-run` → exit 3，只報第一個衝突。
- **情境**：使用者照訊息「請確認」後刪掉衝突物再跑，會被安裝器自己的輸出擋住，只能 `--force`；期間 `doctor` 看不到這些檔案（鎖驅動），等於孤兒。
- **修向**：先對全部動作做完唯讀預檢（衝突、目標可寫、連結目標存在）再開始寫；或每項成功即落鎖。

### R3　`removeOwnedFiles` 無包含性校驗

- **證據**：`installer/core/fs-ops.mjs:98` 直接 `join(baseDir, ...rel.split("/"))`，`:101` 刪除，對 `rel` 不做任何檢查；`:105` 的目錄收集用字串 `startsWith`。呼叫端 `planner.mjs:91`（更新時清陳舊檔）與 `:174`（解除安裝）都把鎖檔內容原樣傳入。
- **實測**：直接呼叫 `removeOwnedFiles(base, ["hooks/a.mjs","../outside.txt"])` → `removed: 2`，base 外的 `outside.txt` 被刪。端到端：沙箱安裝後手改鎖檔追加 `../../../PRECIOUS.txt` → `doctor` 報 D3 FAIL（事前緩衝）→ `uninstall` → **exit 0、`removed: 12`、目標目錄外的檔案被刪**。另兩個切面：安裝根本身是 junction 時，「owned」檔案在連結目標內被刪、目標內空目錄被清；同前綴兄弟目錄 `memory-loop2` 內的檔案**與目錄本身**都被刪（`startsWith` 把 `…\memory-loop2` 當成境內）。
- **修向**：在 `removeOwnedFiles` 入口對每個 `rel` 做 `resolve(base, rel)` 必須落在 `resolve(base)` 之內的檢查（含分隔符邊界，不用 `startsWith` 裸前綴），拒絕即拋錯並在 `doctor` D1 報出；`targetPath` 本身是連結而條目是 copy 模式時拒絕。

### R4　copy 模式原地直寫，無暫存、無原子切換、無回滾

- **證據**：`installer/core/planner.mjs:96-102` 逐檔 `writeFileSync(abs, data)` 直寫目標；規格 §5.2-3 要求「先渲染至 `.tmp-<name>-<pid>`，驗證…JSON 皆可解析，計算 `renderedSha256`，再原子切換」。倉內已有 `atomicWriteFile`（`fs-ops.mjs:20-25`）但只用於鎖檔。
- **實測**（沙箱）：把 `hooks.json` 弄成舊內容、把 `plugin.json` 換成目錄使第 8 個檔案寫不進去 → `update --force` → **exit 1、`EISDIR`、`results: []`**；此時前面的檔案已被覆寫（半新半舊）、鎖檔未更新、沒有任何暫存目錄。接著 `doctor` 直接崩（見 S2）。排除原因再跑 `update --force` 可收斂，所以是應修而非阻擋。
- **修向**：寫入同目錄暫存夾 → 驗證 → `renameSync` 切換（Windows 上先 `rename` 舊目錄為 `.bak-<ts>` 再切新目錄，失敗即還原）；鎖檔在切換成功後寫。

### R5　裝態漂移時 plain `update` 不修復

- **證據**：`installer/core/planner.mjs:32` 的略過條件只比源哈希與渲染哈希，兩者在「安裝態被改」時都不變。
- **實測**（沙箱）：篡改 `plugin.json` → `doctor` exit 1、D3 FAIL「安裝態已漂移或被改動（ownedFiles 雜湊不符）」（訊息沒說怎麼修）→ `update`（不帶 force）→ **exit 0、`unchanged`「源與渲染雜湊皆已對齊」**、篡改仍在、`doctor` 仍 exit 1。e2e 第 6 步用的是 `update --force`（`tests/installer-e2e.test.mjs:116`），把這件事蓋住了；規格 §7 T3 寫的是「改裝態測 D3（紅）→ `update`（回復綠）」。
- **修向**：`updateOnly` 分支把「實際裝態哈希 ≠ 鎖檔 `renderedSha256`」也算作需重裝；D3 訊息附上解法。

### R6　CLI 參數契約

- **證據與實測**（沙箱，`scripts/harness.mjs:33-57`）：
  - `install --only no-such-component` → **exit 0、`results: []`**；`--exclude no-such-component` → exit 0 且**全部安裝**；`uninstall --only <錯字>` → exit 0。規格 §3.3：未知組件名 → exit 2。
  - `doctor --fix-dry-run` → exit 2「未知參數」。規格 §3.1 列為 doctor 參數，未實作。
  - 取值參數缺值不報錯：`--config-root --dry-run` 把 `--dry-run` 當成值 → **真的安裝**到 `<cwd>/--dry-run/plugins/memory-loop`（exit 0）；`--root --dry-run --scope project` 同樣真裝。`--harness` 作為最後一個參數時值為 `undefined`，`installer/adapters/index.mjs:7` 視同 `all`（讀碼，未實跑——那會寫進預設 HOME）。`--lock` 缺值 → exit 1（EISDIR，安全）。
- **修向**：取值參數缺值或值以 `--` 開頭 → exit 2；`--only`／`--exclude` 的名稱對照轉接器計畫，未知即 exit 2；補 `--fix-dry-run` 或在規格刪掉它。

### R7　project scope 裝出即指錯

- **證據**：`installer/adapters/antigravity.mjs:12-13` 的定位式寫死 `homedir()/.gemini/config/plugins/memory-loop/…`，`:126`、`:141`、`:202` 另有三處寫死同一個根。
- **實測**（沙箱）：`--scope project --root <專案>` 安裝成功，降級技能 `memory-add/SKILL.md` 的 `ML=` 指向**用戶級**路徑（不存在），實際檔案在**專案級** `<專案>/.agents/plugins/memory-loop/…`。技能正文寫「第一行取不到＝插件沒裝…停下報告」→ 兩個降級技能在 project scope 不可用。同一輪 `doctor --scope project` 的輸出**沒有任何 D2 行**：`installer/core/doctor.mjs:52` 寫死 `scope: "user"`，專案條目對不上計畫。鎖檔落在 `<專案>/.agents/.harness-lock.json`，內含絕對 `targetPath`。
- **規範依據**：CONTRIBUTING 第 186 行「鉤子裡不能寫死路徑」；根 AGENTS.md「同一事實不要寫兩遍」。
- **修向**：定位式由轉接器按實際 `baseRoot` 渲染，或改成從技能自身位置／環境變數推導；`runDoctor` 接收 `scope`；project scope 未經實機驗證前考慮 Phase 1 直接 exit 2。

### R8　config-merge 閘①只到頂層鍵、未接線、備份未驗證

- **證據與實測**（`installer/core/config-merge.mjs:24`、`:52-57`）：`allowedTopKeys: ["hooks"]` 下，`apply` 把使用者的 `hooks.PreToolUse` 清空、`hooks.SessionStart` 換掉 → **合併成功**（`changed: true`、無錯），兩段使用者資料消失。規格 §5.2-4①「只改白名單鍵路徑」、§4.2 的例子都是路徑（`plugins.<name>.enabled`），不是整個頂層鍵。
- **未接線**：全倉只有 `tests/installer-core.test.mjs` import 這個模組；`configPatches` 恆為 `[]`，`uninstall` 也沒有還原補丁的邏輯（`planner.mjs:142-182`）。Phase 1 不合併宿主設定是 P 拍板下的正確行為，所以目前無損害；但 Phase 2 的 ZCode `skills.metadataBudget` 與 Claude `hooks` 正是會踩這個洞的兩個白名單。
- **備份**：`fs-ops.mjs:27` 註釋「並確認備份存在」，`:37-38` 只 `copyFileSync` 就回傳，沒有存在性也沒有大小檢查（規格 §5.2-2「驗證備份大小大於 0」）；0 位元組來源會得到 0 位元組備份且被接受。備份檔名為 `.bak-20261231T034157Z`，規格寫 `.bak-<YYYYMMDD-HHMMSS>`。
- **修向**：白名單改為鍵路徑並對路徑以外的兄弟做 `deepStrictEqual`；`backupFile` 比對備份與來源大小；補上卸載還原；註釋改成與行為一致。

### R9　shim 把所有失敗轉成成功的 `{}`，不留痕跡

- **證據**：`installer/shims/antigravity-hook.mjs:117` 只在子鉤子 exit 0 時轉譯，其餘輸出 `{}`；`:119-121` 的 `catch` 同樣輸出 `{}` 後 `exit 0`；子行程的 stderr 被接收後丟棄。
- **實測**（沙箱已裝副本）：把 `hooks/recall-memory.mjs` 改成語法錯誤 → 直接執行它是 exit 1＋`SyntaxError`；經 shim → **exit 0、stdout `{}`、stderr 空**。`PLUGIN_ROOT` 指向不存在的目錄 → 同樣 exit 0、`{}`、無輸出。
- **規範依據**：CONTRIBUTING 第 180-184 行——兜底放行「遙測裡記成 fail_open 並帶錯誤摘要…不留這一筆就和『真放行』分不出來」，且「新寫的入口一律照 `session-entrypoints.mjs` 包上」。shim 是新入口，卻讓宿主日誌（官方文件：非零退出才會被記錄）與遙測兩邊都看不到。
- **後果**：直接卡住 Phase 1 退出閘門②——實機新會話若沒看到注入，「鉤子沒被呼叫／插件沒被載入／`node` 不在 PATH／payload 形狀不同／子鉤子崩潰」六種原因長得一樣（3.9）。
- **修向**：失敗路徑留一行可選的痕跡（如 `HARNESS_SHIM_DEBUG=1` 時寫 stderr 或附加到外掛目錄下的記錄檔），內容含原因與子行程 exit code／stderr 摘要；仍維持 stdout `{}`＋exit 0 的 fail-open。

### R10　測試鑑別力 54%，規格 §7 矩陣缺項

- **方法**：把 `installer/`、`scripts/`、`plugins/memory-loop/`、`skills/jtstudio-code-review/` 與三份測試複製到臨時目錄，逐個變異體改一處 → 跑三份測試 → 還原。基線與收尾各 8/8，證明副本還原且真倉未動。
- **結果**：43 個變異體，**殺 22、存活 20（19 實質＋1 等價）、無效 1**；實質殺率 22/41＝54%。
- **殺死的集中在標題級安全路徑**：衝突 exit 3（M01、M39）、owned-only 刪除（M07、M11）、junction 移除（M06）、鎖檔寫入與條目移除（M04、M08、M10、M28）、D3（M23）、備份（M14、M15）、CRLF 正規化（M19）、`hashFileMap` 比較器（M21）、轉接器結構（M29、M30、M33、M34、M50）、shim 轉譯（M35、M36）、doctor 退出碼（M40）。
- **存活的按分支類**：
  - update 語義整段無用例——陳舊檔清理（M02）、unchanged 略過（M03）、未安裝項不裝（M09）、對已登記安裝重複安裝（M48）、`updateOnly` 旗標（M41）。
  - config-merge 閘③④——回滾（M16）、重讀 `deepStrictEqual`（M17）、重讀後 `validate`（M18）。
  - doctor 反向分支——D2 源漂移（M22）、D4 懸空／目標漂移／連結缺失（M24、M25、M26）。
  - 其它——`atomicWriteFile` 不 rename（M13）、`schemaVersion` 檢查（M27）、`$ARGUMENTS` 替換（M31）、`timeout`（M32）、子行程非零仍轉譯（M37）、spawn 逾時（M38）。
  - 平台相關——junction 重裝不刪舊連結（M05）在本機存活（Windows 上 `symlinkSync` 壓過既有 junction 不報錯），POSIX 上應會 EEXIST。
- **對照規格 §7**：T3「改源測 D2（黃）」無用例；T3「update 回復綠」只在 `--force` 下成立（R5）；T1「`lockfile.mjs`（owned-only 差集）」無用例；T1「壞 JSON 回滾」測到的是「拒絕合併」，不是回滾；T1 hash 用例標題稱「跳過 .git/.mimosa」，夾具只建了 `.git`。
- **修向**：每類存活分支各補一條反向用例（D2 改源、D4 三種壞連結、stale 檔清理、三種 update 狀態、回滾分支用「第二次 validate 才失敗」逼進 catch、shim 子行程非零與逾時、錯誤 `schemaVersion`）；e2e 第 6 步改成不帶 `--force` 的 `update`（R5 修好後才會綠）。

## 3. 逐項檢查

### 3.1 owned-only 卸載與 junction 安全刪除

| 情境 | 實測 | 判定 |
|---|---|---|
| 常規 `uninstall`（copy 11 檔＋junction 1 條） | 11 檔刪、連結解除、倉內真源 `SKILL.md` 完好、未登記的 `user-private-note.txt` 保留（e2e 第 7 步，重跑綠） | ✅ |
| 把「刪光目錄下所有檔案」的變異放進 `removeOwnedFiles` | T1 與 e2e 同時紅（M11，6 過 2 敗） | ✅ 測得到 |
| 把 `removeLinkOnly` 換成遞迴 `rmSync` | 測試仍綠（M12）——在 Node 24 上等價：遞迴刪除不穿透 junction，真源檔與目錄都在（P6-D） | ✅ 行為安全 |
| exit 3 之後的孤兒 | `uninstall` exit 0、`results: []`、檔案仍在 | ❌ R2 |
| 鎖檔條目含 `..` | exit 0、`removed: 12`、目標外檔案被刪 | ❌ R3 |
| 安裝根本身是 junction | 連結目標內的檔案被刪、空目錄被清 | ❌ R3 |
| 同前綴兄弟目錄 | 兄弟目錄內檔案與目錄被刪 | ❌ R3 |
| owned 路徑被換成目錄 | `uninstall` exit 1「rm returned EISDIR」；排在它前面的 7 個檔案已刪、其餘留著；鎖檔仍有 1 條 | ⚠️ S2 |
| `--force`＋junction、目標是未登記實體目錄 | 目錄連同 `USER-NOTES.md` 遞迴刪除，無備份 | ⚠️ S1 |
| 重複 `uninstall` | 鎖檔已無條目時 exit 0、`results: []` | ✅ 冪等 |
| project scope 解除後殘留 | `.agents/` 下留 `.harness-lock.json`、空的 `plugins/`、空的 `skills/` | ⚠️ S8 |

### 3.2 設定合併四道閘與回滾

| 閘 | 規格 | 實測 | 判定 |
|---|---|---|---|
| ① 只改白名單鍵路徑 | §5.2-4① | 只比對頂層鍵；白名單鍵內的使用者資料可被清空且合併成功 | ❌ R8 |
| ② 寫至 `.tmp` | §5.2-4② | `config-merge.mjs:70-73` 同目錄 `.tmp.<pid>.<ms>` | ✅ |
| ③ 重讀並驗證 | §5.2-4③ | 重讀、未改區塊 `deepStrictEqual`、自訂 `validate` 俱在；無測試（M17、M18） | ⚠️ R10 |
| ④ 通過才 `rename`，失敗回滾 | §5.2-4④ | 回滾分支實測可用：強制寫後驗證失敗 → 原位元組還原、`.tmp` 清除、備份留存 | ✅（無測試，M16） |
| 寫前備份並驗證大小 | §5.2-2 | 有備份、無驗證；檔名格式與規格不同 | ⚠️ R8 |
| 接線 | §3.1 uninstall「還原 configPatchKeys」 | 無生產呼叫者、無還原邏輯 | ⚠️ R8 |
| 既有檔損毀／帶 BOM | — | 兩者都拒絕合併、原檔不動（fail-closed）；BOM 被報成「已損毀」 | ✅ 安全 |

### 3.3 衝突 exit 3

| 情境 | 實測 | 判定 |
|---|---|---|
| 未登記目標存在、無 `--force` | exit 3、訊息含路徑與「請確認或加 --force」 | ✅ |
| 把 exit 3 改成 1 / 關掉衝突檢查 | e2e 第 8 步紅（M39、M01） | ✅ 測得到 |
| 兩個動作、第二個衝突 | 第一個已落盤未登記 | ❌ R2 |
| `--dry-run` | exit 3（預檢性質，合理）；只報第一個衝突 | ✅ |
| `--force`＋copy | 既存未登記檔被同名檔覆寫，無備份 | ⚠️ S1 |
| `--force`＋junction | 未登記實體目錄遞迴刪除 | ⚠️ S1 |

### 3.4 鎖檔與雜湊漂移

| 檢查 | 實測 | 判定 |
|---|---|---|
| D1 鎖檔完整性 | 合法鎖 PASS；損毀 FAIL；缺檔 → WARN、exit 0 並短路其後所有檢查（規格表列 FAIL）；條目結構不校驗（M27） | ⚠️ S4 |
| D2 源漂移 | 碼在；無測試（M22）；project scope 整項不檢 | ❌ R7／R10 |
| D3 裝態篡改 | 篡改 `plugin.json` → FAIL、exit 1（實裝 11 檔逐檔一致時 PASS）；copy 技能假陽性；owned 路徑是目錄時 `doctor` 崩；目錄內多出的未登記檔不報 | ❌ R1；⚠️ S2 |
| D4 連結健康 | 陽性 PASS（實機 junction → 倉內 `skills/jtstudio-code-review`）；三個反向分支無測試 | ⚠️ R10 |
| D5 宿主契約 | `config.json` 合法、根目錄 `hooks.json` 形狀、shim 存在；未查 `config.json` 的 `plugins.<name>.enabled` | ✅ |
| D6 降級清單 | INFO 兩條 | ✅ |
| 鎖檔 schema | 寫出欄位與 §5.1 一致，另有 `updatedAt`、`linkTarget`；寫入經 `.tmp`＋`rename` | ✅ |
| CRLF | 文本檔正規化後再哈希，來源與安裝態同口徑（M19 殺） | ✅ |

### 3.5 shim fail-open 與 protojson 轉譯

一手依據：本機 Antigravity 2.43.1 內建 `agy-customizations/docs/hooks.md`（以下稱官方文件）。

| 官方文件 | shim 實作 | 判定 |
|---|---|---|
| 鉤子 cwd＝`hooks.json` 所在目錄；「refer to bundled files with a relative path」 | `command: "node ./shims/antigravity-hook.mjs recall-memory"` | ✅ |
| `timeout` 單位秒、預設 30 | `timeout: 10`；內層 spawn 逾時 8000 ms | ✅ |
| 插件鉤子取得 `PLUGIN_ROOT`／`PLUGIN_DATA` 環境變數 | `:102` 讀 `PLUGIN_ROOT`，缺省回落 `shimDir/..` | ✅（未校驗，S3） |
| stdin 共同欄位 `conversationId`／`workspacePaths`／`cwd`／`hookEventName` | `buildZcodePayload` 逐一對上；`cwd` 優先於 `workspacePaths[0]` | ✅ |
| `toolCall.{id,name,args}` | `:23-26` 映射到 `tool_name`／`tool_input` | ✅ |
| `SessionStart` 輸出 `injectSteps:[{systemMessage:{systemMessage}}]`，嚴格 protojson | `:42-56` 只輸出這一個鍵 | ✅ |
| `Stop` 用 `decision:"continue"`；`PreToolUse` 用 `deny/ask/force_ask/allow` | `:58-72` | ✅（僅單元，Phase 1 未接線） |
| 「非零退出、缺二進位、逾時…會被記錄並 fail-open」 | shim 把子行程失敗轉成 exit 0＋`{}`，宿主記錄不到 | ❌ R9 |
| ZCode 側契約 | `recall-memory.mjs:52` 讀 `hook_event_name`、`:54` 讀 `cwd`、`io.mjs:43-51` 輸出 `hookSpecificOutput.additionalContext`——shim 兩端都對上 | ✅ |
| 直調 | 沙箱 84 ms、實機 100 ms；`injectSteps` 1、含本倉記憶區塊 | ✅ |

### 3.6 9 份語言清單零觸碰

- 安裝器在 `~/.agents/` 下唯一的寫入路徑是鎖檔 `~/.agents/.zcode-harness-lock.json`（`installer/core/lockfile.mjs:9-13`）及其 `.tmp`；`~/.agents/skills/` 全倉無任何寫入。
- 實機：`~/.agents/skills/jtstudio-code-review/references/` 11 檔；9 份清單 `css/golang/java/javascript/kotlin-android/python/react-native/swift-ios/typescript.md` 的 mtime 全為 2026-08-21T00:36:53Z；安裝時刻（鎖檔與已裝檔 mtime）為 2026-12-31T03:21:41Z。
- `~/.agents/` 頂層只有 `.skill-lock.json`、`.zcode-harness-lock.json`、`skills/`——與 `npx skills` 的鎖檔並存且互不覆蓋（P2 拍板）。

### 3.7 ZCode 市場零破壞

- `git diff --stat 6284d95 e7ab2c3 -- marketplace.json plugins scripts/healthcheck.mjs scripts/accept-plugin-update.mjs package.json README.md README.en.md CONTRIBUTING.md .agents .github` 為空。
- 體檢 A 面 4 個插件三方對帳全綠；`accept-plugin-update` PASS。
- 體檢 13 項硬失敗全部落在未改動區域，見 O1。

### 3.8 測試鑑別力（變異／沙箱）

見 R10。沙箱面向：e2e 以 `--home`、`--config-root`、`--lock` 指到臨時目錄，鎖與插件都落在沙箱；但技能 junction 的目標是**真倉**的 `skills/jtstudio-code-review`（`tests/installer-e2e.test.mjs:71`、`:130`），不是臨時副本——安全性靠 `removeLinkOnly` 正確與 exit 處理常式的順序，而前者正是被測對象（S6）。

### 3.9 實機新會話（T4）證據缺口評估

屬已知待驗，不計缺陷；以下是缺口的形狀與收口建議。

**已證實（降低風險的事實）**

| 事實 | 層級 | 量測 |
|---|---|---|
| 已裝 11 檔與當前源渲染逐位一致、無額外檔 | 安裝態 | P12 |
| `hooks.json` 形狀、cwd 約定、timeout 單位、stdin 欄位、輸出形狀與官方文件一致 | 文件 | 3.5 |
| 已裝 shim 以宿主形狀 payload 直調成功 | 安裝態直調 | exit 0、`injectSteps` 1、4633 字元、100 ms |
| `node` 在系統 PATH（GUI 進程通常繼承系統 PATH，未實測宿主進程） | 環境 | 登錄檔 HKLM Path 含 `D:\Env\nodejs\`；`where node` → `D:\Env\nodejs\node.exe` |
| 插件落在自動發現根，與 5 個運作中的插件並列；`config.json` 的 `plugins` 圖沒有 `memory-loop` 條目（官方文件：無條目即按 `plugin.json`，預設啟用） | 環境 | `~/.gemini/config/plugins/` 6 個目錄；`config.json` 頂層鍵 `plugins/sidecars/userSettings` |

**未證實（只有新會話能回答）**

1. 宿主真的載入這個「不經市集、無 `installFrom`／`installProvenance`」的插件並執行其 `SessionStart` 鉤子。
2. 真實 `cmd /c` 進程裡 `node ./shims/…` 解析得到，stdout 被嚴格 protojson 接受。
3. 插件內 `skills/memory-add`、`skills/memory-loop` 與 junction 的 `jtstudio-code-review` 出現在 Available skills。
4. 注入文字進到模型上下文。

**為什麼現況下驗收不具鑑別力**：上表四個未證實項，任一失敗的表現都是「新會話裡沒有 `[memory-loop]` 區塊」，且因 R9 沒有任何記錄可查——與「鉤子跑了但專案沒有記憶」無法區分。

**建議的鑑別性驗收單**（R9 修完後做最好）

1. 開新會話前 `doctor --harness antigravity` 綠。
2. 在 `D:\Code\JTStudio\zcode-plugin` 開新 Antigravity 會話，請模型逐字複誦系統訊息裡 `[memory-loop] 本项目长期记忆` 區塊的第一條——必須是本倉 `MEMORY.md` 的內容（陽性證據）。
3. 陰性對照：暫時把 `~/.gemini/config/plugins/memory-loop/hooks.json` 改名再開一個新會話，不應注入——證明第 2 步的注入來自這個鉤子，而非工作區技能或規則。
4. 會話中請模型用 `memory-add` 技能寫一條候選，會後以 ZCode 安裝態的 `project.mjs pending` 應多一條。
5. 查宿主自己的鉤子記錄（官方文件：失敗會被記錄）。

**退出閘門結論**：①「T1–T3 全綠」字面達成（8/8），但對照 §7 矩陣缺項（R10）；②三項實機驗收未驗。Phase 1 尚未完工，本提交是中途檢查點。

## 4. 連動與回歸檢查

### 4.1 觸發鏈

| 鏈 | 核對 | 判定 |
|---|---|---|
| Antigravity → `~/.gemini/config/plugins/memory-loop/hooks.json` → `node ./shims/antigravity-hook.mjs recall-memory` → `hooks/recall-memory.mjs` → `hooks/lib/{io,project,store,memory-ops}.mjs` | 檔名與事件名對得上；6 個 `hooks/**` 檔全數複製、只排除 ZCode 的 `hooks/hooks.json`（M29 殺） | ✅ |
| ZCode 原始鉤子 `matcher: "startup\|resume\|clear\|compact"` | Antigravity 的 `SessionStart` 無 matcher、每個新會話觸發一次（官方文件） | ✅ 語義對應 |
| 轉接器 → `installer/shims/antigravity-hook.mjs`（渲染時讀取） | 複製而非 import，倉內 shim 改了要重裝才生效（`update` 可及） | ✅ |
| 降級命令 → 插件內 `skills/memory-add`、`skills/memory-loop` | 觸發詞靠 `description`；正文殘留不存在的斜槓命令 | ⚠️ S3 |
| `~/.gemini/config/skills/jtstudio-code-review`（junction）→ 倉內 `skills/jtstudio-code-review` | 與該目錄下既有的 60 個條目並列（調研報告稱其為 junction 形態，本輪未逐一查核） | ✅ |
| CI：`.github/workflows/health.yml`（ubuntu、Node 22） | `node --test tests/*.test.mjs` 會帶到三份新測試；`node --check` 的 `find` 只列 `plugins scripts tests`，不含 `installer`；本提交未推送，**CI 從未跑過** | ⚠️ O6／S7 |
| 子 agent 路由、技能清單預算 | 無涉（本提交不改 `subagents/`、不改任何 `SKILL.md`） | 無涉 |

### 4.2 共享狀態

| 共享物 | 生產方 | 消費方 | 語義 | 判定 |
|---|---|---|---|---|
| `~/.agents/.zcode-harness-lock.json` | `planner.mjs`／`lockfile.mjs` | `doctor`、`diff`、`uninstall` | 欄位一致、原子落盤；條目結構不校驗、無並發互斥 | ⚠️ S4 |
| `<repo>/.agents/.harness-lock.json`（project） | 同上 | 同上 | 含絕對 `targetPath`；`.agents/` 入 git、未忽略 | ⚠️ S7 |
| `~/.gemini/config/plugins/memory-loop/` | 安裝器 | Antigravity 宿主 | 11 個 owned 檔＋D3 只看 owned 檔 | ✅ |
| 倉內 `skills/jtstudio-code-review/` | 安裝器（junction 目標） | ZCode 分發源、Antigravity、git 工作樹 | 雙向可寫：Antigravity 側的修改直接落在工作樹 | ✅ 設計使然（O5） |
| `~/.gemini/config/config.json` | Antigravity | `doctor` D5 只讀 | 無寫入 | ✅ |
| `~/.zcode/hooks/plugin-telemetry.jsonl` | ZCode 鉤子 | 體檢 E 面 | Antigravity 側的鉤子沿用 `io.mjs:92` 的同一落點，來源宿主無法區分（讀碼） | ⚠️ O4 |
| `~/.agents/skills/jtstudio-code-review/`（ZCode 安裝態，11 檔） | 既有流程 | ZCode | 無觸碰 | ✅ |
| 同一寫法多份 | `isDirectEntry` 在 `scripts/harness.mjs:180-187`、`installer/shims/antigravity-hook.mjs:89-96`、`plugins/memory-loop/hooks/lib/project.mjs:299-305` 各一份；路徑相等判斷在 `doctor.mjs:8-9`（分平台）與 `planner.mjs:202`（恆小寫）語義不同 | — | 未共用 | ⚠️ S4 |

### 4.3 驗證層級

| 層級 | 實作者 | 本輪 |
|---|---|---|
| 單元（T1、T2） | ✅ | ✅ 7/7 |
| 直調 CLI（T3 沙箱） | ✅ | ✅ 1/1，另 9 組探針 |
| 體檢／靜態 | `accept` PASS、連結、忽略 | ✅ 重跑齊；變異 43 |
| 安裝態／產物 | shim 直調、`doctor` PASS | ✅ 逐檔比對渲染、實機 `doctor`／`diff`、shim 直調 |
| Linux CI（Node 22） | 未跑（未推送） | 未驗證 |
| 新會話／真機宿主 | 未驗（明示） | **未驗證**（3.9） |

### 4.4 回歸與範圍

- **重跑**（指令／時間／結果）：T1–T3 → 8/8，11:33:06，652.96 ms。全套單獨 → 179 測試／178 過／1 敗，12:01:14–12:01:25。全套與體檢並發 → 180／178／2，11:33:41–11:33:54，12,866 ms；`hook-fail-open` 單獨重跑 13/13。體檢 → exit 1、13 硬失敗，11:33:41–11:34:03。`accept-plugin-update` → PASS，11:45:50–11:46:03。報告與技能修改後 `check-md-links` → 96 個連結／39 檔、exit 0；`check-doc-budget.py --root .` → exit 0。
- **兩條失敗都不歸因本提交**：CRLF 那條的被測檔 `subagents/implementer.md` 不在提交範圍、mtime 早於提交、`tests/subagents.test.mjs` 不 import 任何新檔；遙測那條單獨跑綠、體檢 G 面的同一輪也綠。
- **未動區域**：`marketplace.json`、`plugins/`、`skills/`、`subagents/`、`scripts/healthcheck.mjs`、`scripts/accept-plugin-update.mjs`、`.github/`、`.agents/`、兩份 README、CONTRIBUTING、AGENTS.md 差異皆為空。
- **範圍 creep**：無。15 檔全在任務宣告的範圍內；`--home`／`--config-root`／`--lock` 三個規格外參數是為沙箱而加（Spec 軸指出），合理。
- **倉庫衛生**：審查時領先遠端 2 筆，收尾時 3 筆（多出的是另一會話的 `7f45194`）；已追蹤檔的未提交修改有兩個技能檔——`.zcode/skills/plugin-update-acceptance/SKILL.md`（前次審查留下，與本次無關）與 `.zcode/skills/regression-proof/SKILL.md`（本次收尾）；未追蹤 4 個任務檔。新增行秘密掃描（金鑰名、私鑰、權杖樣式）0 命中。提交內重複：無內容重複檔；程式碼層的重複見 4.2 末行。

## 5. 建議與觀察

### 建議

- **S1 `--force` 的破壞面沒有預告也沒有備份**。實測 `--force`＋junction 把未登記目錄連同使用者檔案遞迴刪除（`planner.mjs:60`），copy 則同名覆寫。這是 `--force` 的字面語義（§3.3「未給 `--force`」），但 dry-run 只印 `would-install`，不說既有目錄會被刪。兩面：刪除是唯一能保證 junction 落點乾淨的做法；代價是使用者按訊息建議加 `--force` 時可能丟自己的東西。建議 dry-run 與正式輸出都明說「將遞迴刪除既有目錄」，並在刪前 `rename` 成 `.bak-<ts>`。Node 24 的遞迴刪除不穿透 junction（P6-D），最壞情形有界。
- **S2 失敗路徑的收斂性**。`uninstall` 遇到單一檔案刪不掉就中止，鎖檔不更新，重跑還卡在同一處；`doctor` 遇到 owned 路徑是目錄就整個崩（`hash.mjs:42` 的 `readFileSync` 拋 EISDIR，`scripts/harness.mjs:88` 沒接），`--json` 模式 stdout 為空。Windows 上檔案被占用是常態，建議 `uninstall` 逐檔容錯、回報剩餘並保留條目；`doctor` 把雜湊階段的例外收斂成 D3 FAIL。
- **S3 降級產物的文字沒有跟著降級**。注入到每個會話的提示（`plugins/memory-loop/hooks/recall-memory.mjs:30-32`）寫「收尾时用 /memory-add」，降級技能正文寫 `/memory-loop`、`/skill-forge`、「要在 GUI 里更新插件」——這四樣在 Antigravity 都不存在；技能裡「本文件不寫死任何目錄」「從安裝註冊表取」兩句與現況相反。`PLUGIN_ROOT` 指錯時靜默輸出 `{}`（P10）。這些是「顯式降級」紅線的邊角：降級在安裝清單裡報了，但執行期的指引沒換。shim 可在 SessionStart 轉譯時把 `/memory-add` 改寫成技能名；定位式註釋改成實話。
- **S4 鎖檔與診斷的細節**（讀碼，未逐項實跑）：條目結構不校驗（D1 對缺欄位的鎖檔仍報 PASS，之後在別處以 `join(undefined…)` 崩）；兩個 `harness.mjs` 並發是讀改寫競態；junction 項目的 `update` 在源變動時會拆掉重連同一條連結；`list` 的 `installed` 只表示設定根目錄存在，不看鎖檔（P3 輸出可見）；D1 缺檔回 WARN 並短路，D5 就不跑了。
- **S5 規格與實作的對賬**：`diff` 缺「缺檔」「降級差異」兩個狀態（缺檔目前併入 `install-drifted`）；§3.2「忽略 junction 請求並記錄原因」只留了程式註釋；§2 的 `core/ir.mjs` 沒建，`plan()` 直接吃轉接器自產的動作物件；規格狀態行仍是「Draft…僅規格，未實作」。不是實作錯，是兩邊該擇一：補實作，或把規格改成 Phase 1 的實況。
- **S6 e2e 的 junction 指向真源**。測試程序被殺時 exit 處理常式不跑，`%TEMP%` 會留一個含 junction、指進真倉 `skills/` 的沙箱目錄。Node 24 不穿透（P6-D），且該目錄已入 git，所以後果有界；但讓被測對象自己的正確性來保護真源是循環論證。建議 e2e 也跑在臨時副本上（本輪變異腳本就是這麼做的，27 秒）。
- **S7 文件與收口**：`scripts/harness.mjs` 是新的使用者入口，兩份 README、CONTRIBUTING、HANDOFF、history 零提及；待驗的實機三項沒有入 `.agents/HANDOFF.md` 的賬本；CI 的 `node --check` 沒涵蓋 `installer/`；project 鎖檔含絕對路徑而 `.agents/` 入 git，建議加進 `.gitignore` 或改存專案相對路徑。
- **S8 殘留**：解除後留下空的 `skills/`、`plugins/` 父目錄與鎖檔本體（project scope 是三樣都在 `.agents/` 裡）。與退出閘門「`uninstall` 乾淨無殘留」字面不符，實質無害；要嘛清掉自己建過的空父目錄與空鎖檔，要嘛在驗收單寫明「殘留＝空目錄＋鎖檔」。

### 觀察

- **O1 體檢 13 項硬失敗都是既有狀態**：B 面 `project-guardrails` 12 處、`impeccable` 70 處（安裝快取對倉內源）；F 面 10 個技能（含 `jtstudio-code-review` 的 9 處「僅安裝態有」，正是那 9 份清單）；G 面同一條 CRLF。無一落在被審提交觸及的路徑。
- **O2 在活鉤子會話裡跑全套測試會假紅**：`tests/hook-fail-open.test.mjs` 的遙測哨兵量到生產檔在測試期間長了 101 位元組（`241946 !== 241845`）——本會話自己的鉤子與並發的體檢各寫了一筆。單獨重跑 13/13 綠。與[前次審查](ZCODE_REVIEW_261231_linkage.md)的 O2 同現象。
- **O3 Antigravity 側拿到的是倉內 3 檔版技能**：`SKILL.md` 兩側逐位一致（體檢 F 面沒有列出它），且全文未引用那 9 份清單，所以無斷鏈；差別只在 Antigravity 的 `references/` 少 9 個檔案。清單要不要回流倉內屬既有 F 面待辦，非本次引入。
- **O4 Antigravity 側鉤子沿寫 ZCode 的遙測檔**（`plugins/memory-loop/hooks/lib/io.mjs:92`，`PLUGIN_TELEMETRY` 未關時）。體檢 E 面會把 Antigravity 會話的觸發計入 `memory-loop`，且無法區分宿主。讀碼，未實測。
- **O5 junction 雙向可寫**：Antigravity 側對技能的修改直接落在真源工作樹。規格 §3.2 的預設模式如此，`--mode copy` 是隔離選項（但見 R1）。
- **O6 `hooks.json` 用 `type:"command"`＋字串**，與根 AGENTS.md「hooks 用 process＋args」的字面不同；官方文件寫明 Antigravity 只支援 `command`，指令裡沒有需要跳脫的字元，cwd 約定也由官方文件背書。Linux／Node 22 的 CI 層因未推送而未驗。
- **O7 並發那輪的測試總數是 180、單獨跑是 179**：多出的一條是 `hook-fail-open.test.mjs` 的檔案級 `after` 失敗條目（O2 的副產物），不是多了一個用例。
- **O8 工作樹有與本次審查無關的未提交項**：`.zcode/skills/plugin-update-acceptance/SKILL.md`（前次審查依鐵律 1 的修改）與 4 個未追蹤任務檔；審查期間另有 `7f45194` 入庫（見操作紅線）。
- **O9 BOM 開頭的設定檔被報成「已損毀」**（P9-D）：行為安全（拒絕合併、原檔不動），措辭不準。

## 6. 併入結論與建議順序

**退回——先修 10 項應修再 push。**

建議順序（按風險與依賴，前四項互不相依、可一批修完）：

1. **R3** 包含性校驗（`removeOwnedFiles`，約 5 行）——唯一的資料破壞面。
2. **R2** 衝突預檢提到全部動作之前——exit 3 才真的「停下且無副作用」。
3. **R1** 統一排序比較器＋T2 copy 用例比雜湊——copy 模式才可用。
4. **R6** 參數缺值與未知組件名報 exit 2——避免演練變真裝。
5. **R4＋R5** 暫存切換、`update` 認得裝態漂移——一起改 `planner.mjs` 的寫入路徑。
6. **R9** shim 失敗留痕——然後才做 3.9 的鑑別性驗收。
7. **R7** project scope 定位式與 `doctor` 的 scope；**R8** 閘①鍵路徑、備份驗證、註釋對齊（Phase 2 接線前必須完成）。
8. **R10** 按 R10 列的分支類補反向用例，e2e 第 6 步改回不帶 `--force`。

複審範圍：以上 10 項的修法本身、變異殺率（建議目標：R10 列出的 19 個實質存活體至少殺 15，由 Owner 定）、以及 3.9 的鑑別性驗收結果。S1–S8 不阻擋 push，建議隨手帶走 S6 與 S7 的賬本項。
