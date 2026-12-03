// 子智能体的分发源（subagents/<名>.md）与它的漂移比对（scripts/healthcheck.mjs 的 F 面）。
//
// 两件事：
//   1. 分发源的规格。每个文件都是「复制到 ~/.zcode/agents/ 就能用」的成品（`AGENTS.md` 是路由片段母本，
//      不是定义，不在此列）：name 与文件名一致、
//      description 必填、工具是列表且不含 Agent、评审角色只读、不钉模型（换一台机器也对）。
//      2026-12-01 立这个目录的直接原因：设置页的勾选清单里没有 Skill，implementer 要它只能靠文件 ——
//      所以分发源里必须已经写好，用户只管复制。
//   2. 比对的归一化。模型与推理档位两行是本机设置，不算分叉；结束线后的空行、CRLF、文件末尾空白也不算；
//      工具表、颜色、正文差一个字都算。只在前言范围内处理：正文里以 model: 开头的行不能被当成设置吃掉。
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { compareAgentDefinition, portableAgent } from "../scripts/healthcheck.mjs";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const DIR = join(ROOT, "subagents");
const NAMES = ["implementer", "researcher", "spec-reviewer", "standards-reviewer"];
/** 这个版本里子智能体用得上的工具名（设置页勾选清单的九项 + Skill）。 */
const KNOWN_TOOLS = new Set(["Read", "Grep", "Glob", "Bash", "Edit", "Write", "WebFetch", "WebSearch", "TodoWrite", "Skill"]);

/** 前言的平铺键与列表项；正文原样返回。 */
function parse(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  assert.ok(m, "没有前言块");
  const scalars = {};
  const tools = [];
  let list = null;
  for (const line of m[1].split(/\r?\n/)) {
    const item = /^\s+-\s+(.*)$/.exec(line);
    if (item && list) { tools.push(item[1].trim()); continue; }
    list = null;
    const kv = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    assert.ok(kv, `前言里有认不出的一行：${line}`);
    scalars[kv[1]] = kv[2].trim();
    if (kv[2].trim() === "") list = kv[1];
  }
  return { scalars, tools, body: m[2] };
}

test("分发源：恰好四个文件，每个都是复制过去就能用的成品", () => {
  assert.deepEqual(
    readdirSync(DIR).filter((f) => f.endsWith(".md") && f !== "README.md" && f !== "AGENTS.md").map((f) => f.slice(0, -3)).sort(),
    [...NAMES].sort(),
  );
  for (const name of NAMES) {
    const text = readFileSync(join(DIR, name + ".md"), "utf8");
    assert.ok(!text.includes("\r"), `${name}：仓库里的文件应当是 LF`);
    const { scalars, tools, body } = parse(text);
    assert.equal(scalars.name, `"${name}"`, `${name}：前言 name 必须与文件名一致（宿主按它登记类型）`);
    assert.ok(scalars.description?.length > 10, `${name}：description 必填，且要让模型看得出何时派它`);
    assert.ok(body.trim().length > 50, `${name}：系统提示词（正文）不能是空的`);
    assert.equal(body.trimStart().startsWith("你"), true, `${name}：正文第一行应当直述角色`);
    assert.equal(scalars.injectAgentsMd, "true", `${name}：仓库的 AGENTS.md 要进它的上下文`);
    for (const key of ["model", "thoughtLevel"]) {
      assert.equal(scalars[key], undefined, `${name}：分发源不钉 ${key} —— 那是本机设置，写在安装态`);
    }
    assert.ok(tools.length > 0, `${name}：工具表必须显式写出；不写等于继承全部，连 MCP 工具的定义都进上下文`);
    for (const tool of tools) assert.ok(KNOWN_TOOLS.has(tool), `${name}：认不出工具名 ${tool}`);
    assert.ok(!tools.includes("Agent"), `${name}：不给再派子 agent 的能力`);
    if (name.endsWith("reviewer")) {
      for (const writer of ["Edit", "Write"]) assert.ok(!tools.includes(writer), `${name}：评审角色只读，不该有 ${writer}`);
    }
  }
  assert.ok(parse(readFileSync(join(DIR, "implementer.md"), "utf8")).tools.includes("Skill"), "implementer 靠 Skill 加载 tdd");
  const researcher = parse(readFileSync(join(DIR, "researcher.md"), "utf8")).tools;
  assert.ok(researcher.includes("Write") && !researcher.includes("Edit"), "researcher 只新建一个结论文件，不改已有文件");
});

