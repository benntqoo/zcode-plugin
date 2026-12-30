// entrypoints.mjs 直调测试 —— 核心是 M1 的 parity 不变量回归：
// 死行判定必须与 check-doc-budget.py 的 `_is_completed_row` 同语义
// （剥反引号 span 后整行找 ~~，单个即死）。2026-11-15 修的就是这三处漂移。
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import {
  BUDGET_DEFAULTS,
  buildEntrypointBlocks,
  loadBudgetConfig,
  loadEntrypoints,
  resolveInside,
  safeRelPath,
  sliceRegion,
} from "../plugins/project-guardrails/hooks/lib/entrypoints.mjs";

// 本进程建过的夹具目录，进程退出时兜底再清一遍。用例本该在 finally 里自己删；
// 2026-11-30 有三条新用例漏了 try/finally，每跑一次漏 5 个目录、一天攒下 95 个。
const MADE_REPOS = [];
process.on("exit", () => {
  for (const root of MADE_REPOS) {
    try {
      rmSync(root, { recursive: true, force: true });
    } catch {}
  }
});

function tmpRepo(files) {
  const root = mkdtempSync(join(tmpdir(), "guardrails-ep-"));
  MADE_REPOS.push(root);
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(root, rel);
    mkdirSync(join(abs, ".."), { recursive: true });
    writeFileSync(abs, content);
  }
  return root;
}

// 四行账本：①正常活跃 ②单个 ~~（Python 判死）③~~ 在备注格（Python 判死）
// ④~~ 在反引号 span 里（Python 豁免）。两处「死」两处「活」，一处都不能错。
const LEDGER = [
  "## 待办账本",
  "",
  "| 状态 | 事项 | 来源段 | 备注 |",
  "|---|---|---|---|",
  "| 🔴 待办 | 正常活跃行 | 一 | — |",
  "| 🟡 挂起 | 半个删除线~~ | 二 | — |",
  "| 🔴 待办 | 波浪线在备注格 | 三 | 见~~旧~~记录 |",
  "| 🔴 待办 | 反引号里引用语法 | 四 | 语法是 `~~text~~` 字面量 |",
  "",
  "## 一、正文起点",
  "",
  "正文。",
].join("\n");

const BUDGET = JSON.stringify({ ledger: { path: "handoff.md", from: "^## 待办账本", to: "^## 一、" } });

// Python 真源闸（本机装了 doc-protocol 才跑；CI 上没有则 skip，靠上面 JS 断言兜底）
const PY_SCRIPT =
  existsSync(join(homedir(), ".agents", "skills", "doc-protocol", "assets", "check-doc-budget.py"))
    ? join(homedir(), ".agents", "skills", "doc-protocol", "assets", "check-doc-budget.py")
    : join(homedir(), ".zcode", "skills", "doc-protocol", "assets", "check-doc-budget.py");
const PY = ["python", "python3"].find((cmd) => !spawnSync(cmd, ["--version"], { encoding: "utf-8" }).error);

