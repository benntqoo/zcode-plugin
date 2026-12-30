工作目錄：D:\Code\JTStudio\zcode-plugin（專案 zcode-plugin）。開工先回報專案名與工作目錄，不符停下。

# 目錄 junction 遷移驗證（ZCode + MiniMax Code）

背景：兩 IDE 緩存配置未生效，數據仍走 home。目標：home .zcode/.minimax 改 junction 指向 D 盤，數據全落 D 盤。
前提：使用者已關閉 ZCode 與 MiniMax Code（開工先查進程，任一在跑即停下回報，不得強殺）。

## ZCode
1. 盤點 C:\Users\Ben\.zcode 與 D:\IDE\zcode-cache\.zcode 差異（檔案數/大小/最新 mtime），寫入報告。
2. 合併：cache 獨有內容併入 home 版——AGENTS.md 用 cache 完整版（鐵律+codegraph+路由）為底，路由段更新為倉內 subagents/AGENTS.md 現行版（含 jtstudio-code-review 主審條款）；cache skills/ 內容保留。衝突檔以 mtime 新者為準並記錄。
3. 舊 cache 改名 D:\IDE\zcode-cache\.zcode_old_261230（保留不刪）；home .zcode 整體移動到 D:\IDE\zcode-cache\.zcode；建 junction C:\Users\Ben\.zcode -> D:\IDE\zcode-cache\.zcode。
4. 驗證 junction 可讀寫（寫測試檔經 home 路徑、D 盤確認、刪除）。

## MiniMax Code
同法：C:\Users\Ben\.minimax 與 D:\IDE\minimax code cache\.minimax 盤點合併（cache AGENTS.md 保留、config 以新者為準記錄），舊 cache 改名 .minimax_old_261230，home 移動至 cache 位置，建 junction，驗證讀寫。

## 紅線
不刪任何數據（舊目錄改名保留）；進程在跑停下；移動失敗立即回滾並回報；不 commit 不 push。
報告 tasks/antigravity/261230_1756_junction_migration_report.md，含盤點表、合併清單、junction 驗證、回滾方法。
