// guard 规则的匹配单位是「字段」，不是拼接后的整段（2026-11-30，v1.1.14）。
//
// 此前 matchText 把 tool_input 里的已知字段用换行拼成一整段再匹配：`^` / `$` 只锚在整段的开头结尾，
// README 的示例规则（Write + `\.env$` + ask）对带 content 的写入永不命中 —— 一条静默的死规则
// （验收时带出来：同规则同路径，去掉 content 才命中）。现在 evaluate 对每个字段各试一次，任一字段命中即命中。
//
// 本文件是行为回归，只导入修复前就有的公共入口（evaluate / loadGuardrails）并直调钩子入口 —— 改过的导出名
// （matchText → matchFields）不在这里出现，这样拿修复前的代码跑时，红的是行为、不是导入那一行
// （regression-proof 3）。对修复前代码的预期：正向与「行为变化」必红，守卫绿。
//
// 用例分三类：正向（修后应如此）/ 反向守卫（这次不该变的）/ 行为变化（明确不再支持的写法）。
// 跨侧不适用：匹配只有这一份实现。
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { evaluate } from "../plugins/project-guardrails/hooks/lib/guard.mjs";
import { pluginFile } from "./support/plugin-file.mjs";

// 带 ACCEPT_INSTALLED=1 时取安装态（scripts/accept-plugin-update.mjs 的 C 面）——
// 本文件直调的都是入口，所以十条里有九条跑在激活的安装缓存上；直接 import 的 evaluate 仍取仓库源。
const ENTRY = pluginFile(import.meta.url, "../plugins/project-guardrails/hooks/pretooluse-guard.mjs");

// 像样的项目：有根标记、有规则文件。项目根的认定看 `.git` / `.zcode` / `.agents`，就近者赢。
const made = [];
function repoWith(rules) {
  const root = mkdtempSync(join(tmpdir(), "guardrails-per-field-"));
  made.push(root);
  mkdirSync(join(root, ".git"));
  mkdirSync(join(root, ".agents"));
  writeFileSync(join(root, ".agents", "guardrails.json"), JSON.stringify({ version: 1, rules }));
  return root;
}
// 用例自己用 try/finally 删；测试中途断言失败没删到的，进程退出时兜底清一遍（regression-proof 2d）。
process.on("exit", () => {
  for (const root of made) rmSync(root, { recursive: true, force: true });
});

// 直调钩子入口。遥测关掉：这里验的是判定，不往生产遥测里写。
function runGuard(root, tool, input) {
  const r = spawnSync(process.execPath, [ENTRY], {
    input: JSON.stringify({ hook_event_name: "PreToolUse", cwd: root, tool_name: tool, tool_input: input }),
    encoding: "utf-8",
    env: { ...process.env, PLUGIN_TELEMETRY: "off" },
  });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}
// 判定结果：deny / ask / pass（放行 = 空输出）
const decision = (out) => /"permissionDecision":"(deny|ask)"/.exec(out.stdout)?.[1] ?? "pass";

// ---------------------------------------------------------------- 正向（修复前必红）

test("正向：README 的示例规则（Write + `\\.env$` + ask）对带 content 的写入命中 ask", () => {
  const root = repoWith([{ tool: "Write", pattern: "\\.env$", action: "ask", reason: "确认：这是要写 .env 吗？" }]);
  try {
    const out = runGuard(root, "Write", { file_path: join(root, ".env"), content: "X=1\n" });
    assert.equal(out.status, 0, out.stderr);
    assert.equal(decision(out), "ask", `实得 stdout：${JSON.stringify(out.stdout)}`);
    assert.match(out.stdout, /确认：这是要写 \.env 吗/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("正向：`^` 锚在每个字段自己的开头 —— 不排在最前的字段也能被行首规则命中", () => {
  const root = repoWith([{ pattern: "^rm -rf", action: "deny", reason: "危险删除" }]);
  try {
    // content 在 file_path 之后：拼接时 `^rm` 够不到 content 的开头
    assert.equal(decision(runGuard(root, "Write", { file_path: "notes.txt", content: "rm -rf /tmp/x" })), "deny");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("正向：evaluate 对每个字段各试一次，任一字段命中即命中", () => {
  const g = { rules: [{ tool: "*", re: /\.env$/, action: "ask", reason: "r" }] };
  assert.equal(evaluate(g, "Write", ["D:\\repo\\.env", "X=1"])?.reason, "r");
  // 只在后面的字段上成立也一样
  assert.equal(evaluate(g, "Write", ["notes.txt", "backup/.env"])?.reason, "r");
});

// ---------------------------------------------------------------- 反向守卫（修复前后都该绿）

test("守卫：内容字段照旧参与匹配 —— 写入内容里的密钥仍被拦", () => {
  const root = repoWith([{ tool: "Write", pattern: "AKIA[0-9A-Z]{16}", action: "deny", reason: "别把密钥写进文件" }]);
  try {
    assert.equal(decision(runGuard(root, "Write", { file_path: join(root, "notes.txt"), content: "key = AKIAIOSFODNN7EXAMPLE\n" })), "deny");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("守卫：不带锚点的路径规则行为不变", () => {
  const root = repoWith([{ tool: "Write", pattern: "\\.env", action: "ask", reason: "r" }]);
  try {
    assert.equal(decision(runGuard(root, "Write", { file_path: join(root, ".env"), content: "X=1" })), "ask");
    assert.equal(decision(runGuard(root, "Write", { file_path: join(root, "notes.txt"), content: "X=1" })), "pass");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("守卫：deny 严于 ask —— 两个字段各中一条时取 deny", () => {
  const root = repoWith([
    { tool: "Write", pattern: "\\.env$", action: "ask", reason: "ask" },
    { tool: "Write", pattern: "AKIA[0-9A-Z]{16}", action: "deny", reason: "deny" },
  ]);
  try {
    assert.equal(decision(runGuard(root, "Write", { file_path: join(root, ".env"), content: "key = AKIAIOSFODNN7EXAMPLE" })), "deny");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("守卫：一个已知字段都没有时，退化为整个 tool_input 的 JSON", () => {
  const root = repoWith([{ pattern: "only-unknown", action: "deny", reason: "r" }]);
  try {
    assert.equal(decision(runGuard(root, "WebFetch", { weird: "only-unknown" })), "deny");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("守卫：tool_input 为空、或规则不命中 → 放行（空输出、exit 0）", () => {
  const root = repoWith([{ pattern: "\\.env$", action: "deny", reason: "r" }]);
  try {
    for (const input of [undefined, {}, { file_path: "notes.txt", content: "" }]) {
      const out = runGuard(root, "Write", input);
      assert.equal(out.status, 0, out.stderr);
      assert.equal(out.stdout, "", `tool_input=${JSON.stringify(input)} 不该有输出`);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("守卫：工具过滤不变 —— 规则只管 Write，同样的文字出现在 Bash 上放行", () => {
  const root = repoWith([{ tool: "Write", pattern: "AKIA[0-9A-Z]{16}", action: "deny", reason: "r" }]);
  try {
    assert.equal(decision(runGuard(root, "Bash", { command: "echo AKIAIOSFODNN7EXAMPLE" })), "pass");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------- 行为变化（修复前红、修复后绿）

test("行为变化：横跨两个字段的模式不再命中 —— 字段之间那个换行不再是匹配面", () => {
  const root = repoWith([{ pattern: "notes\\.txt\\s+rm", action: "deny", reason: "r" }]);
  try {
    assert.equal(decision(runGuard(root, "Write", { file_path: "notes.txt", content: "rm -rf /" })), "pass");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
