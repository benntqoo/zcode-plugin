工作目錄：D:\Code\JTStudio\zcode-plugin（專案 zcode-plugin）。開工先回報專案名、工作目錄、全局AGENTS是否載入，不符停下。只審不改不commit不push。

# 審查清理包+C1/C2
任務 tasks/antigravity/261230_1855_cleanup_c1c2.md，報告同目錄 _report。
驗：1 doc-protocol舊份已回收、~/.agents單份、其餘7專屬保留；2 全局AGENTS路徑與路由對齊、備份存在；3 C1三處；4 C2六處兩上游；5 留存文件入commit、push報告未入；6 重跑tests/links/healthcheck/doc-budget，核158/1/0、87/26、紅面16成因（新增4專屬CRLF偽差異是否屬實）；7 ahead數、未push、無密鑰、vendor零改、版本未動。
結論分阻擋/應修/建議/觀察，給push裁決（含c7c2f1e、95509dd與本commit）。報告 docs/review/ZCODE_REVIEW_261230_cleanup_c1c2.md，不commit。
