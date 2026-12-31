# RSI 自主學習沉澱優化調研與開源命名候選（2026-12-31）

- **調研目標**：
  1. 盤點 2023–2026 代表性 RSI／自主技能沉澱機制（Voyager / Reflexion / ExpeL / AWM / SkillWeaver / SkillRL / ACE）之觸發、驗證、計分、退役與檢索設計與實測指標。
  2. 對照本倉 `skill-forge`（1.2.3）與 `memory-loop`（1.2.0）現況及「511 候選失敗教訓」，提出可落地的優化規格草案。
  3. 篩選 10 個不帶 `JTStudio`、直指跨 IDE 記憶／經驗沉澱／技能進化痛點的開源命名候選，附即時 npm／GitHub 佔用實查、風險評分與前三推薦。
- **操作邊界**：純調研與規格草案，未修改程式碼、未改安裝態、未 push。

---

## 一、七大 RSI / 自主技能沉澱機制橫向對比

| 系統（論文／年份） | 觸發訊號（何時沉澱） | 入庫驗證閘（防垃圾入庫） | 回饋計分與演化 | 淘汰 / 退役機制 | 檢索與注入策略 | 實測關鍵數據與來源 |
|---|---|---|---|---|---|---|
| **Voyager**<br>(Wang et al., 2023, *TMLR/NeurIPS*) | 自動課程提出新目標並完成探索後 | **三重執行驗證**：環境回饋＋編譯/API 錯誤追蹤＋GPT-4 自我驗證器（通過才進技能庫） | 技能以可執行 JS 函式庫組合複用，迭代除錯 | 覆蓋修補失敗版本 | Sentence-Transformers 語義向量檢索 Top-K 相關技能 | 獨特物品 **3.3×**、科技樹解鎖 **15.3×** 快、探索距離 **2.3×**；**消融實驗：移除自我驗證導致獨特物品驟降 73%**（arXiv:2305.16291） |
| **Reflexion**<br>(Shinn et al., NeurIPS 2023) | 外部二元／純量回饋或測試失敗（多輪試錯） | 單元測試執行回饋（程式碼領域自生成單測） | 語言強化學習：將失敗反思寫入情節記憶緩衝區指導下一輪 | 固定視窗滑動緩衝（短期情節記憶） | 注入最近反思摘要至下一輪 prompt | HumanEval **91.0% Pass@1**（基線 GPT-4 ~80.0%，**+11%**）；ALFWorld 任務成功率提升 **~22%**（arXiv:2303.11366） |
| **ExpeL**<br>(Zhao et al., AAAI 2024) | 離線蒐集成功與失敗軌跡對照 | 成功/失敗對比歸納，不單靠單次成功 | **4 種顯式記憶操作**：`ADD`、`UPVOTE`（成功引導加分）、`DOWNVOTE`（誤導/失敗扣分）、`EDIT`（依新證據修正） | **計分歸零自動淘汰**（低分規則被剪枝） | 向量檢索相似成功軌跡＋高分洞察清單注入 | 在多環境決策基準顯著優於無學習基線，驗證「無權重更新的經驗計分演化」可行（arXiv:2308.10144） |
| **AWM**<br>(Agent Workflow Memory, Wang et al., ICML 2024) | 離線或線上從成功動作軌跡歸納重複子流程 | 只從驗證成功的軌跡抽取，並將硬編碼參數抽象為模板變數 | 線上滾動擴充工作流庫，動態累積新配方 | 無顯式扣分（依任務域篩選） | 將歸納的 workflow 注入上下文，縮短步驟數 | Mind2Web 相對成功率 **+24.6%**、WebArena **+51.1%**，同時顯著減少平均互動步數（arXiv:2409.07429） |
| **SkillWeaver**<br>(Zheng et al., Apr 2025) | 主動探索陌生介面＋歸納可複用動作序列 | **實跑打磨（Verification & Honing）**：在練習環境執行合成的 Python API，抓錯並修補未處理欄位 | 技能以可執行 API 累積並可跨模型遷移 | 執行失敗即修補或捨棄 | 按任務調用已驗證 API 函式 | WebArena 相對成功率 **+31.8%**、真實網站 **+39.8%**；強模型沉澱的技能庫遷移給弱模型帶來最高 **+54.3%** 提升（arXiv:2504.07079） |
| **SkillRL**<br>(Aiming Lab, 2026 / NeurIPS 2026) | 成功軌跡抽戰略模式；失敗軌跡抽精簡「失敗教訓」 | 結合 RL 策略更新與驗證集失敗分析 | **遞迴技能演化（Recursive Skill Evolution）**：技能庫與策略共同演化 | 失敗分析驅動汰換與改寫，防軌跡膨脹 | **階層式 SkillBank**（通用技能 + 任務專屬技能） | 較強基線提升 **+15.3%**（ALFWorld / WebShop / Search），且相較原始軌跡儲存**壓縮 10–20% token** |
| **ACE**<br>(Agentic Context Engineering, Zhang et al., ICLR 2026) | 依自然執行回饋（零標註監督）由 Reflector 提出增量更新 | **Generator → Reflector → Curator** 三角分工，Curator 審查增量避免覆寫退化 | **結構化 Delta 更新（Playbook）**：拒絕整篇重寫造成的「簡短偏誤（brevity bias）」與「上下文崩塌（context collapse）」 | Curator 去重與過時條目精修 | 結構化 Playbook 漸進注入，適配長上下文 | Agent 任務 **+10.6%**、金融基準 **+8.6%**，同時降低適配延遲與 rollout 成本；AppWorld 開源模型追平/超越頂尖商業組合（ICLR 2026） |