test("M1 回归：死行判定与 Python 同语义（2 死 2 活，三场景各就各位）", () => {
  const root = tmpRepo({ "handoff.md": LEDGER, "doc-budget.json": BUDGET });
  try {
    const blocks = buildEntrypointBlocks(root, loadEntrypoints(root).specs).join("\n");
    // 预算块：两行死行，一个不多一个不少
    assert.match(blocks, /活账本 .+\(2 死行\)/);
    // 表格块：只剩 ①④，②③ 被判死丢弃
    assert.match(blocks, /待办 2 项/);
    assert.match(blocks, /正常活跃行/);
    assert.match(blocks, /反引号里引用语法/);
    assert.doesNotMatch(blocks, /半个删除线/);
    assert.doesNotMatch(blocks, /波浪线在备注格/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("Python 真源闸对同一夹具报同样的死行数（本机装了 doc-protocol 才跑）", { skip: !PY || !existsSync(PY_SCRIPT) }, () => {
  const root = tmpRepo({ "handoff.md": LEDGER, "doc-budget.json": BUDGET });
  try {
    const r = spawnSync(PY, ["-I", "-X", "utf8", PY_SCRIPT, "--root", root], {
      encoding: "utf-8",
      env: { ...process.env, PYTHONUTF8: "1" }, // 注意：-I 隔离模式忽略 PYTHON* env，真正起作用的是 -X utf8
    });
    assert.equal(r.status, 1); // 夹具含死行 → 闸退出 1 是预期
    const json = JSON.parse(r.stdout); // 非 tty 下只输出 JSON
    const v = (json.violations ?? []).find((x) => x.code === "ledger.completed_rows");
    assert.ok(v, JSON.stringify(json).slice(0, 300));
    assert.match(v.message, /2 行/); // 与 JS 侧「2 死行」合流
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// `to` 未设（显式写 "to": null）时两侧必须给同一个区间（2026-11-30 用户拍板：以钩子为准）。
// 此前这里是一条「分叉守卫」—— python 读到文件末尾、钩子止于下一个同级标题，测试把不一致钉住。
// 现在 python 也止于同级或更高级标题，这条改成一致性断言：任一侧再变，这里会红。
// 同一夹具在 bash 套件里对**仓库源**脚本再跑一遍（A21）；这里对账的是**安装态**脚本。
test("ledger.to 为空时两侧区间一致 —— 都止于下一个同级标题，正文区的表格行不算账本（本机装了 doc-protocol 才跑）", { skip: !PY || !existsSync(PY_SCRIPT) }, () => {
  // 账本段（区间应当正好是它）与其后的日志段分开写：期望的行数由数组给出，不靠数
  const ledgerPart = [
    "## 待办账本",
    "",
    "| 状态 | 事项 | 来源段 |",
    "|---|---|---|",
    "| 🔴 待办 | 账本里的活行 | 一 |",
    "| 🔴 待办 | 账本里的死行~~ | 二 |",
    "",
  ];
  const logPart = [
    "## 2026-11-28(第1段)日志",
    "",
    "| 状态 | 事项 |",
    "|---|---|",
    "| ✅ 正文区表格里的死行~~ | 三 |",
    "",
  ];
  const root = tmpRepo({
    "doc-budget.json": JSON.stringify({ ledger: { path: "handoff.md", from: "## 待办账本", to: null } }),
    "handoff.md": [...ledgerPart, ...logPart].join("\n"),
  });
  try {
    // 钩子侧：区间止于 `## 2026-…`，只看到账本里的那 1 行死行
    const blocks = buildEntrypointBlocks(root, loadEntrypoints(root).specs).join("\n");
    assert.match(blocks, /活账本 .+\(1 死行\)/);
    const hookBytes = Number(/活账本 (\d+) B/.exec(blocks)?.[1]); // 夹具很小，fmtSize 输出整数字节
    assert.ok(Number.isInteger(hookBytes), blocks);

    // python 侧：同一个区间、同样的数（钩子的体量块只给字节与死行，两侧就比这两项）
    const r = spawnSync(PY, ["-I", "-X", "utf8", PY_SCRIPT, "--root", root], {
      encoding: "utf-8",
      env: { ...process.env, PYTHONUTF8: "1" },
    });
    const json = JSON.parse(r.stdout);
    const ledger = json.report.ledger;
    const v = (json.violations ?? []).find((x) => x.code === "ledger.completed_rows");
    assert.ok(v, JSON.stringify(json).slice(0, 300));
    assert.match(v.message, /1 行/);
    assert.equal(ledger.completedRows, 1, "死行：只有账本里的那一行");
    assert.equal(ledger.region.lines, ledgerPart.length, "区间：从 `## 待办账本` 到下一个 `## ` 之前");
    assert.equal(ledger.bytes, hookBytes, "区间字节两侧相同");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// `from` / `to` 写成非法正则时两侧同语义（2026-11-30）：钩子的 makeMatcher 回退成字面量前缀匹配、照常注入，
// python 此前 re.compile 直接抛错、整个闸崩掉（exit 1、没有 JSON 报告）。现在闸同样回退，并留一条 warning。
test("ledger.from 不是合法正则时两侧一致 —— 都回退成字面量前缀匹配，闸不崩并留一条 warning（本机装了 doc-protocol 才跑）", { skip: !PY || !existsSync(PY_SCRIPT) }, () => {
  // 夹具只留账本一项检查：交接文档指到夹具位置，其余三节显式关掉 ——
  // 否则「文档缺失」「段头不合规」会让闸 exit 1，把真正要验的东西盖住（第一版就是这么红的）。
  const budget = (ledger) => ({
    documents: [{ id: "handoff", path: "handoff.md", required: true }],
    addenda: { enabled: false },
    segmentHeader: { enabled: false },
    archive: { enabled: false },
    ledger,
  });
  const run = (ledger, handoff) => {
    const root = tmpRepo({ "doc-budget.json": JSON.stringify(budget(ledger)), "handoff.md": handoff });
    try {
      const blocks = buildEntrypointBlocks(root, loadEntrypoints(root).specs).join("\n");
      const r = spawnSync(PY, ["-I", "-X", "utf8", PY_SCRIPT, "--root", root], {
        encoding: "utf-8",
        env: { ...process.env, PYTHONUTF8: "1" },
      });
      return { blocks, hookBytes: Number(/活账本 (\d+) B/.exec(blocks)?.[1]), status: r.status, stdout: r.stdout, stderr: r.stderr };
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  };
  const BAD_FROM = "## 待办账本(未闭合";

  // ① from 非法：字面量能命中标题，区间止于下一个同级标题
  const ledgerPart = [
    "## 待办账本(未闭合",
    "",
    "| 状态 | 事项 | 来源段 |",
    "|---|---|---|",
    "| 🔴 待办 | 活行甲 | 一 |",
    "| 🔴 待办 | 活行乙 | 二 |",
    "",
  ];
  const first = run({ from: BAD_FROM, to: null }, [...ledgerPart, "## 2026-11-30(第9段)日志", "", "正文。", ""].join("\n"));
  assert.ok(Number.isInteger(first.hookBytes), first.blocks);
  assert.equal(first.status, 0, `闸不该崩、也不该有别的原因报红：\n${first.stderr}`);
  const json = JSON.parse(first.stdout); // 修前这里是空的：闸崩了没有任何报告
  assert.deepEqual(json.violations, []);
  assert.deepEqual(json.warnings.map((w) => w.code), ["ledger.from_not_regex"], "回退要留痕");
  assert.equal(json.report.ledger.region.lines, ledgerPart.length, "区间与钩子相同：字面量命中的标题到下一个 `## ` 之前");
  assert.equal(json.report.ledger.bytes, first.hookBytes, "区间字节两侧相同");

  // ② to 非法：字面量匹配不到任何行 ⇒ 两侧都读到文件末尾
  const second = run({ from: "^## 待办账本", to: "(坏" }, ["## 待办账本", "", "| 状态 | 事项 |", "|---|---|", "| 🟡 挂起 | 活行 |", ""].join("\n"));
  assert.ok(Number.isInteger(second.hookBytes), second.blocks);
  assert.equal(second.status, 0, `闸不该崩：\n${second.stderr}`);
  const json2 = JSON.parse(second.stdout);
  assert.deepEqual(json2.warnings.map((w) => w.code), ["ledger.to_not_regex"]);
  assert.equal(json2.report.ledger.bytes, second.hookBytes, "区间字节两侧相同");
});

test("表头与分隔行不算数据行；✅ 行静默丢弃不计入无状态", () => {
  const root = tmpRepo({
    "doc-budget.json": JSON.stringify({ ledger: { path: "handoff.md", from: "^## 待办账本" } }),
    "handoff.md": [
      "## 待办账本",
      "",
      "| 状态 | 事项 |",
      "|---|---|",
      "| ✅ | 已完成不该出现在活表 |",
      "| 没有符号的行 | 也丢但要计数 |",
      "| 🔴 待办 | 唯一活行 |",
      "",
    ].join("\n"),
  });
  try {
    const blocks = buildEntrypointBlocks(root, loadEntrypoints(root).specs).join("\n");
    assert.match(blocks, /待办 1 项/);
    assert.match(blocks, /唯一活行/);
    assert.doesNotMatch(blocks, /已完成不该出现/);
    // 无状态行计入「未列出」提示
    assert.match(blocks, /1 行无状态符号未列出/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("loadEntrypoints：没写 → 内置约定；写 [] → 明确关掉；坏条目丢该条", () => {
  const root = tmpRepo({ "handoff.md": LEDGER, "doc-budget.json": BUDGET });
  try {
    const conv = loadEntrypoints(root);
    assert.equal(conv.explicit, false);
    assert.equal(conv.specs.length, 2); // 账本索引 + 体量

    mkdirSync(join(root, ".agents"), { recursive: true });
    writeFileSync(join(root, ".agents", "guardrails.json"), JSON.stringify({ entrypoints: [] }));
    const off = loadEntrypoints(root);
    assert.equal(off.explicit, true);
    assert.equal(off.specs.length, 0);

    writeFileSync(
      join(root, ".agents", "guardrails.json"),
      JSON.stringify({
        entrypoints: [{ id: "bad-kind", kind: "nope", file: "handoff.md" }, null, { id: "ok", file: "handoff.md" }],
      }),
    );
    const cfg = loadEntrypoints(root);
    assert.equal(cfg.explicit, true);
    assert.equal(cfg.specs.length, 1);
    assert.equal(cfg.specs[0].id, "ok");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("loadBudgetConfig：JSON 坏 → 默认；部分配置合并不丢默认字段", () => {
  const root = tmpRepo({ "doc-budget.json": "{broken json" });
  try {
    // 默认值里的 ledger.path 是 null（= 跟随交接文档），返回的必须是**解析后**的有效路径
    const dflt = loadBudgetConfig(root);
    assert.equal(dflt.ledger.path, BUDGET_DEFAULTS.documents[0].path, "没配置时账本载体 = 默认的交接文档位置");
    assert.deepEqual(dflt, {
      ...BUDGET_DEFAULTS,
      ledger: { ...BUDGET_DEFAULTS.ledger, path: BUDGET_DEFAULTS.documents[0].path },
    });
    assert.equal(BUDGET_DEFAULTS.ledger.path, null, "解析不能改到 BUDGET_DEFAULTS 本身");
    writeFileSync(join(root, "doc-budget.json"), JSON.stringify({ ledger: { maxBytes: 999 } }));
    const cfg = loadBudgetConfig(root);
    assert.equal(cfg.ledger.maxBytes, 999);
    assert.equal(cfg.ledger.maxLines, BUDGET_DEFAULTS.ledger.maxLines); // 未覆盖字段留默认
    assert.deepEqual(cfg.documents, BUDGET_DEFAULTS.documents);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("safeRelPath/resolveInside：绝对路径、盘符、.. 穿越一律拒绝；钉在 root 内", () => {
  assert.equal(safeRelPath("/etc/passwd"), null);
  assert.equal(safeRelPath("C:\\Windows\\system32"), null);
  assert.equal(safeRelPath("docs/../../secret"), null);
  assert.equal(safeRelPath("docs/handoff.md"), "docs/handoff.md");

  const base = mkdtempSync(join(tmpdir(), "guardrails-ri-"));
  try {
    const inside = resolveInside(base, "docs/handoff.md");
    assert.ok(inside && inside.startsWith(base));
    assert.equal(resolveInside(base, "../outside"), null);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test("sliceRegion：from 为 ## 时 ### 子分组不算终止（表格挂在子标题下也能读到）", () => {
  const lines = ["## 待办账本", "### 分组", "| 🔴 待办 | x |", "## 二、后续"];
  const { start, end } = sliceRegion(lines, { from: "## 待办账本" });
  assert.equal(start, 0);
  assert.equal(end, 3); // 止于同级 ## 二、，### 分组 不截断
});

test("sliceRegion：配了 to 只认 to；正则 from 编译失败回退字面量前缀", () => {
  const lines = ["## 一", "内容", "## 二", "更多"];
  assert.equal(sliceRegion(lines, { from: "## 一", to: "^## 二" }).end, 2);
  // 「表（草稿」含未配对括号 → 编译失败 → startsWith 字面量兜底
  const lit = ["## 表（草稿", "| 🔴 | x |", "## 下节"];
  const r = sliceRegion(lit, { from: "## 表（草稿" });
  assert.equal(r.start, 0);
  assert.equal(r.end, 2);
});

// ---- ⏳ 过期天数（2026-11-30）----

// 标题取得是前两格里「剥掉状态符号后更长」的那格，所以夹具的标题都写得比日期长。
const pad2 = (n) => String(n).padStart(2, "0");
const mdOf = (d) => `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const isoOf = (d) => `${d.getFullYear()}-${mdOf(d)}`;
const row = (status, title) => `| ${status} | ${title} | 一 | — |`;

test("⏳ 过期天数：ISO 与 MM-DD 两种写法都认；非法片段不挡住后面的合法日期；未到期 / 无日期不标", () => {
  const now = new Date();
  const past = new Date(now);
  past.setDate(past.getDate() - 29);
  const future = new Date(now);
  future.setDate(future.getDate() + 1);
  // MM-DD 补的是**本年度**：
  //   - 过去日期跨年（今天在 1 月、past 在去年 12 月）→ 补本年度落到年底 ⇒ 未到期；
  //   - 未来日期跨年（今天是 12-31、future 在明年 1 月）→ 补本年度落到年初 ⇒ 已过期 N 天（平年 364 / 闰年 365）。
  const mdPastIsOverdue = past.getFullYear() === now.getFullYear();
  const mdFutureOverdueDays =
    future.getFullYear() !== now.getFullYear()
      ? Math.floor((now - new Date(now.getFullYear(), future.getMonth(), future.getDate())) / 86400000)
      : 0;

  const root = tmpRepo({
    ".agents/HANDOFF.md": [
      "## 待办账本",
      "",
      "| 状态 | 事项 | 来源段 | 备注 |",
      "|---|---|---|---|",
      row(`⏳ ${isoOf(past)}`, "日期是 ISO 写法的冒烟行"),
      row(`⏳ ${mdOf(past)}`, "日期是 MM-DD 写法的冒烟行"),
      row(`⏳ ${mdOf(future)}`, "MM-DD 写法但还没到期"),
      row(`⏳ ${isoOf(future)}`, "ISO 写法但还没到期"),
      row(`⏳ 2026-11`, "只有年月没有具体日"),
      row("⏳ 等待", "完全没写日期"),
      "",
    ].join("\n"),
  });
  try {
    const blocks = buildEntrypointBlocks(root, loadEntrypoints(root).specs).join("\n");
    assert.match(blocks, /⏳过期 29 天\] 日期是 ISO 写法的冒烟行/); // 年份明确，按它算
    // 回归点：`2026-11-01` 以前先撞上非法的 `26-11` 就判「无日期」
    assert.match(blocks, mdPastIsOverdue ? /⏳过期 29 天\] 日期是 MM-DD 写法的冒烟行/ : /\[⏳\] 日期是 MM-DD 写法的冒烟行/);
    assert.match(
      blocks,
      mdFutureOverdueDays > 0
        ? new RegExp(`⏳过期 ${mdFutureOverdueDays} 天\\] MM-DD 写法但还没到期`)
        : /\[⏳\] MM-DD 写法但还没到期/,
    );
    assert.match(blocks, /\[⏳\] ISO 写法但还没到期/);
    assert.match(blocks, /\[⏳\] 只有年月没有具体日/);
    assert.match(blocks, /\[⏳\] 完全没写日期/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// ---- `from` 写成正则时的终止层级（2026-11-30）----

test("sliceRegion：from 是正则时，终止层级取自命中的标题行（### 子分组同样不截断）", () => {
  const lines = ["## 待办账本", "### 分组", "| 🔴 待办 | x |", "### 另一分组", "| 🔴 待办 | y |", "## 二、后续"];
  const { start, end } = sliceRegion(lines, { from: "^##\\s+待办账本" });
  assert.equal(start, 0);
  assert.equal(end, 5); // 止于同级 ## 二、；两个 ### 子分组都在区间内
});

test("sliceRegion：from 正则没命中、或命中的不是标题 → 仍按任意标题终止（行为不变）", () => {
  // 没命中 → 从文件头起，层级无从取，任意标题即止
  const miss = ["# 标题", "## 待办账本", "| 🔴 待办 | x |"];
  assert.deepEqual(sliceRegion(miss, { from: "^##\\s+不存在" }), { start: 0, end: 1 });
  // 命中的是正文行而不是标题 → 同样任意标题即止
  const body = ["引言：待办账本", "### 分组", "| 🔴 待办 | x |", "## 二、后续"];
  assert.deepEqual(sliceRegion(body, { from: "^引言" }), { start: 0, end: 1 });
});

test("端到端：ledger.from 写成正则且 to 为空 → 挂在 ### 下的账本行照常注入", () => {
  const root = tmpRepo({
    ".agents/HANDOFF.md": [
      "## 待办账本",
      "### 分组甲",
      "| 状态 | 事项 | 来源段 |",
      "|---|---|---|",
      "| 🔴 待办 | 子分组甲的活行 | 一 |",
      "### 分组乙",
      "| 状态 | 事项 | 来源段 |",
      "|---|---|---|",
      "| 🔴 待办 | 子分组乙的活行 | 二 |",
      "",
    ].join("\n"),
    "doc-budget.json": JSON.stringify({
      ledger: { path: ".agents/HANDOFF.md", from: "^##\\s+待办账本", to: null },
    }),
  });
  try {
    const blocks = buildEntrypointBlocks(root, loadEntrypoints(root).specs).join("\n");
    assert.match(blocks, /待办 2 项/);
    assert.match(blocks, /子分组甲的活行/);
    assert.match(blocks, /子分组乙的活行/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// ---- 派生节跟随交接文档（2026-11-30）----
// 交接文档挪到别处时，仓库只需覆盖 documents 里 handoff 的 path；ledger / addenda / segmentHeader
// 没显式给 path 的就跟着走（钩子侧只消费 ledger）。与 check-doc-budget.py 的 `_resolve_derived_paths` 同语义。
// 此前三节的默认 path 各写死一份：仓库只改 documents 时它们不跟过去，Python 三项「未检」而 exit 0，
// 钩子的零配置注入也不生效。

const MOVED = "docs/HANDOFF.md";
// 只写 id / path —— 挪交接文档位置时最自然的写法。阈值与 required 由合并从默认补回（2026-11-30 起；
// 此前是整列表替换，这样写会把它们丢掉，所以老用例只能把默认值原样抄一遍）
const MOVED_DOC = { id: "handoff", path: MOVED };
const MOVED_BUDGET = (extra = {}) => JSON.stringify({ documents: [MOVED_DOC], ...extra });

test("loadBudgetConfig：只声明 documents 的 handoff 路径 → ledger.path 跟过去（缺省 / null / 空串都算没指定）", () => {
  const cases = [
    ["只有 documents", MOVED_BUDGET(), BUDGET_DEFAULTS.ledger.maxBytes],
    ["ledger 只给了阈值", MOVED_BUDGET({ ledger: { maxBytes: 999 } }), 999],
    ["ledger.path 写成 null", MOVED_BUDGET({ ledger: { path: null } }), BUDGET_DEFAULTS.ledger.maxBytes],
    ["ledger.path 写成空白", MOVED_BUDGET({ ledger: { path: "  " } }), BUDGET_DEFAULTS.ledger.maxBytes],
  ];
  for (const [name, cfg, maxBytes] of cases) {
    const root = tmpRepo({ "doc-budget.json": cfg });
    try {
      const c = loadBudgetConfig(root);
      assert.equal(c.ledger.path, MOVED, name);
      assert.equal(c.ledger.maxBytes, maxBytes, `${name}：其余字段照常合并`);
      assert.equal(c.ledger.maxLines, BUDGET_DEFAULTS.ledger.maxLines, name);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
});

test("loadBudgetConfig：显式写的 ledger.path 不被跟随逻辑覆盖 —— 哪怕写的正是默认值", () => {
  // 交接文档在 docs/ 下，账本却被人明确指回默认位置：这时必须听人的。
  // 这也是默认值必须用 null 作哨兵、不能写死路径的原因 —— 合并后分不清「默认」和「显式写的同一个值」。
  const root = tmpRepo({ "doc-budget.json": MOVED_BUDGET({ ledger: { path: ".agents/HANDOFF.md" } }) });
  try {
    assert.equal(loadBudgetConfig(root).ledger.path, ".agents/HANDOFF.md");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("loadBudgetConfig：documents 里没有 handoff 条目 → 派生节退回默认的交接文档位置", () => {
  const root = tmpRepo({ "doc-budget.json": JSON.stringify({ documents: [{ id: "notes", path: MOVED }] }) });
  try {
    assert.equal(loadBudgetConfig(root).ledger.path, BUDGET_DEFAULTS.documents[0].path);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("端到端：交接文档挪到 docs/ 且只声明 documents → 零配置注入生效，账本块与体量块都指向新位置", () => {
  const root = tmpRepo({ [MOVED]: LEDGER, "doc-budget.json": MOVED_BUDGET() });
  try {
    const blocks = buildEntrypointBlocks(root, loadEntrypoints(root).specs).join("\n");
    assert.match(blocks, /待办 2 项/);
    assert.match(blocks, /待办账本（docs\/HANDOFF\.md:\d+-\d+ 行）/);
    assert.match(blocks, /HANDOFF \d+ 行\/\d+ (B|KB)/, "体量块仍报交接文档");
    assert.match(blocks, /活账本 .+\(2 死行\)/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("跨侧：同一夹具下 Python 三检都落在交接文档上，死行数与钩子一致（此前三项「未检」而 exit 0）", { skip: !PY || !existsSync(PY_SCRIPT) }, () => {
  const root = tmpRepo({ [MOVED]: LEDGER, "doc-budget.json": MOVED_BUDGET() });
  try {
    const r = spawnSync(PY, ["-I", "-X", "utf8", PY_SCRIPT, "--root", root], {
      encoding: "utf-8",
      env: { ...process.env, PYTHONUTF8: "1" },
    });
    assert.equal(r.status, 1, r.stderr ?? ""); // 夹具含死行 → 闸必须红；此前是「三项未检 + exit 0」的假绿
    const { report, violations } = JSON.parse(r.stdout);
    assert.equal(report.ledger.exists, true, "账本检查应落在交接文档上");
    assert.equal(report.ledger.path, MOVED);
    assert.notEqual(report.addenda.exists, false, "补记节应跟随交接文档");
    assert.notEqual(report.segmentHeader.exists, false, "段头节应跟随交接文档");
    assert.equal(report.ledger.completedRows, 2, "与钩子侧「2 死行」合流");
    assert.ok(violations.some((x) => x.code === "ledger.completed_rows"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// doc-budget.json 的 documents 按 id 合并（2026-11-30）。
// 此前是整列表替换：仓库只写 [{ id, path }] 挪交接文档的位置，maxLines / maxBytes / required 就全丢了 ——
// 体量检查与「缺席 = 红」被静默关掉。现在清单里带 id 的条目与默认里同 id 的条目做字段合并（默认为底、
// 仓库覆盖）；没写的 id 不检查（仓库写的是完整清单，这一点与此前一致）。

const DEFAULT_HANDOFF = BUDGET_DEFAULTS.documents.find((d) => d.id === "handoff");

test("loadBudgetConfig：documents 按 id 合并 —— 只写 id / path 不再丢阈值", () => {
  const root = tmpRepo({
    "doc-budget.json": JSON.stringify({ documents: [{ id: "handoff", path: "docs/HANDOFF.md" }] }),
  });
  try {
    const cfg = loadBudgetConfig(root);
    const handoff = cfg.documents.find((d) => d.id === "handoff");
    assert.equal(handoff.path, "docs/HANDOFF.md", "仓库写的路径生效");
    assert.equal(handoff.maxLines, DEFAULT_HANDOFF.maxLines, "行数上限从默认补回");
    assert.equal(handoff.maxBytes, DEFAULT_HANDOFF.maxBytes, "字节上限从默认补回");
    // required 不在这里断言：钩子的默认条目不带它（钩子只显示体量、不判缺席），补回与否见下面那条跨侧用例
    assert.ok(!cfg.documents.some((d) => d.id === "instructions"), "没写的 id 不检查（完整清单，与此前一致）");
    assert.equal(cfg.ledger.path, "docs/HANDOFF.md", "派生节仍跟着交接文档");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("loadBudgetConfig：仓库显式写的字段优先；默认里没有的 id 原样保留；默认表不被污染", () => {
  const root = tmpRepo({
    "doc-budget.json": JSON.stringify({
      documents: [
        { id: "handoff", path: "docs/HANDOFF.md", maxLines: 100, required: "warn" },
        { id: "extra", path: "NOTES.md", maxBytes: 10 },
        "not-an-object",
      ],
    }),
  });
  try {
    const [handoff, extra, junk] = loadBudgetConfig(root).documents;
    assert.equal(handoff.maxLines, 100, "显式写的行数上限优先");
    assert.equal(handoff.required, "warn", "仓库写的字段原样保留 —— 哪怕默认条目里没有这个字段");
    assert.equal(handoff.maxBytes, DEFAULT_HANDOFF.maxBytes, "没写的字段仍是默认");
    assert.deepEqual(extra, { id: "extra", path: "NOTES.md", maxBytes: 10 }, "默认里没有的 id：原样保留");
    assert.equal(junk, "not-an-object", "不是对象的条目原样保留（由下游各自跳过）");
    assert.equal(DEFAULT_HANDOFF.maxLines, 2000, "默认表没被这次合并改动");
    assert.equal(DEFAULT_HANDOFF.path, ".agents/HANDOFF.md");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("loadBudgetConfig：空数组与非数组仍回退默认（既有行为不变）", () => {
  for (const documents of [[], "nope", null]) {
    const root = tmpRepo({ "doc-budget.json": JSON.stringify({ documents }) });
    try {
      assert.equal(loadBudgetConfig(root).documents, BUDGET_DEFAULTS.documents, JSON.stringify(documents));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
});

test("跨侧：只声明 documents 的 id / path，两侧都按默认阈值判超限、按默认 required 判缺席（本机装了 doc-protocol 才跑）", { skip: !PY || !existsSync(PY_SCRIPT) }, () => {
  // 夹具带一个正常的账本节：否则闸找不到首个二级标题、把整个文件当账本，账本节的超限会混进来
  const body = [
    "# handoff",
    "",
    "## 待办账本",
    "",
    "| 状态 | 事项 | 来源段 | 备注 |",
    "|---|---|---|---|",
    "| 🔴 待办 | 一件事 | 一 | — |",
    "",
    "## 2026-11-30(第1段)某段 — 结果",
    "",
    ...Array(2400).fill((_, i) => `正文行 ${i + 1}`),
    "",
  ];
  const budget = JSON.stringify({ documents: [{ id: "handoff", path: "docs/HANDOFF.md" }] });
  const root = tmpRepo({ "doc-budget.json": budget, "docs/HANDOFF.md": body.join("\n") });
  const run = (dir) => spawnSync(PY, ["-I", "-X", "utf8", PY_SCRIPT, "--root", dir], {
    encoding: "utf-8",
    env: { ...process.env, PYTHONUTF8: "1" },
  });
  try {
    const blocks = buildEntrypointBlocks(root, loadEntrypoints(root).specs).join("\n");
    assert.match(blocks, /HANDOFF \d+ 行\/\d+ KB\(超\)/, "钩子：按默认行数上限判超限");

    const json = JSON.parse(run(root).stdout);
    assert.deepEqual(
      json.violations.map((x) => [x.code, x.limit]),
      [["handoff.lines", DEFAULT_HANDOFF.maxLines]],
      "闸：违规恰好是「交接文档超默认行数上限」—— 修前阈值丢失，这里是一张空表、exit 0",
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }

  // 文件不在：required 从默认补回 ⇒ 缺席是红，不是静默
  const missing = tmpRepo({ "doc-budget.json": budget });
  try {
    const json = JSON.parse(run(missing).stdout);
    assert.ok(json.violations.some((x) => x.code === "handoff.missing"), "闸：交接文档缺失应报红");
  } finally {
    rmSync(missing, { recursive: true, force: true });
  }
});

// 显式写的 ledger.from 一行都没命中 ⇒ 账本区为空（2026-11-30）。
// 协议一直写着「不采用账本表的仓库用 from / to 圈定空区间」，但实现上 from 不到从头算、to 不到到文件尾，
// 两边都匹配不到时两侧都退化成**全文**区间 —— OpenScriptWriter 就是这样配的：闸把整份叙事型交接文档当账本数，
// 开场注入里多出一句「活账本 … (N 死行)」。现在两侧都给出空区间；闸另记一条 warning —— `from` 写错了和
// 有意不要账本在配置上长得一样，不留痕就等于让拼错的正则静默关掉账本检查。
// from 缺省、以及表格块（entrypoints 的 markdown-table）的既有行为都不动。

// 叙事型交接文档：文件头附近有一个带状态符号的表格行，后面才是第一个二级标题
const NARRATIVE = [
  "# HANDOFF",
  "",
  "| 状态 | 事项 |",
  "|---|---|",
  "| 🔴 待办 | 开头的一行 |",
  "",
  "## 一、状态",
  "",
  "正文。",
  "",
];
const budgetFor = (ledger) =>
  JSON.stringify({ documents: [{ id: "handoff", path: "handoff.md" }], addenda: { enabled: false }, segmentHeader: { enabled: false }, archive: { enabled: false }, ledger });
const budgetBlock = (root) => {
  const blocks = buildEntrypointBlocks(root, loadEntrypoints(root).specs).join("\n");
  const at = blocks.indexOf("[entrypoints] 体量");
  return at >= 0 ? blocks.slice(at) : "";
};

test("账本区：显式 from 一行都没命中 → 体量块不再列出「活账本」（此前把全文当账本）", () => {
  const root = tmpRepo({ "doc-budget.json": budgetFor({ from: "^#WWWNOMATCH", to: "^#WWWNOMATCH", maxBytes: 999999999 }), "handoff.md": NARRATIVE.join("\n") });
  try {
    const block = budgetBlock(root);
    assert.match(block, /handoff \d+ 行\/\d+ B/i, "文档体量照常列出");
    assert.doesNotMatch(block, /活账本/, `账本区为空，不该再有「活账本」一项：${block}`);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("守卫：from 缺省、或 from 命中时账本区不变；表格块「显式 from 没命中 → 从文件头」的既有行为不变", () => {
  const cases = [
    ["from 缺省", budgetFor({})],
    ["from 命中", budgetFor({ from: "^## 一、", to: null })],
  ];
  for (const [name, budget] of cases) {
    const root = tmpRepo({ "doc-budget.json": budget, "handoff.md": NARRATIVE.join("\n") });
    try {
      const block = budgetBlock(root);
      assert.match(block, /活账本 \d+ B/, `${name}：账本区照常`);
      assert.doesNotMatch(block, /死行/, `${name}：开头那个表格行在账本区之外，不该被当成账本行`);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }

  // 表格块走的是另一个调用方：显式 from 没命中时仍从文件头读（sliceRegion 的既有退化），本次不动
  const root = tmpRepo({ "handoff.md": NARRATIVE.join("\n") });
  try {
    const [table] = buildEntrypointBlocks(root, [
      { id: "t", label: "账本", file: "handoff.md", kind: "markdown-table", from: "^#WWWNOMATCH", statuses: ["🔴", "🟡", "⏳"] },
    ]);
    assert.match(table ?? "", /开头的一行/, "表格块：from 没命中 → 从文件头读，行为不变");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("跨侧：显式 from 一行都没命中，闸的账本区为空；只有 from 找不到时另记一条 warning（本机装了 doc-protocol 才跑）", { skip: !PY || !existsSync(PY_SCRIPT) }, () => {
  const run = (budget) => {
    const root = tmpRepo({ "doc-budget.json": budget, "handoff.md": NARRATIVE.join("\n") });
    try {
      const r = spawnSync(PY, ["-I", "-X", "utf8", PY_SCRIPT, "--root", root], { encoding: "utf-8", env: { ...process.env, PYTHONUTF8: "1" } });
      return { status: r.status, json: JSON.parse(r.stdout), stderr: r.stderr };
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  };
  const empty = (r, name) => {
    assert.equal(r.status, 0, `${name}：${r.stderr}`);
    assert.deepEqual(r.json.violations, [], name);
    assert.equal(r.json.report.ledger.region.lines, 0, `${name}：账本区应为空，实际 ${r.json.report.ledger.region.lines} 行（修前是全文）`);
    assert.equal(r.json.report.ledger.bytes, 0, name);
  };

  // from / to 都一行不命中 = 明确声明账本区为空：不提示
  const declared = run(budgetFor({ from: "^#WWWNOMATCH", to: "^#WWWNOMATCH" }));
  empty(declared, "from / to 都没命中");
  assert.deepEqual(declared.json.warnings, [], "明确声明不提示");

  // 只有 from 不命中（to 没写、或 to 命中）：也按空区间处理，但留一条 warning —— 多半是写错了
  for (const [name, ledger] of [
    ["to 没写", { from: "^#WWWNOMATCH", to: null }],
    ["to 命中", { from: "^#WWWNOMATCH", to: "^## 一、" }],
  ]) {
    const r = run(budgetFor(ledger));
    empty(r, name);
    assert.deepEqual(r.json.warnings.map((w) => w.code), ["ledger.from_not_found"], `${name}：留痕`);
  }

  const dflt = run(budgetFor({}));
  assert.ok(dflt.json.report.ledger.region.lines > 0, "from 缺省：首个二级标题到文件尾，行为不变");
  assert.deepEqual(dflt.json.warnings, []);
});

// ---- documents 写成空数组 = 没写这个键（2026-11-30）----
// 钩子一直这么处理（loadBudgetConfig）；闸此前照字面理解 —— 清单空就什么都不查，然后报绿。
// 同一份配置两种意思，记在 doc-protocol 的 evidence E21。夹具放一份超限的 AGENTS.md 当阳性对照：
// 空数组若真能关掉检查，闸就报绿 —— 那正是要修的假绿。
const EMPTY_DOCUMENTS = JSON.stringify({
  documents: [],
  addenda: { enabled: false },
  segmentHeader: { enabled: false },
  archive: { enabled: false },
});
const DEFAULT_LAYOUT = {
  // 默认位置的交接文档：首个二级标题到首个日期段标题之间是一张合格的账本表
  ".agents/HANDOFF.md": [
    "# HANDOFF",
    "",
    "## 待办账本",
    "",
    "| 状态 | 事项 | 来源段 | 备注 |",
    "|---|---|---|---|",
    "| 🔴 待办 | 一件事 | 一 | — |",
    "",
    "## 2026-11-30(第1段)起",
    "",
    "正文。",
    "",
  ].join("\n"),
  // 62000 字节，超过默认的 61440
  "AGENTS.md": `# AGENTS\n\n${"x".repeat(62000)}\n`,
};

test("钩子：documents 写成空数组 = 没写 —— 按默认清单注入，超限的那份照常带标记", () => {
  const root = tmpRepo({ ...DEFAULT_LAYOUT, "doc-budget.json": EMPTY_DOCUMENTS });
  try {
    assert.deepEqual(loadBudgetConfig(root).documents.map((d) => d.id), ["handoff", "instructions"]);
    const block = budgetBlock(root);
    assert.match(block, /handoff \d+ 行\/\d+ B/i, block);
    assert.match(block, /AGENTS .+\(超\)/, block);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("跨侧：闸对空数组也按默认清单查（超限照常报红），并留一条 warning（本机装了 doc-protocol 才跑）", { skip: !PY || !existsSync(PY_SCRIPT) }, () => {
  const root = tmpRepo({ ...DEFAULT_LAYOUT, "doc-budget.json": EMPTY_DOCUMENTS });
  try {
    const r = spawnSync(PY, ["-I", "-X", "utf8", PY_SCRIPT, "--root", root], { encoding: "utf-8", env: { ...process.env, PYTHONUTF8: "1" } });
    const json = JSON.parse(r.stdout);
    assert.deepEqual(Object.keys(json.report.documents), ["handoff", "instructions"], "查的应是默认清单");
    assert.equal(r.status, 1, `超限的 AGENTS.md 应让闸报红（修前是 0 —— 什么都没查的假绿）\n${r.stderr}`);
    assert.deepEqual(json.violations.map((v) => v.code), ["instructions.bytes"]);
    assert.deepEqual(json.warnings.map((w) => w.code), ["documents.empty"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
