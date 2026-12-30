# 任務報告：`memory-loop` P0+P1 實作（v1.2.0）

- **執行日期**：2026-12-30
- **專案與工作目錄**：`zcode-plugin`（`D:\Code\JTStudio\zcode-plugin`）
- **CodeGraph MCP 工具**：可用（本會話已掛載 `codegraph` MCP server，提供 lazy 工具 `codegraph_explore`）
- **任務檔**：`tasks/antigravity/261230_2008_memory_p0p1_impl.md`
- **規格依據**：`tasks/antigravity/261230_1933_memory_loop_research_report.md`、`tasks/antigravity/261230_1938_memory_html_research_report.md` 與兩份 addendum（均已一併留存入 commit）
- **提交紀錄（均未 push）**：
  - 主實作：`6ea28f6`（`feat(memory-loop): implement P0+P1 (v1.2.0) with audit, search, archive, and HTML viewer`，22 檔 +1756/−82）
  - 本報告：隨後單獨留檔 commit（不 push）

---

## 一、功能逐項落地對照

| 階段 | 項目 | 落地位置與行為 |
|---|---|---|
| **P0-1** | 蒸餾門檻預警＋兩階段確認＋原子寫入 | `plugins/memory-loop/hooks/lib/memory-ops.mjs`（`formatInboxHint`、`writeMemoryAtomic`）、`hooks/recall-memory.mjs`、`commands/memory-loop.md`：預設門檻 `MEMORY_LOOP_DISTILL_THRESHOLD=5` / `MEMORY_LOOP_DISTILL_MAX_AGE_DAYS=14`，達門檻時 `SessionStart` 附 ≤800 字元預警摘要並引導 `/memory-loop --dry-run` 先產 diff 確認；`write-memory` 子命令執行「備份 `.MEMORY.md.bak` → `.tmp` → `renameSync` → 校驗」後才 `clear-inbox`。 |
| **P0-2** | 截斷告警＋`audit`＋`supersedes`/`confidence` | `store.mjs` 新增可選欄位 `confidence`（`high\|medium\|low`）與 `supersedes`（上限 300 字元），重複寫入自動補齊；`project.mjs status` 新增 `memoryChars`、`maxChars`、`truncated`、`usageRatio`、`oldestPendingDays`、`pendingOverThreshold`（保留 `memory: {exists,lines,bytes}` 向下相容）；`project.mjs audit` 檢查斷徑（過濾 `<...>`/`foo/`/`https://`/圍欄程式碼塊等範例路徑）、體量 80%/100%、積壓與 >180 天未複核；`scripts/healthcheck.mjs` D 面接入 `memory-loop` 審計 WARN（不阻擋 exit code）。 |
| **P1-3** | `topics/` 分層＋注入相關性排序 | `memory-ops.mjs`（`parseMemoryEntries`、`rankAndSelectMemory`）與 `recall-memory.mjs`：超 `MAX_CHARS` 時按 `[pin]` / `topics/` 索引（+10）> `git status` 路徑親和（+3）> 類型權重（+2/+1）> 30 天時效（+1）排序保留，尾部附被裁條目數與主題索引提示；不規則 Markdown 安全回退按行截斷；存在 `topics/*.md` 時附一行按需檢索提示。 |
| **P1-4** | `search` 零依賴檢索＋`archive` 軟刪 | `memory-ops.mjs`（`searchMemory`、`archiveEntry`）與 `project.mjs`：`search` 支援空格 AND、`--topic`、`--path`、`--include-archive`、`--json`；`archive` 強制 `--match` 與 `--reason`，先原子追加至 `archive/YYYY-MM.md` 再原子移出活躍檔，永不自動 commit。 |
| **P1-5** | `view` 單檔 HTML 檢視器 | `plugins/memory-loop/hooks/lib/viewer.mjs` 與 `project.mjs view`：零外部 CDN、內嵌 JSON（`safeEmbedJson` 轉義 `<`/`>`/`&`/`\u2028`/`\u2029` 防 `</script>` XSS）、頂部健康儀表板、即時高亮搜尋、分層/類型/健康態篩選、inbox 審查視圖、一鍵複製 `add`/`archive` CLI 指令；預設輸出 `.agents/memory/.viewer.html`（已加入 `.gitignore`）。 |
| **版本與文件** | 四處版本同步＋文件更新 | `memory-loop` 版本 `1.1.3` → `1.2.0` 同步於 `plugins/memory-loop/.zcode-plugin/plugin.json`、`marketplace.json`、`README.md`、`README.en.md`；同步 `plugins/memory-loop/README.md`、`commands/memory-add.md`、`commands/memory-loop.md`，明載「與 IDE 自帶本機記憶分層互補」定位。 |
| **明確不做** | — | 未實作 `serve`、`Stop` nudge、全自動抓取、向量庫。 |