### 核心共識（直接對照本倉痛點）

1. **無驗證閘 = 必然垃圾化**：Voyager 消融實驗（去驗證降 73%）與本倉早期全自動抓取實證（**3 倉 511 候選 → >90% 是被截斷的彙報開頭，首批 274 條只蒸出 3 條事實，信噪比 ~1.1%**）從正反兩面證明：**絕不可靠模型回覆文字自動入庫，必須由外部可驗證訊號或執行結果把關**。
2. **整篇重寫會引發上下文崩塌（ACE）**：全量重寫 `MEMORY.md` 容易在多次蒸餾後逐漸丟失關鍵細節（brevity bias）；應改為「結構化 Delta 操作（`ADD`/`EDIT`/`UPVOTE`/`DOWNVOTE`/`ARCHIVE`）」。
3. **沒有命中回饋就無法分辨活知識與殭屍知識（ExpeL）**：只進不出或只看條目年齡會把高價值常青鐵律與從未派上用場的噪音混在一起。

---

## 二、現行 `skill-forge` / `memory-loop` 缺口對照與優化規格草案

### 2.1 現況缺口診斷

| 維度 | 現行機制（`memory-loop 1.2.0` / `skill-forge 1.2.3`） | 缺口與風險 | 借鑑來源 |
|---|---|---|---|
| **觸發訊號** | `memory-loop` 靠開場提醒 + 模型自覺調 `/memory-add`；`skill-forge` 的 `Stop` 鉤子靠正則掃回覆字數與關鍵詞 | 缺乏**客觀外部訊號**：審查退回（`退回`/阻擋項）、測試紅轉綠、使用者顯式糾正都未接入自動化觸發，容易漏記真坑或對普通長回覆誤報 | Reflexion / SkillRL |
| **入庫驗證** | `normalizeFact` 只驗格式與長度；`skill-budget --lint` 只驗 frontmatter | 缺「**可驗證證據閘**」：候選若無對應 commit／測試輸出／重現指令或檔案存在確認，仍可混入收件箱並在蒸餾時增加人工核對負擔 | Voyager / SkillWeaver |
| **命中回饋** | `MEMORY.md` 開場相關性排序只看 `[pin]`、路徑親和與關鍵詞，無歷史命中計分 | 不知道哪些記憶條目與哪些 skill 真正被引用、幫過忙或誤導過，無法做價值排序 | ExpeL (`UPVOTE`/`DOWNVOTE`) |
| **矛盾與退役** | `--supersedes` 與 `archive` 靠蒸餾時人工判斷；`audit` 只查 180 天超期與斷徑 | 缺「計分衰減＋矛盾自動標記」：如本倉先前「預算配置遺失」候選在修復後仍留於收件箱，需靠人眼發現 | ExpeL / ACE Curator |
| **價值量測** | 僅有體量指標（`memoryChars/4000`、`skill-budget` 字元數） | 缺「**品質與 ROI 指標**」：無信噪比、無重複踩坑率、無技能命中率、無 token 壓縮比 | SkillRL / ACE |

