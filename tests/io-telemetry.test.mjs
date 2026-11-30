// 遥测插件名推导直调测试 —— 回归 2026-11-15~19 的 "cache" 误名：
// 安装缓存路径 …\cli\plugins\cache\zcode-plugin\<名>\<版>\hooks\lib\io.* 里有两个
// "plugins" 段，lastIndexOf 取到 cli\plugins 后面的 cache。修法 = hooks 目录祖父法。
// 三份 io 库是自包含拷贝，必须同语义 —— 一份错就三份错，全测。
import { test } from "node:test";
import assert from "node:assert/strict";
import { telemetryPluginName } from "../plugins/memory-loop/hooks/lib/io.mjs";
import { telemetryPluginName as sfName } from "../plugins/skill-forge/hooks/lib/io.mjs";
import { telemetryPluginName as pgName } from "../plugins/project-guardrails/hooks/lib/io.mjs";
import { errorSummary } from "../plugins/memory-loop/hooks/lib/io.mjs";
import { errorSummary as sfSummary } from "../plugins/skill-forge/hooks/lib/io.mjs";
import { errorSummary as pgSummary } from "../plugins/project-guardrails/hooks/lib/io.mjs";

const SUMMARIES = [["memory-loop", errorSummary], ["skill-forge", sfSummary], ["project-guardrails", pgSummary]];

test("仓库源布局：plugins/<名>/hooks/lib/io.* → <名>", () => {
  assert.equal(telemetryPluginName("D:/Code/zcode-plugin/plugins/memory-loop/hooks/lib/io.mjs"), "memory-loop");
});

test("安装缓存布局：cache/<市场>/<名>/<版>/hooks/lib/io.* → <名>（不再误记 cache）", () => {
  const p = "C:/Users/Ben/.zcode/cli/plugins/cache/zcode-plugin/skill-forge/1.1.5/hooks/lib/io.mjs";
  assert.equal(sfName(p), "skill-forge");
  assert.notEqual(sfName(p), "cache");
});

test("无 hooks 祖先 → unknown（不抛错）", () => {
  assert.equal(pgName("C:/some/random/lib/io.mjs"), "unknown");
});

test("三份自包含拷贝同语义（同一输入同一输出）", () => {
  const cases = [
    "D:/repo/plugins/project-guardrails/hooks/lib/io.mjs",
    "C:/Users/x/.zcode/cli/plugins/cache/zcode-plugin/memory-loop/1.0.4/hooks/lib/io.mjs",
    "C:/no-hooks/here/io.mjs",
  ];
  for (const c of cases) {
    const want = telemetryPluginName(c);
    assert.equal(sfName(c), want);
    assert.equal(pgName(c), want);
  }
});

// ---- errorSummary：兜底放行时写进遥测的错误摘要（2026-11-30）----
// 三份 io 库各有一份，同一输入必须同一输出。

const withStack = (message, stack) => Object.assign(new Error(message), { stack });

test("errorSummary：名字 + 消息 + 抛出位置；位置只给「文件名:行:列」，不带目录路径", () => {
  const posix = withStack("boom", "Error: boom\n    at fn (file:///home/me/private/dir/lib/x.mjs:12:5)\n    at y:1:1");
  const windows = withStack("boom", "Error: boom\n    at D:\\users\\me\\private\\lib\\y.mjs:7:3");
  const nodeInternal = withStack("boom", "Error: boom\n    at node:internal/process/task_queues:95:5");
  for (const [name, summarize] of SUMMARIES) {
    assert.equal(summarize(posix), "Error: boom at x.mjs:12:5", name); // 只取第一个位置帧
    assert.equal(summarize(windows), "Error: boom at y.mjs:7:3", name);
    assert.equal(summarize(nodeInternal), "Error: boom at task_queues:95:5", name);
    const named = Object.assign(new TypeError("x is not a function"), { stack: "TypeError: x is not a function\n    at a.mjs:1:1" });
    assert.equal(summarize(named), "TypeError: x is not a function at a.mjs:1:1", name);
  }
});

test("errorSummary：真实 Error 的位置也落在文件名:行:列 上", () => {
  const err = new RangeError("offset is out of bounds");
  for (const [name, summarize] of SUMMARIES) {
    assert.match(summarize(err), /^RangeError: offset is out of bounds at [\w.-]+:\d+:\d+$/, name);
  }
});

test("errorSummary：不是 Error、没有 stack、甚至取属性就抛 —— 都不抛，给能给的", () => {
  const cases = [
    [withStack("no frames here", "Error: no frames here"), "Error: no frames here"],
    ["a plain string", "Error: a plain string"],
    [42, "Error: 42"],
    [null, "Error: null"],
    [undefined, "Error: undefined"],
    [{ get name() { throw new Error("getter blew up"); } }, "unknown error"],
  ];
  for (const [input, want] of cases) {
    for (const [name, summarize] of SUMMARIES) assert.equal(summarize(input), want, `${name}: ${String(input)}`);
  }
});

test("errorSummary：整体不超过 300 字符，位置留在末尾", () => {
  const long = "x".repeat(1000);
  const noFrames = withStack(long, `Error: ${long}`);
  const withFrames = withStack(long, `Error: ${long}\n    at z.mjs:3:4`);
  for (const [name, summarize] of SUMMARIES) {
    const a = summarize(noFrames);
    assert.equal(a.length, 300, name);
    assert.ok(a.endsWith("…"), name);
    const b = summarize(withFrames);
    assert.equal(b.length, 300, name);
    assert.ok(b.endsWith(" at z.mjs:3:4"), `${name}: ${b.slice(-40)}`);
    assert.ok(b.includes("…"), name);
  }
});
