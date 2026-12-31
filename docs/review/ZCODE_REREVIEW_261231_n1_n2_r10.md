# zcode-plugin「N1／N2／R10 修復」複審（2026-12-31）

- **Project**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`，`main`；HEAD `2bb04d8`）
- **審查對象**：`2bb04d8` fix(installer): preserve unowned files on swap (N1), isolate e2e HOME (N2), and add R10 tests（7 檔，+533／−51；基線 `71cba29`）。代碼只動 3 檔：`installer/core/planner.mjs`（+61／−40）、`tests/installer-e2e.test.mjs`（+57／−10）、`tests/installer-core.test.mjs`（1／1）；其餘 4 檔是前次複審報告與任務檔
- **對照文件**：前次複審 [ZCODE_REREVIEW_261231_phase1_fix](ZCODE_REREVIEW_261231_phase1_fix.md) 第 2、6 節；規格 [MULTI_HARNESS_INSTALLER_SPEC](../MULTI_HARNESS_INSTALLER_SPEC.md) §1.2／§3.3／§5.2；修復任務 [261231_1349_fix_n1_n2_r10](../../tasks/antigravity/261231_1349_fix_n1_n2_r10.md)；實作者報告 [261231_1349_fix_n1_n2_r10_report](../../tasks/antigravity/261231_1349_fix_n1_n2_r10_report.md)；本次派工 [261231_1355_rereview_n1_n2_r10](../../tasks/zcode/261231_1355_rereview_n1_n2_r10.md)
- **審查方式**：只驗三項與連動，不重審全量。讀全量 diff、修後 `planner.mjs` 全文、三份測試全文、`doctor`／`lockfile`／`fs-ops`／`config-merge`／adapter／shim／`harness.mjs` 相關段、規格 §1.2／§3.3／§5.2／§7、前次複審全文。主審之外同一訊息並行派 `standards-reviewer`＋`spec-reviewer`，兩軸的發現逐條由主審復現後才定級。重跑：T1–T3、全套單測、`accept-plugin-update`、`check-md-links`、`healthcheck`、`git check-ignore`；實機只跑契約上唯讀的 `doctor`／`diff`／`update --dry-run`。實證都在隔離副本上（`%TEMP%\zreview-261231-n1n2\`，junction 不指真倉）：場景探針 91 筆（含探針修正後的重跑），其中 20 個情境同時打在基線 `71cba29` 的副本上做修前／修後對照、故障注入 5 組（含 1 組真實獨佔鎖）、N2 守衛變異 A/B 4 跑、變異 31 體（A 組 19、B 組 12）三輪結果一致。量測時間 2026-12-31 14:05–14:28（+0800），Node v24.15.0、Windows 10.0.26300。
- **操作紅線**：被審提交與其 7 檔未動、未 commit、未 push；`main` 領先 `origin/main` 5 筆（`6284d95`、`e7ab2c3`、`7f45194`、`71cba29`、`2bb04d8`，均未推送）。未對真實 HOME 執行任何寫入：所有寫入探針釘在沙箱 HOME（隔離旗標＋子進程 `USERPROFILE`／`HOME`），跑測試的進程另以哨兵 HOME 包住；收尾核對實機鎖檔 2149 B、mtime 仍為 `2026-12-31T03:21:41.243Z`，9 份語言清單的大小與 mtime 哈希和開工時一致（`2026-08-21T00:36:53`），`plugins/` 下無 `.tmp-`／`.bak-`，HOME 與倉根都沒有 `--dry-run/`。倉內新增只有本報告（未追蹤）。沙箱在 `%TEMP%\zreview-261231-n1n2\`：副本、沙箱 HOME 與 32 條連結收尾已清（先解後刪，無一指向真倉）；探針腳本 `lib.mjs`、`p1–p6.mjs` 與記錄 `probes.jsonl` 留在原處，下一輪複審可直接複用。收尾依常駐規則另動兩處，都不在被審提交內、也未提交：`.zcode/skills/regression-proof/SKILL.md`（更正 M05 的錯誤歸因、併入本輪四條方法，工作樹修改）與 `.agents/memory/inbox/`（兩條事實候選，gitignored）。
- **結論**：**可併入**。阻擋 0、應修 0、建議 7、觀察 12。三項應修的主幹都修好了，且有修前／修後對照為證：N1 的兩個洞不再刪使用者檔、N2 在守衛回歸下零洩漏、R10 實測 16/19 過門檻。不給應修的理由：修法帶進的三個行為變化都是窄情境、不丟資料（Q1、Q2 是安全失敗，Q6 是變慢）；N1-b 回歸斷言不鑑別（Q4）是測試質量問題，修法本身經獨立探針證實正確。
- **本報告狀態**：未追蹤，待留存 commit

---

## 0. 總覽

一句話重述意圖：把上次退回的三件事修掉——整目錄切換不再刪使用者未登記檔、e2e 不再以默認 HOME 呼叫真 CLI、變異殺率補到 15/19 以上。

這次改動的安全性繫於一件事：**copy 模式把目標目錄裡的未登記檔先複製進暫存夾，再做單次整目錄切換**。這個設計經故障注入證實有效（切換前失敗零觸碰、切換中失敗回滾），代價有三個：複製語義讓連結條目拋錯（Q1）、碰撞判定區分大小寫（Q2）、成本隨未登記檔數線性上升（Q6）。

### 0.1 逐項結論表

| ID | 判定 | 關鍵證據（皆實測） |
|---|---|---|
| N1 | ✅ 已修復（主幹）；修向附帶項「dry-run 與正式輸出明說」未做 → Q3 | 兩個洞都有修前／修後對照。N1-a：基線刪 `USER-NOTES.txt` 與 `node_modules/pkg/index.js`，HEAD 全留。N1-b（只放跳過表內檔）：基線刪 `.git/config`、`node_modules/pkg/index.js`，HEAD 留；改源與裝態漂移兩種觸發皆然。`hasUnownedFiles` 改無跳過表：copy→junction 預檢在目標 `node_modules/` 有檔時 exit 3 且零觸碰（基線先刪掉 3 個 owned 檔才 exit 3）。回滾與清理經注入證實 |
| N2 | ✅ 已修復 | 守衛變異 A/B：修後測試在哨兵 HOME 零洩漏、cwd 無 `--dry-run/`；同一變異打在修前測試上，哨兵 HOME 出現 `.agents/.zcode-harness-lock.json`、cwd 長出 `--dry-run/`。project scope 補 `--home`（前次 O4）。三處 `results.length === 2`（變異 C11 殺） |
| R10 | ✅ 達標 | A 組 16/19（門檻 ≥15；實作者報 15）。M24、M25、M48 被新用例殺；M05 也被 M48 用例連帶殺掉。`e2e:179` 與 core `:135` 的註釋已對齊實測 |
| N4 | ✅ 隨修消解 | 逐檔分支已刪。原情境（未登記檔＋`plugin.json` 是非空目錄）：基線 exit 1、半新半舊；HEAD exit 0、全一致 |
| N16 的後果 | ✅ 隨修消解 | `.shim-debug.log` 保留，`update` 回 `updated` 且仍走原子切換 |
| N3 | ⚠️ 未動，多了觸發面 | 兩動作中途失敗：第一動作已落盤、鎖未寫、`doctor` exit 0、`uninstall` 查不到（O4） |
| N5 | ⚠️ 未動 | `.bak-` 殘留內含有效 `plugin.json`，後續 `update` 成功也不清、`doctor` 不報；現在還多含使用者未登記檔的副本 |
| N7②③、N14 | ⚠️ 未動 | 實機 `diff` 報 `in-sync`、`update --dry-run` 報 `would-update`；賬本 ⏳ 行仍無「先 `update`」 |
| N6、N8–N13、N15 | 未做（任務書：建議項不做） | — |

### 0.2 實作者聲明核對表

| # | 實作者聲明 | 判定 | 核對方法 |
|---|---|---|---|
| 1 | T1–T3 `9/9` | ✅ | 重跑 9 測試／9 過／0 敗，706.5 ms，14:22:19 |
| 2 | 全套 `179/180`，唯一失敗為既有 CRLF `not ok 170` | ✅ | 180／179／1，11,828 ms，14:22:32–44；失敗在 `tests/subagents.test.mjs` |
| 3 | `accept-plugin-update` PASS、exit 0 | ✅ | PASS、exit 0，14:22:44–56 |
| 4 | 實機唯讀 `doctor` PASS；未動真實 HOME；9 份清單零觸碰 | ✅ | `doctor` exit 0、8 條檢查、0 硬失敗；鎖檔 mtime `2026-12-31T03:21:41.243Z`；9 份清單 mtime `2026-08-21T00:36:53` |
| 5 | 連結 101／40 檔；`git check-ignore -v` 無輸出 | ✅ | 101 個連結／40 檔、exit 0；7 檔逐查皆無輸出；`git ls-files -ci --exclude-standard` 為空 |
| 6 | N1：無跳過表遍歷、`hasUnownedFiles` 改用之、未登記檔搬進暫存夾再單次原子切換 | ✅ | 讀碼（`planner.mjs:64-86`、`:206-229`）＋A/B 探針＋故障注入 |
| 7 | N1-b「回歸斷言」 | ⚠️ 斷言在，但不鑑別 | 新測試對舊碼跑：`:176-177` 綠，紅在 `:218`（N1-a）。見 Q4 |
| 8 | N2：兩處補 `--home`／`--lock`／`cwd`／`env`；project scope 補 `--home`；兩處 `results.length === 2` | ✅ | 讀碼＋守衛變異 A/B；長度斷言實為三處（`e2e:87`、`:106`、`:113`） |
| 9 | R10：三條反向用例，殺率 15/19；兩處註釋對齊 | ✅（實測 16/19） | 31 體變異三輪一致；M24→`e2e:195`、M25→`e2e:190`、M48→`e2e:105` |
| 10 | 建議項未做 | ✅ | N4、N16 的後果隨修消解，屬正向副作用 |

10 條：✅ 8、✅ 附註 1、⚠️ 1。驗證類聲明（1–5）全部屬實；唯一的 ⚠️ 是「斷言存在，但對修前代碼也是綠的」。

### 0.3 新發現表

| ID | 等級 | 摘要 |
|---|---|---|
| Q1 | 建議 | 目標目錄內有未登記的 junction 時，`update`／`install` 一律 exit 1（修復引入；安全失敗） |
| Q2 | 建議 | 只差大小寫的碰撞不收斂：使用者內容佔住計畫路徑，`doctor` 常紅，plain `update` 每次回 `updated` 卻修不好（修復引入） |
| Q3 | 建議 | 與計畫路徑碰撞的未登記檔仍被靜默覆寫；已登記項不帶 `--force` 也覆寫，不回 exit 3；dry-run 與正式輸出都不提（既有行為；N1 修向的附帶項未做） |
| Q4 | 建議 | N1-b 回歸斷言的夾具同時放了不在跳過表的檔，對修前代碼也是綠的 |
| Q5 | 建議 | 新代碼的測試缺口：B 組 12 體存活 6（碰撞排除、前綴碰撞、回滾還原、預檢無跳過表、失敗清暫存；1 體在 Node 24 等價） |
| Q6 | 建議 | 改源的 `update` 整份複製未登記樹：2000 檔時 79 ms → 4052 ms |
| Q7 | 建議 | 註釋與行為不符兩處；兩個 walker 重複；搬運段四層巢狀 |
| O1 | 觀察 | 空的未登記目錄不隨檔搬運，切換後消失（無檔案內容損失） |
| O2 | 觀察 | `--force` 兩種語義：copy 分支保留未登記檔；copy→junction 分支整目錄刪（訊息有明說） |
| O3 | 觀察 | copy→junction 遇「只有空的未登記目錄」：exit 3，但 owned 檔已刪（基線相同；N3 的既有觸發面） |
| O4 | 觀察 | N3 的新觸發面：第二動作因連結而失敗時，第一動作已落盤而鎖未寫（基線同情境 exit 0，但未登記目錄被整個替換） |
| O5 | 觀察 | N5 原樣，`.bak-` 現在多含使用者未登記檔的副本 |
| O6 | 觀察 | Linux／Node 22 層未驗證：5 筆未推送；本機 WSL 三個發行版都沒有 Node、Docker 未啟動；`gh` 不在本 shell 的 PATH |
| O7 | 觀察 | 檔案型 symlink 本機不可建（EPERM），Q1 的 symlink 變體未驗證 |
| O8 | 觀察 | Node 24 上 `cpSync` 會自建父目錄，`planner.mjs:216` 的顯式 `mkdirSync` 冗餘；Node 22 未驗證 |
| O9 | 觀察 | 既有失敗未變：`not ok 170`（CRLF）；體檢 FAIL 13 |
| O10 | 觀察 | N7②③、N14 原樣：賬本 ⏳ 行未補「先 `update`」，照現況開新會話驗收測到的是舊 shim |
| O11 | 觀察 | 子 agent 路由在本會話生效：同一訊息並行派兩軸，各自回報（Standards 4 條、Spec 3 段） |
| O12 | 觀察 | 提交把前次複審報告與任務檔和代碼併在一筆（任務書「複審報告一併commit」）；主題為英文，與本系列前 4 筆一致 |

### 0.4 修前／修後對照

同一組探針分別打在 `71cba29` 與 `2bb04d8` 的隔離副本上。基線一欄證明前次 N1 的每一項都可復現，也證明探針量得到差別。

| 情境 | 基線 `71cba29` | 本提交 `2bb04d8` |
|---|---|---|
| N1-a：未登記目錄＋`--force` | exit 0；`USER-NOTES.txt`、`node_modules/pkg/index.js` **被刪** | exit 0；兩檔保留，`hooks.json` 為渲染內容，`doctor` exit 0 |
| N1-b：只放跳過表內未登記檔，改源後 plain `update` | `updated`；`.git/config`、`node_modules/pkg/index.js` **被刪** | `updated`；兩檔保留 |
| 同上，由裝態漂移觸發 | 兩檔被刪 | 兩檔保留 |
| 未登記檔＋`plugin.json` 是非空目錄，plain `update` | exit 1；`plugin.json` 仍是目錄，新檔已落一半 | exit 0；全一致，`doctor` exit 0 |
| copy→junction，目標 `node_modules/` 內有未登記檔 | exit 3，但 3 個 owned 檔**已刪**（4→1 檔），`doctor` exit 1 | exit 3，零觸碰（4 檔），`doctor` exit 0 |
| 目標內有未登記 junction（`hooks/linked-dir`） | exit 0、`updated`，junction 保留 | **exit 1**，目標完好（Q1） |
| 目標內有懸空 junction | exit 1，且留下 `.tmp-` 殘留 | exit 1，無殘留 |
| 只差大小寫的碰撞（`Hooks.json` 對 `hooks.json`）＋`--force` | 整目錄替換，渲染內容勝 | **使用者內容佔住計畫路徑**，`doctor` exit 1（Q2） |
| 已登記項，使用者自建檔與新版新增路徑同名，plain `update` | 靜默覆寫 | 靜默覆寫（同基線，Q3） |
| 2000 個未登記檔，改源後 `update` | 299 ms，2000 檔全刪 | 4052 ms，2000 檔全留（Q6） |
| 兩動作皆 copy，第二個的未登記目錄裡有 junction | exit 0、兩項登記，未登記目錄被整個替換 | exit 1，第一動作已落盤而鎖未寫（O4） |

## 1. 阻擋

無。

## 2. 應修

無。

Q3 若被 Owner 認定為硬紅線，可升應修：已登記項不帶 `--force` 的 plain `update` 會覆寫使用者的同名未登記檔，與規格 §1.2「不覆蓋」、§3.3「同名衝突檔且未給 `--force` → exit 3」對不上。不升的理由：這是基線 `71cba29` 就有的行為（更早的提交未另量），不是這次引入的；觸發要使用者的自建檔恰好與新版開始出貨的路徑同名。

## 3. 逐項檢查

### 3.1 N1　整目錄切換不刪未登記檔

**證據**：`planner.mjs:64-78` 新增 `walkAllEntriesNoSkip`（不帶跳過表、`lstatSync` 不穿透連結）；`:80-86` `hasUnownedFiles` 改用之；`:88-95` 新增 `collidesWithPlannedFile`；`:206-219` 在切換前把未登記檔 `cpSync` 進暫存夾（排除與新計畫檔案路徑碰撞者）；`:221-229` 單次整目錄切換；`:230-236` 回滾。逐檔分支（前次 `:179-195`）已刪。

| 情境 | HEAD 實測 | 判定 |
|---|---|---|
| N1-a／N1-b 兩個原洞 | 見 0.4 | ✅ |
| 根目錄、`notes/`、`hooks/`、`shims/`、`skills/` 內的未登記檔 | 全部保留，`doctor` exit 0 | ✅ |
| 深層路徑、含空格與括號的檔名 | 保留 | ✅ |
| 只增未登記檔、不改源 → plain `update` | `unchanged`，不切換，未登記檔 mtime 不變 | ✅ |
| 已登記項重跑 plain `install`（未登記檔在場） | `updated`，保留，`doctor` exit 0 | ✅ |
| 保留後 `uninstall` | owned 檔刪、未登記檔留 | ✅ |
| 未登記目錄內使用者自建 `hooks.json`＋`--force` | 不帶 `--force` exit 3；帶則渲染內容勝、其餘檔保留 | ✅ |
| 使用者是目錄、計畫是檔案（`hooks.json/`）；反之（`hooks` 是檔案） | 渲染內容勝，其餘檔保留 | ✅ |
| `.shim-debug.log` 在場 | 保留，`update` 回 `updated` | ✅ N16 後果消解 |
| 複製未登記檔中途失敗（4 檔複製到第 3 個拋錯） | exit 1；目標分毫未動、無殘留、鎖 mtime 不變、`doctor` exit 0；排除後 `updated` | ✅ |
| 舊目錄已搬成 `.bak` 後，暫存→目標 `rename` 拋錯 | exit 1；舊目錄連同未登記檔還原、無殘留；排除後 `updated` | ✅ 回滾 |
| 真實觸發：另一進程獨佔開啟一個未登記檔 | exit 1，`EBUSY: resource busy or locked, copyfile …`；目標未動；釋放後 `updated` | ✅ 安全失敗 |
| 切換成功後 `.bak` 的 `rmSync` 拋錯 | exit 1；新內容就位；`.bak-` 殘留且含有效 `plugin.json`；之後 `update` 成功也不清、`doctor` exit 0 | ⚠️ N5 |
| 目標內有未登記 junction（活的或懸空） | exit 1；目標完好 | ⚠️ Q1 |
| 只差大小寫的碰撞 | 不收斂 | ⚠️ Q2 |
| 碰撞路徑的未登記檔 | 靜默覆寫 | ⚠️ Q3 |
| 空的未登記目錄 | 切換後消失 | 觀察 O1 |

**N1-b 回歸斷言的鑑別力（Q4）**：把新測試拿到舊代碼（`71cba29`）上跑，8/9，唯一的紅在 `tests/installer-e2e.test.mjs:218:10`（N1-a 的斷言）。也就是說 `:176-177` 兩條 N1-b 斷言在修前代碼上是綠的。原因在夾具（`:164-171`）：它同時放了不在跳過表的 `user-private-note.txt`，舊碼的 `hasUnownedFiles` 看得見這個檔，於是走逐檔分支，什麼都不刪。我的第一版探針犯了同樣的錯，量出「基線也保留」，改成只放跳過表內的檔後才復現（0.4 第二、三行）。

這兩條斷言並非全無鑑別力：在現在的代碼結構下，把 `node_modules`／`.git` 加回跳過表（C01）或只搬頂層檔（C16）都會被 `:176` 殺。它們釘不住的是「依某種 `hasUnownedFiles` 分兩支走」的回歸——那正是原始缺陷的形態。

Standards 軸把這一條評為對 `regression-proof` §2b、§3 的硬違規。主審讀了技能原文後判為建議：§3「新測試對舊代碼必須紅」在文件級是滿足的；被違反的是 §2b「夾具裡只留被測的那一個原因」，影響限於兩條斷言。

### 3.2 N2　e2e 不以默認 HOME 呼叫真 CLI

**證據**：`tests/installer-e2e.test.mjs:242-254` 兩處 `spawnSync` 補 `--home fakeHome --lock fakeLock`、`cwd: scratch`、隔離 `env`（`HOME`／`USERPROFILE`）；`:259` project scope 補 `--home fakeHome`；`:87`、`:106`、`:113` 三處 `results.length === 2`。

**鑑別方法**：把 R6 的缺值守衛變異掉（讓緊接的 `--dry-run` 被當成 `--config-root` 的值），同一變異分別打在修前與修後的測試副本上，測試進程的 `HOME`／`USERPROFILE` 指向空的哨兵目錄。

| 測試版本 | 守衛 | 結果 | 哨兵 HOME | cwd |
|---|---|---|---|---|
| HEAD | 完好 | 9/9，703 ms | 空 | 無 `--dry-run/` |
| HEAD | 變異 | 8/9，693 ms（如預期轉紅） | **空** | **無 `--dry-run/`** |
| 基線 `71cba29` | 完好 | 9/9，640 ms | 空 | 無 `--dry-run/` |
| 基線 `71cba29` | 變異 | 8/9，636 ms | **`.agents/.zcode-harness-lock.json`** | **有 `--dry-run/`** |

同一個失敗機制，修前會寫 HOME 鎖檔並在 cwd 建出安裝目錄，修後兩處皆無。✅ 已修復。

三處長度斷言有牙：把 copy 動作的結果 push 拿掉（C11），兩個測試都紅（`e2e:106`、`e2e:239`）。

### 3.3 R10　變異殺率

**方法**：把 `installer/`、`scripts/harness.mjs`、`plugins/memory-loop/`、`skills/jtstudio-code-review/` 與三份測試複製到 TEMP 副本，逐個變異體改一處（搜尋串必須恰好出現一次，否則記 INVALID）→ 跑三份測試 → 還原。測試進程釘哨兵 HOME。基線與收尾各 9/9，8 個被改過的檔案收尾時與真倉逐位元組一致；三輪結果相同，全程每輪約 25 秒。

**A 組——前次 19 個存活體：殺 16、存活 3（84%）。門檻 ≥15，達標。**

| 體 | 位置 | 變異 | 結果 | 殺手／說明 |
|---|---|---|---|---|
| M02 | `planner.mjs:209-211` | 陳舊 owned 檔也搬進暫存夾 | 殺 | `e2e:174` |
| M03 | `:114-124` | 永不回 `unchanged` | 殺 | `e2e:114` |
| M05 | `:163-164` | 重裝不刪舊連結 | 殺 | `e2e:105`（M48 用例；見下方更正） |
| M09 | `:109` | `update` 也裝未裝項 | 殺 | `e2e:88` |
| M13 | `fs-ops.mjs:25` | `copy`＋`unlink` 取代 `rename` | 存活 | 需故障注入：終態相同，差別只在原子性 |
| M16 | `config-merge.mjs:100` | 刪掉「從備份還原」那一行 | 存活 | 實效死碼（前次已析） |
| M17 | `config-merge.mjs:88-92` | 關掉重讀後的 `deepStrictEqual` | 存活 | 需故障注入 |
| M18 | `config-merge.mjs:93` | 關掉重讀後的 `validate` | 殺 | core `:137` |
| M22 | `doctor.mjs:64` | D2 不報 | 殺 | `e2e:159` |
| M24 | `doctor.mjs:78` | 懸空連結不報 | 殺 | `e2e:195`（**新用例**） |
| M25 | `doctor.mjs:80` | 連結目標漂移不報 | 殺 | `e2e:190`（**新用例**） |
| M26 | `doctor.mjs:73` | 連結缺失不報 | 殺 | `e2e:183` |
| M27 | `lockfile.mjs:32` | 不查 `schemaVersion` | 殺 | core `:89` |
| M31 | `antigravity.mjs:29` | 不替換 `$ARGUMENTS` | 殺 | adapters `:50` |
| M32 | `antigravity.mjs:66` | `timeout` 10→30 | 殺 | adapters `:58` |
| M37 | `antigravity-hook.mjs:131` | 子行程非零仍轉譯 | 殺 | adapters `:139` |
| M38 | `antigravity-hook.mjs:128` | 無逾時 | 殺 | adapters `:158`（跑了 5.3 秒） |
| M41 | `harness.mjs:194` | `updateOnly` 恆假 | 殺 | `e2e:88` |
| M48 | `planner.mjs:107` | plain `install` 不認已登記項 | 殺 | `e2e:105`（**新用例**） |

**更正前次報告**：前次把 M05 的存活歸為「平台等價：Windows 上 `symlinkSync` 壓過既有 junction 不報錯」。這個歸因是錯的。本機實測：對已存在的 junction 再調 `createDirLink`（底層 `symlinkSync(…, "junction")`）拋 `EEXIST`。M05 前次存活的真實原因是沒有用例在既有連結上重建；這次是被 M48 用例殺的，與平台無關。`regression-proof` 技能 §3d 記著同一句錯話，收尾時已改。

**B 組——打在這次新增的代碼上：12 體，殺 6、存活 6。**

| 體 | 位置 | 變異 | 結果 | 說明 |
|---|---|---|---|---|
| C01 | `planner.mjs:65-78` | walker 加回 `node_modules`／`.git` 跳過 | 殺 | `e2e:176` |
| C02 | `:217` | 不搬未登記檔 | 殺 | `e2e:175` |
| C03 | `:88-95` | 碰撞判定恆假 | 存活 | **真缺口**：沒有「未登記檔與計畫路徑同名」的用例 |
| C04 | `:88-95` | 碰撞判定恆真 | 殺 | `e2e:175` |
| C06 | `:91-93` | 只比同路徑，不比檔／目錄前綴 | 存活 | **真缺口** |
| C07 | `:233` | 拿掉回滾還原 | 存活 | 需故障注入（前次 B09，N15） |
| C08 | `:229` | 不清 `.bak` | 殺 | `e2e:150` |
| C09 | `:84` | `hasUnownedFiles` 濾掉跳過表內的檔 | 存活 | **真缺口**：copy→junction 預檢無用例（前次 N15；N1 修向的另一半沒被測試釘住） |
| C10 | `:216` | 拿掉 `mkdirSync(dirname(dstAbs))` | 存活 | 等價：Node 24 的 `cpSync` 會自建父目錄（實測）；Node 22 未驗證 |
| C11 | `:257` | copy 動作不 push 結果 | 殺 | `e2e:106`、`e2e:239` |
| C16 | `:209-211` | 只搬頂層未登記檔 | 殺 | `e2e:176` |
| C18 | `:232` | 失敗時不清暫存夾 | 存活 | 需故障注入 |

三條真缺口（C03、C06、C09）各補一個情境用例即可；C07、C18 沿用本輪 3.1 的注入做法即可驗；C10 是等價體。

## 4. 連動與回歸檢查

### 4.1 觸發鏈

| 鏈 | 核對 | 判定 |
|---|---|---|
| `hasUnownedFiles` → copy→junction 預檢（`planner.mjs:134`） | 唯一呼叫端。改無跳過表後，跳過表內有檔也在寫盤前擋下；基線是先刪 owned 檔才 exit 3 | ✅；但沒有測試釘住（C09 存活） |
| `walkAllEntriesNoSkip` → 未登記檔搬運（`:209-217`） | `lstat` 不穿透連結；連結本身被列為條目交給 `cpSync`，後者拋錯 | ⚠️ Q1 |
| 未登記檔 → 暫存夾 → 單次整目錄切換 → 刪 `.bak` | 複製語義：切換成功前舊檔不動，三條失敗路徑都安全；代價是每次改源整份複製 | ✅／⚠️ Q6 |
| junction 分支與 `uninstall` 的 `removeOwnedFiles`（`:167`、`:308`） | 未改；保留未登記檔之後 owned-only 卸載仍正確 | ✅ |
| `doctor` D3：`hashDirectory(target, ownedFiles)` | 只算 owned 檔，未登記檔在場時仍 PASS | ✅ |
| e2e 兩處真 CLI → `--home`／`--lock`／cwd／env | 守衛變異下零洩漏 | ✅ |
| e2e project scope → `--home fakeHome`、鎖落 `<root>/.agents/` | 不再讀真實 `config.json` | ✅ |
| CI（`health.yml`：ubuntu、Node 22、`node --test tests/*.test.mjs`） | 5 筆未推送，從未跑過 | 未驗證（O6） |
| 實機已裝 shim ↔ 倉內 shim | 仍落後一版：`update --dry-run` 報 `memory-loop=would-update`；賬本 ⏳ 行未補「先 `update`」 | ⚠️ N7③、O10 |
| 兩個 walker：`hash.mjs:21-32`（跳過表、`statSync`）↔ `planner.mjs:65-78`（無跳過表、`lstatSync`） | adapter 用前者產 owned 清單，planner 用後者列現況；路徑正規化與排序逐字重複 | ⚠️ Q7 |
| ZCode 側鉤子、技能清單預算、子智能體分發源、市場四檔 | 對基線差異為空 | 無涉 |

### 4.2 共享狀態

| 共享物 | 生產方 | 消費方 | 語義 | 判定 |
|---|---|---|---|---|
| `<config>/plugins/memory-loop/` 內的未登記檔 | 使用者 | `install`／`update`／`uninstall`／`doctor` | 現在全部路徑都保留。例外：與計畫路徑碰撞者被覆寫（Q3）、空目錄不搬（O1）、連結條目讓操作失敗（Q1） | ⚠️ |
| `.tmp-<name>-<pid>-<ts>`、`.bak-<ts>-<pid>` | `planner.mjs:40`、`:203` | Antigravity 自動發現 | 位置未改（N5）；`.bak-` 現在多含使用者檔的副本（O5） | ⚠️ |
| 鎖檔 `ownedFiles`／`renderedSha256` | `planner.mjs:238-255` | `doctor` D3、`diff`、`update` 的 `unchanged` 判定 | 欄位未改。Q3 的覆寫是靜默但鎖與磁碟一致；Q2 則不一致——鎖檔記的是渲染雜湊，磁碟上是使用者內容 | ⚠️ Q2 |
| 鎖檔寫入時機 | `planner.mjs:267-271`（全部動作成功後） | `uninstall`、`doctor` | 多動作中途失敗時，前面已落盤者未登記（O4） | ⚠️ N3 |
| `--force` 語義 | CLI | copy 分支 vs copy→junction 分支 | copy：保留未登記檔；copy→junction：整目錄刪，訊息寫明「請先移走或加 --force」 | 觀察 O2 |
| `.shim-debug.log` | shim | `update` 的分支選擇 | 不再迫使走逐檔分支；三個環境變數仍未文件化（N16 前半） | ✅／⚠️ |
| 實機 9 份語言清單 | — | — | mtime 全為 `2026-08-21T00:36:53` | ✅ |

### 4.3 驗證層級

| 層級 | 實作者 | 本輪 |
|---|---|---|
| 單元（T1、T2） | ✅ | ✅ 7/7 |
| 直調 CLI（T3 沙箱） | ✅ | ✅ 2/2 重跑，另 91 筆場景探針（含對基線副本的 A/B）、5 組故障注入 |
| 變異 | 未做（只報殺率） | ✅ 31 體三輪；另 N2 守衛變異 A/B、新測試對舊碼 |
| 體檢／靜態 | accept、連結、忽略 | ✅ 重跑齊（另跑 `healthcheck`） |
| 安裝態（實機唯讀） | `doctor` PASS | ✅ `doctor`／`diff`／`update --dry-run`；鎖檔與 9 份清單 mtime |
| Linux CI（Node 22） | 未跑（未推送） | **未驗證**：本機 WSL 無 Node、Docker 守護程序未啟動；未為複審改動機器環境 |
| 新會話／真機宿主 | 未驗（賬本 ⏳） | **未驗證**；見 O10——開新會話前須先 `update` |

### 4.4 回歸與範圍

- **行為變更摘要（對基線 `71cba29`）**：① copy 寫入不再分「整體切換／逐檔」兩支，一律把未登記檔搬進暫存夾後單次切換（N1、N4）；② `hasUnownedFiles` 無跳過表，copy→junction 預檢看得見跳過表內的檔；③ 目標內有未登記的 junction 時操作 exit 1（Q1，基線對嵌套 junction 是成功的）；④ 只差大小寫的碰撞不收斂（Q2，基線收斂）；⑤ 改源的 `update` 成本隨未登記檔數線性上升（Q6）；⑥ e2e 隔離 HOME、新增三條反向用例與兩條 N1 用例、三處長度斷言。
- **重跑**（指令／時間／結果）：T1–T3 → 9/9，706.5 ms，14:22:19。全套 → 180／179／1，11,828 ms，14:22:32–44。`accept-plugin-update` → PASS、exit 0，14:22:44–56。`doctor`（實機唯讀）→ exit 0、8 條檢查、0 硬失敗。`check-md-links` → 寫入本報告前 101 個連結／40 檔、寫入後 106／41，皆 exit 0。`healthcheck` → exit 1、FAIL 13，14:24:58–14:25:18，與前次 O3 相同，無一落在被審提交觸及的路徑。
- **未動區域**：`git diff --name-only 71cba29 HEAD` 只有那 7 檔。`hash.mjs`、`fs-ops.mjs`、`lockfile.mjs`、`config-merge.mjs`、`doctor.mjs`、adapter、shim、`harness.mjs`、`marketplace.json`、`plugins/`、`skills/`、`subagents/`、體檢與驗收腳本、兩份 README、CONTRIBUTING、AGENTS.md、規格書、HANDOFF、CI 工作流對基線差異皆為空。
- **範圍**：需求外只有 `e2e:259` 的 `--home`（前次 O4，與 N2 同類，無害）。N4 與 N16 的後果隨修消解，是正向副作用。
- **倉庫衛生**：領先遠端 5 筆（均未推送）；已追蹤檔的未提交修改只有兩個技能文件（`.zcode/skills/plugin-update-acceptance/SKILL.md` 為前次審查留下；`.zcode/skills/regression-proof/SKILL.md` 含前次與本次的修正，見操作紅線）；未追蹤 4 個任務檔加本報告。新增 443 行秘密掃描 0 命中；7 檔按內容雜湊無重複；提交說明單行、無尾註。

## 5. 建議與觀察

### 建議

- **Q1 未登記的 junction 讓 `update`／`install` 一律 exit 1**。`planner.mjs:217` 對每個未登記條目調 `cpSync(src, dst, { verbatimSymlinks: true })`。Node v24.15.0 在 Windows 上對 junction 的實測：活的拋 `ERR_FS_EISDIR`（訊息「Recursive option not enabled, cannot copy a directory」），懸空的拋 `ENOENT`。四種擺法（頂層 `node_modules` 是 junction、`hooks/` 內嵌套、懸空、連結加普通檔）全部 exit 1；目標完好、無殘留、`doctor` exit 0，但錯誤訊息沒說是連結造成的，而且這個 `update` 永遠過不去。基線對嵌套 junction 是成功的（頂層的那個被整個刪掉，即 N1-b）。Phase 1 的 memory-loop 零依賴，實機安裝目錄裡沒有連結，所以目前碰不到；但目錄裡一旦有 pnpm 式的 junction 陣，之後每次改源的 `update` 都失敗。修向：連結條目改用 `symlinkSync(readlinkSync(src), dst, "junction")` 重建（保持複製語義，舊檔在切換成功前不動）；實測可行、不需特權，重建後的 reparse tag 仍是 junction。不要改成 `renameSync` 搬連結本體——切換失敗時暫存夾會被清掉，使用者的連結就跟著沒了。
- **Q2 只差大小寫的碰撞不收斂**。`collidesWithPlannedFile`（`:88-95`）用 `has`／`startsWith` 做區分大小寫的字串比較，而同檔 `:24-25` 的 `samePath` 在 win32 會折大小寫。實測：未登記目錄裡放 `Hooks.json`，`install --force` 後磁碟上是 `Hooks.json`（使用者內容），沒有 `hooks.json`；鎖檔記的是渲染雜湊，`doctor` exit 1；照提示跑 plain `update`，每次回 `updated`，狀態不變。基線是整目錄替換，渲染內容勝。無資料損失，但「可執行 update 修復」的提示變成迴圈。修向：碰撞比較在 win32 折大小寫（沿用 `samePath` 的慣例）。
- **Q3 碰撞路徑的未登記檔仍被靜默覆寫，輸出不提**。兩個面：(a) 已登記項，使用者在安裝目錄自建 `hooks/lib/zz-probe.mjs`，之後新版開始出貨同一路徑 → 不帶 `--force` 的 plain `update` 直接以源內容覆寫，exit 0。基線相同，屬既有行為，但與規格 §3.3、§5.2 第 1 步對不上。(b) dry-run 與正式輸出（`:148-160`、`:257-264`）只有 `would-install`／`would-update` 與 `fileCount`；N1-a、N1-b、碰撞三種情境的原文都如此。前次 N1 修向裡的「dry-run 與正式輸出都明說將刪什麼」沒做——現在會消失的只剩碰撞檔與陳舊 owned 檔，適用範圍比前次小。修向：已登記項在預檢階段對「未登記且與計畫碰撞」的路徑回 exit 3（帶 `--force` 才越過）；dry-run 與正式結果列出將被覆寫的路徑。
- **Q4 N1-b 回歸斷言不鑑別**（3.1）。修向：補一條只放 `.git/`、`node_modules/` 內未登記檔的情境（約 8 行），或把現有夾具拆成兩段。
- **Q5 新代碼的測試缺口**（3.3 B 組）。C03、C06、C09 各補一個情境；C07、C18 用故障注入。
- **Q6 改源的 `update` 整份複製未登記樹**。2000 個未登記檔（`node_modules/pkg0..49/`）：無未登記檔時 79 ms，有則 4052 ms，約每檔 2 ms，線性；基線 299 ms（但會刪檔）。`unchanged` 的 `update` 不受影響。兩面：複製是回滾安全的前提（見 Q1 的說明）；代價是未登記樹越大、每次改源越慢，2 萬檔約 40 秒。可行方向是把頂層未登記條目 `rename` 進暫存夾並讓失敗路徑搬回，一次解掉 Q1 與 Q6，但回滾程式碼會變複雜。留給 Owner 權衡。
- **Q7 代碼質量四點**。① `planner.mjs:200-201` 註釋寫「確保不刪未登記檔」，但 `:210` 排除的碰撞檔會隨舊目錄被刪（Q3）；② `:215` 遇越界條目 `continue` 靜默跳過，該檔切換後消失，而同檔 `:46` 對同類情境是 `throw`——實務上到不了（檔名不可能是 `..`），屬防禦代碼的不一致；③ `walkAllEntriesNoSkip` 與 `hash.mjs` 的 `walkRelativeFiles` 路徑正規化與排序逐字重複，只差跳過表與 `lstat`／`stat`，給後者加選項即可；④ `:202-236` 四層巢狀，搬運段可抽成函數。另 core 測試 `:151` 的斷言訊息「必須還原原檔案位元組」說得比實測多（該用例在 `rename` 之前就失敗，原檔從未被換掉），前次 N13 指出過同一點。

### 觀察

- **O1 空目錄不搬**：`walkAllEntriesNoSkip` 只列非目錄條目，空的未登記目錄（含只含空目錄的巢狀）切換後消失。無檔案內容損失。
- **O2 `--force` 兩種語義**：copy 分支現在保留未登記檔（比基線更貼近規格 §3.3）；copy→junction 分支帶 `--force` 仍 `rmSync` 整個目標。預檢訊息寫明「請先移走或加 --force」，使用者有被提示。
- **O3 copy→junction 遇「只有空的未登記目錄」**：預檢放行（沒有未登記檔），接著 `removeOwnedFiles` 刪掉 3 個 owned 檔，目錄因空目錄仍在 → 寫盤迴圈內的 `ConflictError`（`planner.mjs:171`）→ exit 3。結果是 exit 3 而 owned 檔已刪、鎖未更新、`doctor` exit 1。基線完全相同，不是這次引入；它是 N3 那個「寫盤迴圈內拋 ConflictError」的另一個觸發面，也直接違反 `:103` 註釋的「exit 3 零孤兒副作用」。
- **O4 N3 的新觸發面**：兩個 copy 動作（`--mode copy --force`），第二個的未登記目錄裡有 junction → 第二個 exit 1，此時第一個（memory-loop）已落盤、鎖未寫、`doctor` exit 0（「尚未建立鎖檔」只報 WARN）；先跑 `uninstall` 會回 `results: []`，那個目錄沒人認領。移走連結後重跑會收斂。同一情境在基線上 exit 0、兩項都登記，代價是未登記目錄被整個替換（`notes.txt` 與連結一併消失，即 N1-a）。獨佔鎖定的檔是同類觸發，只在單動作形態下量過。
- **O5 N5 原樣**：注入 `.bak` 刪除失敗 → `.bak-` 殘留含有效 `plugin.json`，後續 `update` 成功也不清、`doctor` 不報；殘留目錄現在還多含使用者未登記檔的副本。
- **O6 Linux／Node 22 層未驗證**：5 筆未推送；`health.yml` 是 ubuntu-latest＋Node 22。本機 `Ubuntu`、`Ubuntu-22.04`、`docker-desktop` 三個 WSL 發行版都沒有 Node，Docker 守護程序未啟動，未為複審改動機器環境。`gh` 不在本 shell 的 PATH，遠端 CI 狀態未另行查詢（未推送，本就沒跑過）。
- **O7 檔案型 symlink 未驗證**：本機建檔案型 symlink 回 `EPERM`（無開發者模式、未提權），Q1 只量了 junction。POSIX 的 symlink 行為另屬未驗證。
- **O8 C10 等價**：Node 24 的 `cpSync(檔, 不存在的父目錄/檔)` 會自建父目錄（實測），`planner.mjs:216` 的顯式 `mkdirSync` 在本機冗餘。留著對 Node 22 更穩，不必動。
- **O9 既有失敗未變**：`not ok 170`（`tests/subagents.test.mjs`，CRLF）；體檢 FAIL 13（B 面 `project-guardrails`、`impeccable`，F 面 10 個技能，G 面同一條 CRLF）。
- **O10 N7②③、N14 原樣**：實機 `diff` 對 memory-loop 報 `in-sync`，`update --dry-run` 報 `would-update`（實機已裝的 shim 仍是 R9 之前的版本）；賬本第 21 行的 ⏳ 驗收點寫「R1-R10 修後開新 Antigravity 會話逐項實測」，沒有「先 `update`」。
- **O11 子 agent 路由生效**：本輪即在新會話裡同一訊息並行派兩軸，各自回報，沒有自己動手代替。Standards 軸 4 條都核對屬實（兩條實測復現、兩條讀碼屬實；第 1 條定級不同，見 3.1）；Spec 軸的「未滿足」「與規格對不上」兩段對應 Q3。
- **O12 提交組成**：前次複審報告、兩份任務檔與代碼同筆（任務書：「複審報告一併commit」）；主題為英文，與本系列前 4 筆一致，未按記憶裡「一行中文主題」的口徑——既有做法，不影響判定。

## 6. 併入結論與建議順序

**可併入。**

上次退回的三項應修都過了，且每一項都有修前／修後的對照數字，不是只看修後全綠：N1 的兩個洞在基線上會刪檔、在本提交上保留，回滾與清理經三種故障注入和一組真實獨佔鎖證實；N2 在同一個守衛變異下由「寫 HOME 鎖、cwd 長目錄」變成零洩漏；R10 由 12/19 升到 16/19。N4 與 N16 的後果順帶消解。

不給應修，是因為剩下的都不是「多數情境會撞到的回歸或缺陷」：Q1、Q2 是這次修法引入的行為變化，都要目標目錄裡有特定形態的未登記條目才觸發，且都是安全失敗、不丟資料；Q3 是既有行為；Q4、Q5、Q7 是測試質量與可讀性；Q6 是變慢。實機安裝目錄只有 owned 檔，現在推送、現在 `update` 都不會碰到 Q1、Q2、Q6。

建議順序：

1. **推送前隨手帶走（三處各約 5–10 行）**：Q4 補一條「只放跳過表內未登記檔」的用例；Q1 連結條目改重建；Q2 碰撞比較在 win32 折大小寫。不做也可以推送。
2. **⏳ 新會話驗收之前先跑 `update`**（O10）。不做這一步，驗收測的是沒有 R9 痕跡的舊 shim，陽性結果不具鑑別力。順手在賬本第 21 行補上「先 `update`」。
3. **推送後看一眼遠端 CI**（O6）：這 5 筆的 Linux／Node 22 層從未跑過。
4. **下次動 `planner.mjs` 時一起處理**：Q3（碰撞回 exit 3 或在輸出裡列出）、Q5（三條真缺口）、Q6、N3（含 O3、O4 兩個觸發面）、N5。Q1 與 Q6 若改用「搬進暫存夾、失敗搬回」，可一併解掉。

複審範圍（下一次，若做了第 1、4 項）：Q1–Q5 的修法；O3、O4 是否隨 N3 一起收掉；Linux CI 首跑結果；以及先 `update` 之後的新會話鑑別性驗收。
