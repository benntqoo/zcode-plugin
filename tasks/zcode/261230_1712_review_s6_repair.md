工作目錄：D:\Code\JTStudio\zcode-plugin（專案 zcode-plugin）。開工先回報專案名、工作目錄、codegraph MCP 工具是否可用、~/.zcode/agents 四份子智能體是否已被本會話載入；不符停下。

# 交叉審查 S6 安裝態修復（只審不改）

對照：tasks/antigravity/261230_1607_s6_install_state_repair.md 與其 _report.md。
1. 核 doc-protocol 安裝態 4 檔與倉內 skills/doc-protocol 逐檔一致；4 份子智能體在 ~/.zcode/agents 且與 subagents/ 一致（排除 README/AGENTS 正確）。
2. 重跑 node --test 與 healthcheck，核 157/1/0、D 面與 F 面 doc-protocol/子智能體轉綠、既有紅面無新增。
3. 核 architecture-diagram 出處判定（Cocoon AI / MIT / v1.1、缺 LICENSE 全文與上游 URL）證據是否成立，不入倉結論是否正確。
4. 核倉內最新 commit 只含任務檔+報告、未 push、無密鑰；前序 push 報告未被誤納。
分級阻擋/應修/建議/觀察，給可否結案與該 commit 可否 push 結論。報告寫 docs/review/ZCODE_REVIEW_261230_s6_repair.md，只寫報告不 commit。
