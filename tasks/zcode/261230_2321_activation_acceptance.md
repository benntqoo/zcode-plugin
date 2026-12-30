工作目錄：D:\Code\JTStudio\zcode-plugin（專案 zcode-plugin）。開工先回報專案名、工作目錄、是否本會話首次訊息可見SessionStart memory注入內容；不符停下。
只驗收不改代碼、不commit、不push。報告 docs/review/ZCODE_ACTIVATION_261230.md。
驗證：1)node scripts/healthcheck.mjs 的A/B/C面，memory-loop1.2.0與skill-forge1.2.3激活/鏡像/安裝快取一致；2)經C:\Users\Ben\.zcode註冊表/junction路徑實跑安裝態 project.mjs status 與 skill-budget.mjs --json，有輸出；沙箱add實際寫入；3)/memory-loop --dry-run 真實觸發結果（若斜槓命令無法自觸發，明記並用等價CLI，待使用者會話實測）；4)viewer生成與複製指令抽查；5)門檻預警、注入排序證據。區分已驗/未驗。
