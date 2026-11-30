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

function tmpRepo(files) {
  const root = mkdtempSync(join(tmpdir(), "guardrails-ep-"));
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
  // MM-DD 补的是**本年度**：跨年时（今天在 1 月、过去日期在去年 12 月）它落到今年 ⇒ 未到期
  const mdPastIsOverdue = past.getFullYear() === now.getFullYear();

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
    assert.match(blocks, /\[⏳\] MM-DD 写法但还没到期/);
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
// 覆盖 documents 是整列表替换：照真实写法保留默认阈值、只改路径（只写 id/path 会把阈值一起丢掉）
const MOVED_DOC = { ...BUDGET_DEFAULTS.documents[0], path: MOVED, required: true };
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
