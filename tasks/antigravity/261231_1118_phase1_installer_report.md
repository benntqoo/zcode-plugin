# 任務報告：Phase 1 單倉多 Harness 命令安裝器實作（Antigravity 先行最小切片）

- **執行日期**：2026-12-31
- **專案與工作目錄**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`）
- **任務檔**：`tasks/antigravity/261231_1118_phase1_installer.md`
- **依據規格**：`docs/MULTI_HARNESS_INSTALLER_SPEC.md`、`docs/research/multi-harness-installer.md`（Owner 已拍板 P1–P5 建議包）
- **推送狀態**：**未 push**（依任務指示，僅本地 commit）

---

## 一、實作範圍與拍板對照（P1–P5）

| 模組 / 檔案 | 職責 | 拍板對應 |
|---|---|---|
| `installer/core/hash.mjs` | 確定性目錄樹與記憶體 fileMap SHA-256（忽略 `.git`/`.mimosa`/`__pycache__`、CRLF→LF 正規化、支援 `ownedFiles` 缺檔偵測） | Core |
| `installer/core/fs-ops.mjs` | 原子寫入、時間戳備份、Windows Junction／POSIX symlink 建立、安全 `removeLinkOnly`（不遞迴傷真源）、嚴格 `removeOwnedFiles`（owned-only） | 紅線：owned-only 卸載 |
| `installer/core/lockfile.mjs` | 獨立鎖檔讀寫（預設 `~/.agents/.zcode-harness-lock.json`）、schema v1 校驗 | **P2**：與 `npx skills` 鎖檔完全隔離 |
| `installer/core/config-merge.mjs` | 設定安全合併四道閘（寫前備份 → 白名單頂層鍵合併 → `.tmp` 重讀＋未改區塊 `deepStrictEqual`＋自訂 `validate` → 原子替換，失敗自動回滾） | 紅線：設定合併四道閘 |
| `installer/core/planner.mjs` | `install`／`update`／`uninstall`／`diff` 執行引擎（`--dry-run`、未登記目標衝突保護 exit 3、`owned-only` 卸載） | Core |
| `installer/core/doctor.mjs` | D1–D6 唯讀診斷（鎖檔、源漂移、裝態篡改、連結健康、宿主契約、降級清單） | Spec §6 |
| `installer/shims/antigravity-hook.mjs` | 薄協議轉譯器：Antigravity camelCase protojson ↔ ZCode hook（`SessionStart`→`injectSteps`、`PreToolUse`→`decision/reason`、`Stop`→`continue`，異常 fail-open `{}`） | 不複製業務邏輯 |
| `installer/adapters/antigravity.mjs` | Antigravity Phase 1 最小切片 Adapter：`memory-loop` 1.2.0（原生根目錄 `hooks.json`＋shim＋`/memory-add`、`/memory-loop` 降級為插件內技能）＋ `jtstudio-code-review` 1.2.0（Junction 指向倉內源，絕不碰 `~/.agents/skills/jtstudio-code-review/` 的 9 份語言清單） | **P3**、**P4**（不適配 `impeccable`） |
| `installer/adapters/index.mjs` & `scripts/harness.mjs` | Adapter 註冊表與零依賴 CLI 入口（`list`/`install`/`update`/`uninstall`/`diff`/`doctor`，退出碼 `0`/`1`/`2`/`3`） | **P1**（先倉內 `node scripts/harness.mjs`） |
| `tests/installer-{core,adapters,e2e}.test.mjs` | T1 單元（含四道閘與 owned-only）、T2 Adapter 契約與 shim 轉譯、T3 沙箱端到端全鏈 | T1–T3 驗收 |

> **P5 確認**：本階段未更動亦未封存 `D:\Code\JTStudio\minimax-code-plugin`。

---

## 二、驗證結果

### 2.1 自動化測試與既有回歸

1. **T1–T3 新測試套件（`tests/installer-core.test.mjs`、`tests/installer-adapters.test.mjs`、`tests/installer-e2e.test.mjs`）**：
   - **`8/8` 全過**（`# tests 8 / # pass 8 / # fail 0 / # skipped 0`），涵蓋四道閘回滾、owned-only 卸載不傷未登記檔、衝突保護 exit 3、篡改偵測 D3 FAIL → `update --force` 恢復、沙箱實跑 `antigravity-hook.mjs` 與 `project.mjs add`。
