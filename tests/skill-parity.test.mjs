// 参考实现（python DEFAULTS）与钩子（JS BUDGET_DEFAULTS）的默认值必须逐字段相等。
//
// 为什么用文本解析而不是起 python：两边守的是「同一份预算、两处消费」，
// 这条不变量必须在没有 python 的环境（CI）也测得到。
//
// 回归背景（2026-11-28 → 11-29）：交接文档路径在 python 默认值里写了四处
// （documents / ledger / addenda / segmentHeader）。改名时批量替换只命中了缩进最深的
// documents 一处，其余三处仍指向旧文件；路径上没有文件时三项检查**静默跳过而闸报绿**，
// 钩子侧（JS）却已是新路径 —— 两侧默认值不一致了两天无人察觉。
// 2026-11-30 起改成「只写一处 + 哨兵」：交接文档路径只在 documents 的 handoff 条目里，三节 path 默认
// None / null（= 跟随交接文档）—— 仓库只覆盖 documents[].path 时三节才会跟过去（此前三项「未检」而闸报绿）。
// SKILL_PARITY_PY 可指向另一份脚本 —— 用于变异检验（对带 bug 的旧版本跑，本测试必须红）。
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { posix } from "node:path";
import { pathToFileURL } from "node:url";
import { BUDGET_DEFAULTS } from "../plugins/project-guardrails/hooks/lib/entrypoints.mjs";

const PY = process.env.SKILL_PARITY_PY
  ? pathToFileURL(process.env.SKILL_PARITY_PY)
  : new URL("../skills/doc-protocol/assets/check-doc-budget.py", import.meta.url);

/** `DEFAULTS: dict = {` 到顶格 `}` 之间的源码文本。 */
function defaultsBlock() {
  const lines = readFileSync(PY, "utf-8").split(/\r?\n/);
  const start = lines.findIndex((l) => l.startsWith("DEFAULTS: dict = {"));
  assert.ok(start >= 0, "python 源里找不到 DEFAULTS");
  const end = lines.findIndex((l, i) => i > start && l === "}");
  assert.ok(end > start, "python 源里 DEFAULTS 块没有闭合");
  return lines.slice(start, end).join("\n");
}

/** 从 `marker` 所在行起，到下一个 4~8 空格缩进的 `},` / `}` 行（不含）为止的小节文本。 */
function section(block, marker) {
  const at = block.indexOf(marker);
  assert.ok(at >= 0, `python DEFAULTS 里找不到 ${marker}`);
  const rest = block.slice(at).split("\n");
  const end = rest.findIndex((l, i) => i > 0 && /^ {4,8}\},?$/.test(l));
  assert.ok(end > 0, `${marker} 小节没有闭合`);
  return rest.slice(0, end).join("\n");
}

const str = (text, key) => {
  const m = new RegExp(`"${key}":\\s*(?:r)?"([^"]*)"`).exec(text);
  assert.ok(m, `找不到字符串字段 ${key}`);
  return m[1];
};
const num = (text, key) => {
  const m = new RegExp(`"${key}":\\s*(\\d+)`).exec(text);
  assert.ok(m, `找不到数值字段 ${key}`);
  return Number(m[1]);
};

const block = defaultsBlock();
const jsDoc = (id) => BUDGET_DEFAULTS.documents.find((d) => d.id === id);

test("交接文档路径只写一处：python 里是 documents 的 handoff 条目，三节 path 默认 None（= 跟随）", () => {
  const paths = [...block.matchAll(/"path":\s*"([^"]+)"/g)].map((m) => m[1]);
  const handoffPaths = paths.filter((p) => p !== "AGENTS.md");
  assert.equal(
    handoffPaths.length,
    1,
    `交接文档路径应只出现 1 处（documents 的 handoff 条目），实得 ${handoffPaths.length} —— 多出来的每一处都是「同一事实多处落笔」的入口`,
  );
  // 三节必须保持 None：谁把它「补全」成字符串，就重新引入 2026-11-28 的漏改口子（evidence E16）
  for (const marker of ['"ledger": {', '"addenda": {', '"segmentHeader": {']) {
    assert.match(section(block, marker), /"path":\s*None\b/, `${marker} 的 path 默认应为 None（= 跟随交接文档）`);
  }
  assert.equal(handoffPaths[0], jsDoc("handoff").path, "两侧的交接文档默认位置相同");
  assert.equal(BUDGET_DEFAULTS.ledger.path, null, "钩子默认同义：null = 跟随交接文档（python 的 None）");
});

test("归档目录默认与交接文档同在 agent 文档面下", () => {
  const dir = str(block, "dir");
  assert.equal(posix.dirname(dir), posix.dirname(jsDoc("handoff").path));
});

test("交接文档阈值：行数 / 字节", () => {
  const py = section(block, '"id": "handoff"');
  const js = jsDoc("handoff");
  assert.equal(num(py, "maxLines"), js.maxLines);
  assert.equal(num(py, "maxBytes"), js.maxBytes);
});

test("指令文件阈值：字节 / 条数", () => {
  const py = section(block, '"id": "instructions"');
  const js = jsDoc("instructions");
  assert.equal(num(py, "maxBytes"), js.maxBytes);
  assert.equal(num(py, "maxInstructions"), js.maxInstructions);
});

test("活账本阈值与区间正则：字节 / 行数 / 条数 / from / to", () => {
  const py = section(block, '"ledger": {');
  const js = BUDGET_DEFAULTS.ledger;
  assert.equal(num(py, "maxBytes"), js.maxBytes);
  assert.equal(num(py, "maxLines"), js.maxLines);
  assert.equal(num(py, "maxItems"), js.maxItems);
  assert.equal(str(py, "to"), js.to); // python 原始字符串与 JS 转义串的**值**必须相同
  assert.equal(js.from, null, "from 缺省 = 从首个二级标题起（与 python None 同义）");
  assert.match(py, /"from":\s*None\b/, "python 侧 from 缺省也应为 None");
});