---

## 二、本倉實跑 `view` 驗證結果

- `node plugins/memory-loop/hooks/lib/project.mjs status`：
  - `memoryChars: 3487`、`maxChars: 4000`、`usageRatio: 0.872`、`truncated: false`、`pending: 0`、`topicsCount: 0`、`archiveCount: 0`
- `node plugins/memory-loop/hooks/lib/project.mjs view`：
  - 生成 `D:\Code\JTStudio\zcode-plugin\.agents\memory\.viewer.html`（17,072 bytes，`items: 13`，`inbox: 0`）。
  - 檢視器內嵌 `audit` 摘要：`chars: 3487`、`maxChars: 4000`、`usageRatio: 0.872`、`truncated: false`、`brokenPaths: 1`（`.mimosa/security-policy.json`，本機未生成之 gitignored 策略檔）、`staleEntries: 0` —— **與 `status`／`audit` 數值 100% 一致**。
- `git check-ignore -v .agents/memory/.viewer.html`：命中 `.gitignore:47`（已正確忽略）。

---

## 三、完整驗證數字

1. **`node --test tests/*.test.mjs`**：總計 166 條（新增 `tests/memory-p0p1.test.mjs` 7 條全過）：**165 通過 / 1 失敗 / 0 跳過**（1,190 ms）。
   - 唯一失敗為既有環境項：`tests/subagents.test.mjs:43`（Windows CRLF 檢出）。
   - `tests/vendored-skills.test.mjs` 全過（vendor 零改動）。
2. **`node scripts/check-md-links.mjs .`**：`✅ 相对链接 87 个全部可达（27 个文件）`（exit 0）。
3. **`check-doc-budget.py`**：`exit 0`（`ok: true`, `violations: []`, `warnings: []`；`handoff: 1783 行 / 188827 B`、`instructions: 90 行 / 8697 B / 22 条指令`、`ledger: 2354 B / 6 行 / 6 活跃 / 0 死行 / 最长行 382 B`）。
4. **`node scripts/healthcheck.mjs`**：
   - **A 面**：`memory-loop manifest 1.2.0 = marketplace 1.2.0 ≠ 激活 1.1.3`（版本 bump 後、GUI 更新前預期紅面，其餘 3 插件綠）。
   - **C 面**：`0 ERROR / 1 WARN`。
   - **D 面**：體量閘 `✅ exit 0`；新增 `⚠️ memory-loop 审计（WARN，不阻挡）：MEMORY.md 3487/4000 (87%)`（80% 警告與 1 處斷徑提示生效）。
   - **F 面**：`architecture-diagram`、`doc-protocol`、4 份子智能體皆 `✅`；既有紅面集合不變。
   - **H 面**：87/87 連結全可達。
   - 總計 17 項硬失敗（16 既有 + 1 預期新增：A 面 `memory-loop 1.2.0` 待 GUI 更新）。
5. **`git check-ignore -v`**：所有新增源碼、測試、調研與任務檔皆無輸出（exit 1）。

---

## 四、紅線確認

- vendor 本體零改動（`mattpocock/skills`、`architecture-diagram`、`impeccable`）。
- 本機安裝態 9 份語言清單未刪、未入倉。
- 未 push（`origin/main` 仍為 `0b310fc`）；前序兩份未追蹤 push 報告維持未納入。