const SRC = [
  "---",
  'name: "spec-reviewer"',
  'description: "x"',
  "color: blue",
  "tools:",
  "  - Read",
  "  - Bash",
  "injectAgentsMd: true",
  "---",
  "你是评审。",
  "",
  "## 边界",
  "- 只读。",
].join("\n");

test("模型与推理档位两行是本机设置：安装态多出它们不算分叉，但要被列出来", () => {
  const installed = SRC.replace("color: blue\n", 'color: blue\nmodel: "account:some-plan/Some-Model"\nthoughtLevel: max\n');
  const r = compareAgentDefinition(SRC, installed);
  assert.equal(r.equal, true);
  assert.deepEqual(r.override, ["model:\"account:some-plan/Some-Model\"", "thoughtLevel:max"]);
});

test("设置页保存出的形态（CRLF、结束线后多一个空行、文件末尾空白）与分发源算一致", () => {
  const saved = SRC.replace("color: blue\n", "color: blue\nmodel: \"x/y\"\n").replace(/\n/g, "\r\n").replace("---\r\n你是", "---\r\n\r\n你是") + "\r\n\r\n";
  assert.equal(compareAgentDefinition(SRC, saved).equal, true);
});

test("工具表、颜色、正文各差一处都判不一致，并指出在第几行", () => {
  // SRC 的行号：1 `---` · 2 name · 3 description · 4 color · 5 `tools:` · 6 Read · 7 Bash · 8 injectAgentsMd · 9 `---` · 10 正文首行
  const moreTools = SRC.replace("  - Read\n", "  - Read\n  - Grep\n");
  const r1 = compareAgentDefinition(SRC, moreTools);
  assert.equal(r1.equal, false);
  assert.match(r1.diffs[0], /^第 7 行: 分发源「- Bash」≠ 安装态「- Grep」$/);

  const r2 = compareAgentDefinition(SRC, SRC.replace("color: blue", "color: red"));
  assert.match(r2.diffs[0], /^第 4 行: 分发源「color: blue」≠ 安装态「color: red」$/);

  const r3 = compareAgentDefinition(SRC, SRC.replace("- 只读。", "- 可写。"));
  assert.match(r3.diffs[0], /^第 13 行: 分发源「- 只读。」≠ 安装态「- 可写。」$/);

  // 分发源少一行：从那一行起逐行错位
  const r4 = compareAgentDefinition(SRC.replace("  - Bash\n", ""), SRC);
  assert.match(r4.diffs[0], /^第 7 行: 分发源「injectAgentsMd: true」≠ 安装态「- Bash」$/);

  // 安装态多出一行：只报「仅安装态有」，行号从超出分发源的那一行起算
  const r5 = compareAgentDefinition(SRC, SRC + "\n- 多出来的一条。\n");
  assert.deepEqual(r5.diffs, ["仅安装态有（第 14 行起）: - 多出来的一条。"]);
});

test("归一化只动前言：正文里以 model: 开头的行照样参与比较", () => {
  const srcBody = SRC.replace("- 只读。", "- model: 这一行是正文");
  assert.equal(compareAgentDefinition(srcBody, srcBody + "\n").equal, true);
  const r = compareAgentDefinition(srcBody, srcBody.replace("model: 这一行是正文", "model: 那一行也是正文"));
  assert.equal(r.equal, false);
  assert.deepEqual(r.override, []);
});

test("没有前言的文件按整篇比较，只忽略末尾空白", () => {
  assert.equal(portableAgent("正文\n\n\n"), "正文\n");
  assert.equal(compareAgentDefinition("正文", "正文\n\n").equal, true);
  assert.equal(compareAgentDefinition("正文", "别的\n").equal, false);
});