### 2.2 優化規格草案（v2 演進藍圖，本輪不實作）

#### A. 外部訊號觸發層（External Signal Triggers，取代純回覆正則）

定義 3 類高信噪比外部事件作為沉澱候選觸發源（只產出「待審草稿／提示」，**絕不直接自動寫入 `MEMORY.md`**）：

1. **測試紅轉綠訊號（`test_red_to_green`）**：同一會話內某測試命令先 exit 非 0、經修改後轉為 exit 0 且耗時/迭代 ≥ 2 輪 → 提示記錄「失敗根因 + 繞法」進 `inbox/`（附失敗與通過命令作為 `evidence`）。
2. **審查退回／應修訊號（`review_finding`）**：`docs/review/ZCODE_*.md` 出現「退回」或 `阻擋`/`應修` 項（如本次 `R1-R3`、`hook-fail-open` 並發誤紅）→ 修復提交時強制提示決定「進 `MEMORY.md` 坑條目」或「併入既有 skill」。
3. **使用者顯式糾正訊號（`user_correction`）**：使用者明確更正代理假設或拍板新紅線 → 標記高優先候選（`confidence: "high"`, `signal: "user_correction"`）。

#### B. 入庫驗證閘（Admission Gate）

- **記憶候選（`inbox/*.json`）**：新增可選 `verify` 欄位（`{ kind: "file_exists"|"command"|"commit", ref: "..." }`）；蒸餾前 `audit` 自動重驗 `verify`——驗證失敗者標 `UNVERIFIED`，不允許直接無確認併入 `MEMORY.md`。
- **技能沉澱（`SKILL.md`）**：對齊 Voyager／SkillWeaver，新增技能須附至少 1 條可執行驗證指令或測試用例（或顯式標註 `manual-verify` 原因），並過 `skill-budget --lint`＋`--cost` 預算檢查。

#### C. 命中回饋計分（Utility Ledger，借鑑 ExpeL）

- 在 `.agents/memory/.utility.json`（或本機 `~/.zcode/hooks/memory-utility.jsonl`，不污染 `MEMORY.md` 正文）為每條記憶 ID 與技能名維護輕量計數：`{ hits, upvotes, downvotes, lastUsedAt }`。
- **加分（`UPVOTE`）**：會話中明確引用該技能/記憶且任務一次通過審查或測試。
- **扣分（`DOWNVOTE`）**：依循該條目仍失敗、或被使用者/審查指出條目過時或誤導。
- **注入排序加權**：`rankAndSelectMemory()` 在 `[pin]` 與路徑親和之外納入 `utilityScore = upvotes - 2 * downvotes`，高誤導條目自動降權。

#### D. 矛盾偵測與結構化 Delta 退役（借鑑 ACE Curator）