2. **全套既有回歸（`node --test --test-reporter=tap tests/*.test.mjs`）**：
   - **`178/179` 通過**（唯一失敗為既有 Windows CRLF `not ok 169` `tests/subagents.test.mjs`，零退步）。
3. **ZCode 安裝態驗收（`node scripts/accept-plugin-update.mjs`）**：
   - **`== 插件更新验收: PASS ==`**（exit 0；ZCode 市場與快取零破壞）。
4. **連結與忽略規則檢查**：
   - `node scripts/check-md-links.mjs .`：`✅ 相对链接 90 个全部可达（37 个文件）`。
   - `git check-ignore -v`：所有新增檔案無輸出。

### 2.2 實機 Antigravity 安裝流程與驗證

1. **安裝前 `--dry-run` 計畫（`node scripts/harness.mjs install --harness antigravity --dry-run`）**：
   - `would-install antigravity:user:plugin:memory-loop (copy) → C:\Users\Ben\.gemini\config\plugins\memory-loop`
     - `DEGRADED: commands:/memory-add -> skill:memory-add；commands:/memory-loop -> skill:memory-loop`
   - `would-install antigravity:user:skill:jtstudio-code-review (junction) → C:\Users\Ben\.gemini\config\skills\jtstudio-code-review`
   - 鎖檔：`C:\Users\Ben\.agents\.zcode-harness-lock.json`
2. **正式安裝（`node scripts/harness.mjs install --harness antigravity`）**：exit 0，兩項均 `installed`。
3. **裝後 `doctor`（`node scripts/harness.mjs doctor --harness antigravity`）**：
   - **`== doctor: PASS ==`**（exit 0）：D1 鎖檔合法（2 條登記）、D2 倉內真源一致、D3 `memory-loop` 11 檔逐檔雜湊一致、D4 `jtstudio-code-review` Junction 健康指向 `D:\Code\JTStudio\zcode-plugin\skills\jtstudio-code-review`、D5 `config.json` 與根目錄 `hooks.json` 契約皆綠、D6 顯式列出兩條命令降級。
4. **實裝 shim 直調探針**：
   - 以 Antigravity camelCase stdin 直調 `C:\Users\Ben\.gemini\config\plugins\memory-loop\shims\antigravity-hook.mjs recall-memory`（`cwd: D:/Code/JTStudio/zcode-plugin`）：`SHIM_EXIT=0`、`INJECT_STEPS=1`、`MSG_CHARS=4633`、`HAS_MEMORY=true`（已含 `[memory-loop] 本项目长期记忆`）。
5. **9 份語言清單保護確認**：
   - `C:\Users\Ben\.agents\skills\jtstudio-code-review\references\` 仍完整保留 **`11` 檔**（2 份模板 + 9 份安裝態專有語言清單，零觸碰）。

---

## 三、待 Owner 開新 Antigravity 會話驗證項目（未驗，不冒充通過）

以下兩項需在 Antigravity `2.43.1` **新開會話**中由宿主實際載入觸發，本輪僅完成實裝檔直調與沙箱端到端，尚未於真實新會話實測：

1. **宿主真實 `SessionStart` 注入**：新開 Antigravity 對話，確認宿主自動載入 `~/.gemini/config/plugins/memory-loop/hooks.json` 並把 `injectSteps`（專案 `MEMORY.md`＋收件箱提醒）注入系統訊息。
2. **新會話內觸發降級技能 `memory-add` 寫 inbox**：在新會話中呼叫 `memory-add` 技能（或在沙箱倉測試），確認模型走 `~/.gemini/config/plugins/memory-loop/hooks/lib/project.mjs add` 成功落盤 `<factId>.json`。
