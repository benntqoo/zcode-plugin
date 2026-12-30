# 目錄 Junction 遷移報告（ZCode + MiniMax Code）

- **執行日期**：2026-12-30
- **專案與工作目錄**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`）
- **任務檔**：`tasks/antigravity/261230_1756_junction_migration.md`
- **進程前檢**：遷移前後皆確認無 `zcode` / `minimax` / `mcode` 進程執行（`PROCESS_RUNNING=FALSE`）。
- **中途鎖定排除**：初試改名舊 Cache 時因兩個 Windows 檔案總管分頁開啟於 `D:\IDE\zcode-cache\.zcode\skills` 與 `D:\IDE\minimax code cache\.minimax` 而遇 `Access denied`；使用者關閉後立即順利完成。
- **紅線遵守**：未刪任何原始數據（兩份舊 Cache 皆改名保留）、未強殺任何進程、未 commit、未 push。

---

## 一、遷移前盤點表

| 目標 | 路徑 | 檔案數 | 總大小（bytes） | 最新檔案 mtime |
|---|---|---:|---:|---|
| ZCode Home（原活躍） | `C:\Users\Ben\.zcode` | 32,296 | 2,506,733,976（~2.33 GiB） | `2026-12-30 17:56:55`（`v2\logs\2026-12-30.log`） |
| ZCode Cache（原舊檔） | `D:\IDE\zcode-cache\.zcode` | 30,278 | 2,226,916,181（~2.07 GiB） | `2026-12-21 06:55:07`（`v2\logs\2026-12-21.log`；另含 `skills/` 8 個目錄與完整 `AGENTS.md`） |
| MiniMax Home | `C:\Users\Ben\.minimax` | 1,606 | 526,126,695（~501.75 MiB） | `2026-12-26 23:41:04`（`v2\sqlite\runtime-state.sqlite`） |
| MiniMax Cache（原較新） | `D:\IDE\minimax code cache\.minimax` | 1,974 | 578,132,158（~551.35 MiB） | `2026-12-30 17:56:53`（`v2\observability\logs\runtime-2026123017.log`） |

---

## 二、合併清單與衝突裁定

### A. ZCode（`C:\Users\Ben\.zcode` ← `D:\IDE\zcode-cache\.zcode`）

- **Cache 獨有併入（63 檔）**：
  - `skills/`：60 檔（完整保留 8 個目錄：`agent-reach`、`diagnosing-bugs`、`doc-protocol`、`karpathy-skill`、`prototype`、`research`、`ui-ux-pro-max`、`wizard`）。
  - `v2/`：2 檔。
  - `preinstalled-tools/`：1 檔。
- **衝突檔**：除 `AGENTS.md` 外，Cache 較新檔為 **0 檔**（全部以 Home 較新版為準）。
- **`AGENTS.md` 合併**：以 Cache 完整版（4,927 B：三鐵律 + `codegraph` 優先 + 舊路由段）為底，將 `# 子 agent 派发（常驻规则）` 整段替換為倉內 `subagents/AGENTS.md` 現行版（含 `jtstudio-code-review` 主審條款），輸出 5,024 B。
- **遷移後總檔數**：`32,358` 檔（複製前後核對 `home=32358 dst=32358` 一致）。
- **舊 Cache 保留**：`D:\IDE\zcode-cache\.zcode_old_261230`。

### B. MiniMax Code（`C:\Users\Ben\.minimax` ← `D:\IDE\minimax code cache\.minimax`）

以 `robocopy /E /XO` 合併：併入全部 Cache 獨有檔 + 以 mtime 較新者覆蓋衝突檔，保留 Home 較新檔。

- **Cache 獨有併入（1,032 檔）**：`AGENTS.md`（2,150 B，2026-12-30 17:40:57）、`v2/`（669）、`.builtin-skills/`（154）、`sessions/`（154）、`background-tasks/`（19）、`computer-use/`（13）、`memories/`（9）、`agents/`（8）、`web-fetch/`（2）、`bunny/`（1）、`gen-ui/`（1）、`run/`（1）。
- **衝突檔（mtime 較新者勝出）**：
  - Cache 較新勝出（410 檔）：含 `config.yaml`（Cache `6,770 B 12/27 15:36:56` > Home `6,420 B 12/26 23:41:04`）、`channel-bindings.yaml`（12/27 > 12/22）、`channel-routes.yaml`（12/27 > 12/22）、`mcp-runtime-names.json`（Cache `15,128 B 12/23` > Home `14,165 B 12/22`）、`v2/`（401）、`auth/`（2）、`bin/`（2）、`cache/`（1）。
  - Home 較新保留（532 檔）：含 `.config-state.json`（Home `194 B 12/26 23:05:19` > Cache `194 B 12/24 06:20:01`）、`.builtin-skills/`（316）、`v2/`（201）、`bin/`（7）、`agents/`（5）、`auth/`（2）。
- **遷移後總檔數**：`2,638` 檔（複製前後核對 `home=2638 dst=2638` 一致）。
- **舊 Cache 保留**：`D:\IDE\minimax code cache\.minimax_old_261230`。

---

## 三、Junction 建立與讀寫驗證

| 項目 | Junction 路徑 | 指向目標（D 盤） | LinkType | 讀寫探針驗證 |
|---|---|---|---|---|
| ZCode | `C:\Users\Ben\.zcode` | `D:\IDE\zcode-cache\.zcode` | `Junction` | 經 Home 寫入 `_junction_probe_261230.tmp` → D 盤讀得 `junction-ok-zcode` → 刪除後 D 盤確認消失（`ProbeGone=True`） |
| MiniMax Code | `C:\Users\Ben\.minimax` | `D:\IDE\minimax code cache\.minimax` | `Junction` | 經 Home 寫入 `_junction_probe_261230.tmp` → D 盤讀得 `junction-ok-minimax` → 刪除後 D 盤確認消失（`ProbeGone=True`） |

---

## 四、回滾方法

若重開 IDE 後需回復遷移前狀態（操作前先關閉 ZCode / MiniMax Code）：

1. **移除 Junction（只刪連結本身，不刪 D 盤資料）**：
   ```powershell
   cmd /c rmdir "C:\Users\Ben\.zcode"
   cmd /c rmdir "C:\Users\Ben\.minimax"
   ```
2. **把 D 盤合併後資料搬回 Home**（或直接使用 `*_old_261230` 還原舊 Cache）：
   ```powershell
   robocopy "D:\IDE\zcode-cache\.zcode" "C:\Users\Ben\.zcode" /E /COPY:DAT /DCOPY:DAT
   robocopy "D:\IDE\minimax code cache\.minimax" "C:\Users\Ben\.minimax" /E /COPY:DAT /DCOPY:DAT
   ```
3. 如需還原原本舊 Cache 目錄名稱：將 `.zcode`／`.minimax` 移開後，把 `.zcode_old_261230`／`.minimax_old_261230` 改回原名即可。