- 蒸餾從「整檔重寫」升級為 **Delta Operations**（`ADD` / `EDIT` / `SUPERSEDE` / `ARCHIVE`），防 brevity bias 與 context collapse。
- **自動退役候選條件**（任一觸發即在 `audit` 列出建議歸檔）：
  1. `downvotes >= 2` 且 `downvotes > upvotes`；
  2. 引用路徑已不存在（既有斷徑檢查）；
  3. 超過 90 天零命中且非 `[pin]`；
  4. 收件箱新候選與既有條目存在同檔／同鍵衝突（如 `metadataBudget` 遺失 vs 已回填 `30000`），自動標記待裁決。

#### E. 價值量測指標（Value Metrics，進 `healthcheck` M 面或 `/memory-loop audit --metrics`）

| 指標 | 定義 | 目標健康線 |
|---|---|---|
| **沉澱信噪比（SNR）** | 蒸餾併入條數 ÷ 收件箱總候選數 | ≥ 60%（對比舊全自動抓取 1.1%） |
| **驗證入庫率** | 帶有效 `evidence`/`verify` 之條目占比 | ≥ 85% |
| **重複踩坑率** | 30 天內審查/CI 再發既有 `MEMORY.md` 或 skill 已記錄坑的次數 | 趨近 0 |
| **條目存活與命中率** | 30 天內至少被引用 1 次的活躍條目比例 | ≥ 40%（低於則觸發剪枝） |
| **上下文壓縮比** | `MEMORY.md` 字元數 ÷ 涵蓋事實條數（或與原始候選總字數之比） | 維持 ≤ 4,000 字且無細節崩塌 |

---

## 三、開源命名候選（10 個，含 npm 與 GitHub 即時佔用實查）

> **實查方式（2026-12-31 11:33 +08）**：即時呼叫 `https://registry.npmjs.org/<name>`（404 = FREE）、`https://api.github.com/users/<name>`（404 = FREE）與 `https://api.github.com/search/repositories?q=<name>+in:name`（註：部分後批候選受 GitHub 未驗證 search API 速率限制未回傳 repo 數，標為「未查限流」；`agentloom` 實測 npm 與 GitHub 皆 TAKEN 且 60 同名 repo，已剔除）。

| # | 候選名 | 核心寓意（對應痛點） | npm 佔用 | GitHub User/Org | GitHub 同名 Repo | 品牌/拼寫/混淆風險（1–5，5 最佳） | 總評 |
|---|---|---|---|---|---|---|---|
| 1 | **`siltloop`** | **Silt（沉積沃土）＋ Loop（閉環）**：過濾雜訊只留肥沃沉積，跨 IDE 記憶與技能閉環進化 | **FREE** | **FREE** | 未查限流（低機率） | 4.8（短、好唸、意象精準、零俗套） | **⭐ 強烈推薦** |
| 2 | **`harnsieve`** | **Harn(ess) ＋ Sieve（篩）**：跨多 agent harness 篩去 90% 雜訊、只留真知與可驗證技能 | **FREE** | **FREE** | **0（無同名）** | 4.6（極高辨識度、雙平台全空；略偏工程詞） | **⭐ 強烈推薦** |
| 3 | **`cortexkiln`** | **Cortex（皮層記憶）＋ Kiln（窯爐燒製）**：把散落經驗高溫燒製成跨 IDE 耐久記憶與技能 | **FREE** | **FREE** | **0（無同名）** | 4.5（張力強、雙平台全空；略長 10 字母） | **⭐ 強烈推薦** |
| 4 | **`agentsilt`** | **Agent ＋ Silt（沉積）**：直指 Agent 經驗沉積層 | **FREE** | **FREE** | 未查限流 | 4.3（直觀，但 `agent*` 開頭易與生態大批專案混在一起） | 備選 |
| 5 | **`memkiln`** | **Mem(ory) ＋ Kiln（窯）**：記憶燒製蒸餾，呼應 `memory-loop`＋`skill-forge` | **FREE** | **FREE** | 未查限流 | 4.2（極短 7 字母，但偏重記憶、較未涵蓋多 harness 安裝） | 備選 |
| 6 | **`distilkit`** | **Distil(l) ＋ Kit**：經驗與技能蒸餾工具組 | **FREE** | **FREE** | 未查限流 | 4.0（語義透明，英式 `distil` 拼法有輕微拼錯風險） | 備選 |
| 7 | **`skillstratum`** | **Skill ＋ Stratum（地層）**：分層沉積（inbox → MEMORY/topics → skills） | **FREE** | **FREE** | 未查限流 | 3.9（精準但 12 字母偏長，CLI 敲字累） | 備選 |
| 8 | **`harnloop`** | **Harn(ess) ＋ Loop**：多 harness 記憶與技能閉環 | **FREE** | **FREE** | 未查限流 | 3.8（短，但 `harn` 縮寫對初次見面者不夠直覺） | 備選 |
| 9 | **`agentloam`** | **Agent ＋ Loam（沃土）**：讓沉澱經驗滋養技能成長 | **FREE** | **FREE** | 未查限流 | 3.8（文學感好，但較難一眼聯想到 CLI／蒸餾工具） | 備選 |
| 10 | **`agentsieve`** | **Agent ＋ Sieve（篩）**：過濾 agent 經驗雜訊 | **FREE** | **FREE** | **2（已有同名 repo）** | 3.5（語義最直白，但已有 2 個同名 GitHub repo 有混淆風險） | 備選 |

