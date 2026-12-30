工作目錄：D:\Code\JTStudio\zcode-plugin（專案 zcode-plugin）。開工先回報專案名、工作目錄、codegraph是否可用、全局AGENTS是否載入，不符停下。只審查不改檔不commit不push。
# 審查 memory-loop P0+P1 v1.2.0
對象：任務 tasks/antigravity/261230_2008_memory_p0p1_impl.md、報告同名_report、主commit 6ea28f6及報告留檔commit、規格兩份調研報告。
逐項核：1.P0門檻預警/dry-run/原子寫入順序與失敗回退（構造失敗場景驗證inbox不丟）。2.audit斷徑過濾誤報/漏報、status新欄位相容。3.注入排序pin/路徑/類型/時效與不規則MD回退、被裁提示。4.search AND/topic/path/include-archive/json；archive軟刪原子順序/reason必填/永不自動commit。5.view檢視器：零CDN、XSS轉義（構造</script>條目）、儀表板與status一致、複製指令可執行、.viewer.html gitignore。6.版本四處同步1.2.0、文件定位、vendor零改動、語言清單未入倉、未push、無密鑰。7.重跑tests/link/healthcheck/doc-budget核數字（165/1/0、87/27、紅面17含A面預期）。8.安全面：路徑穿越（--out/archive match）、命令注入（複製指令引號逃逸）、search/view讀取範圍鎖定memoryDir。
分級阻擋/應修/建議/觀察，給push裁決。報告 docs/review/ZCODE_REVIEW_261230_memory_p0p1.md（只寫報告不commit）