### 推薦前三（與定位對齊）

1. **首選：`siltloop`**（`npx siltloop` / `github.com/<owner>/siltloop`）
   - **理由**：8 字母好敲好記，npm 與 GitHub User/Org 全空；「Silt（沉澱）」精準對應本專案「拒絕雜訊自動抓取、只留高價值沉積」的核心哲學，「Loop」延續 `memory-loop` 閉環心智，涵蓋跨 IDE 記憶、經驗沉澱與技能演化全套願景。
2. **次選：`harnsieve`**（`npx harnsieve`）
   - **理由**：實測 npm、GitHub User/Org 與 GitHub Repo **三處皆完全空白（0 同名）**；同時點出「多 Harness 安裝」與「經驗過篩（Sieve）」兩大產品主軸，極具差異化與可搜尋性。
3. **第三選：`cortexkiln`**（`npx cortexkiln`）
   - **理由**：同樣 **三處皆完全空白（0 同名）**；意象鮮明（「把原始經驗進窯燒成耐久皮層知識」），適合強調 RSI 自主學習與知識蒸餾的品牌路線。

> **後續核對提醒**：拍板前建議在登入態 GitHub 再次確認首選名（如 `siltloop`）之全域 repo 搜尋結果與商標檢索，避免未驗證 API 限流造成盲區。

---

## 四、來源索引

1. Wang et al. (2023), *Voyager: An Open-Ended Embodied Agent with Large Language Models*, arXiv:2305.16291.
2. Shinn et al. (NeurIPS 2023), *Reflexion: Language Agents with Verbal Reinforcement Learning*, arXiv:2303.11366.
3. Zhao et al. (AAAI 2024), *ExpeL: LLM Agents Are Experiential Learners*, arXiv:2308.10144.
4. Wang et al. (ICML 2024), *Agent Workflow Memory*, arXiv:2409.07429.
5. Zheng et al. (Apr 2025), *SkillWeaver: Web Agents can Self-Improve by Discovering and Honing Skills*, arXiv:2504.07079.
6. Aiming Lab (2026 / NeurIPS 2026), *SkillRL: Evolving Agents via Recursive Skill-Augmented Reinforcement Learning*.
7. Zhang et al. (ICLR 2026), *ACE: Agentic Context Engineering — Evolving Contexts for Self-Improving Language Models*.
8. 本倉實證：`README.md`（`memory-loop` 511 候選失敗實測數據）、`docs/linkage-map.md`、`docs/MULTI_HARNESS_INSTALLER_SPEC.md`。
9. 命名佔用即時實查：2026-12-31 11:33 (+08) 查詢 `https://registry.npmjs.org/` 與 `https://api.github.com/`。
