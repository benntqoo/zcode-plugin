// scripts/accept-plugin-update.mjs 的纯函数，与 tests/support/plugin-file.mjs 的重定向。
//
// 对账的判据来自 2026-11-30 的实测（HANDOFF 第 38 段）：ZCode 日志只记放行与失败；deny 不留行，
// 被拒的调用没有 tool.call.started。这里用合成的日志记录守三条：不挑工具的钩子每次调用都要有行；
// 按调用 id 比、不被「刚开始的调用」抵消；一行都没有时单列一条。
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  hasUnconditionalPreToolUse,
  installedStateTests,
  mcpTransient,
  parseNodeTestCounts,
  pickSession,
  pluginResolutions,
  reconcile,
} from "../scripts/accept-plugin-update.mjs";
import { pluginFile } from "./support/plugin-file.mjs";

const rec = (event, fields) => ({ timestamp: "2026-11-30T13:00:00.000Z", event, sessionId: "s1", ...fields });
const started = (id, tool) => rec("tool.call.started", { toolCallId: id, context: { toolName: tool } });
const done = (id) => rec("tool.call.completed", { toolCallId: id });
const allowed = (id, source) => rec("hook.run.allowed", { toolCallId: id, status: "completed", context: { source } });
const GUARD = "plugin.project-guardrails@zcode-plugin.PreToolUse.1.0";
const GUARD_PREFIX = "plugin.project-guardrails@zcode-plugin.PreToolUse.";
const BASH_ONLY = "config.PreToolUse.0.0";
const isGuardRow = (x) => x.event === "hook.run.allowed" && x.context?.source === GUARD;

// 两次已完成的调用（Bash、Read）、一次刚开始还没完成的（Bash）、一次被拒的（只有别的钩子的放行行）
const healthy = () => [
  started("c1", "Bash"),
  allowed("c1", GUARD),
  allowed("c1", BASH_ONLY),
  done("c1"),
  started("c2", "Read"),
  allowed("c2", GUARD),
  done("c2"),
  started("c3", "Bash"),
  allowed("c3", GUARD),
  allowed("c3", BASH_ONLY),
  allowed("c9", BASH_ONLY),
];
const hook = (r, source) => r.hooks.find((h) => h.source === source);

test("reconcile：全部对上 —— 两次完成的调用各有放行行；刚开始的那次与被拒的那次只计数", () => {
  const r = reconcile(healthy(), "s1", [GUARD_PREFIX]);
  assert.equal(r.calls, 2);
  assert.equal(r.inFlight, 1);
  assert.equal(r.orphans, 1);
  assert.equal(hook(r, GUARD)?.mandatory, true);
  assert.equal(hook(r, GUARD)?.missing, 0);
  assert.equal(hook(r, BASH_ONLY)?.mandatory, false);
  assert.equal(hook(r, BASH_ONLY)?.missing, 0);
});

test("reconcile：不挑工具的钩子在一次调用上缺行", () => {
  const r = reconcile(healthy().filter((x) => !(x.event === "hook.run.allowed" && x.toolCallId === "c2")), "s1", [GUARD_PREFIX]);
  assert.equal(hook(r, GUARD)?.covered, 1);
  assert.equal(hook(r, GUARD)?.missing, 1);
});

test("reconcile：不挑工具的钩子一行都没有 —— 单列一条，不让「没出现过」等于「没问题」", () => {
  const r = reconcile(healthy().filter((x) => !isGuardRow(x)), "s1", [GUARD_PREFIX]);
  assert.equal(hook(r, `${GUARD_PREFIX}…`)?.covered, 0);
  assert.equal(hook(r, `${GUARD_PREFIX}…`)?.missing, 2);
  // 没声明它是「每次都在」的钩子时，就不会凭空多出这一条
  assert.equal(reconcile(healthy().filter((x) => !isGuardRow(x)), "s1").hooks.some((h) => h.source === `${GUARD_PREFIX}…`), false);
});

test("reconcile：按调用 id 比 —— 刚开始的那次的放行行，抵不掉另一次已完成调用的缺行", () => {
  // 多一次已完成的 Bash 调用 c4，只在 Bash 上触发的钩子没有它的行；未完成的 c3 有行，按数量正好抵消
  const r = reconcile([...healthy(), started("c4", "Bash"), allowed("c4", GUARD), done("c4")], "s1", [GUARD_PREFIX]);
  const bashOnly = hook(r, BASH_ONLY);
  assert.equal(bashOnly.perTool.length, 1);
  assert.equal(bashOnly.perTool[0].tool, "Bash");
  assert.equal(bashOnly.perTool[0].rows, 2);
  assert.equal(bashOnly.perTool[0].calls, 2);
  assert.equal(bashOnly.missing, 1);
});

test("reconcile：别的会话的记录不计", () => {
  const other = [rec("tool.call.started", { sessionId: "s2", toolCallId: "z1", context: { toolName: "Bash" } }), done("z1")];
  other[1].sessionId = "s2";
  assert.equal(reconcile([...healthy(), ...other], "s1", [GUARD_PREFIX]).calls, 2);
});

test("hasUnconditionalPreToolUse：PreToolUse 有一组不带 matcher 就是；带 matcher 或没有 PreToolUse 就不是", () => {
  assert.equal(hasUnconditionalPreToolUse({ hooks: { PreToolUse: [{ hooks: [{}] }] } }), true);
  assert.equal(hasUnconditionalPreToolUse({ hooks: { PreToolUse: [{ matcher: "Bash", hooks: [{}] }] } }), false);
  assert.equal(hasUnconditionalPreToolUse({ hooks: { SessionStart: [{ hooks: [{}] }] } }), false);
  assert.equal(hasUnconditionalPreToolUse(undefined), false);
});

test("pickSession / pluginResolutions：取更新之后记录最多的会话；插件解析事件只留诊断用的字段", () => {
  const records = [
    rec("a", { sessionId: "s1" }),
    rec("b", { sessionId: "s2" }),
    rec("c", { sessionId: "s2" }),
    rec("bootstrap.app.startup.plugins.completed", {
      sessionId: "s2",
      status: "completed",
      context: { diagnosticCount: 0, hookCount: 14, extra: "不带走" },
    }),
  ];
  assert.equal(pickSession(records), "s2");
  assert.equal(pickSession([]), null);
  assert.deepEqual(pluginResolutions(records), [
    { ts: "2026-11-30T13:00:00.000Z", sessionId: "s2", status: "completed", diagnosticCount: 0, hookCount: 14 },
  ]);
});

test("mcpTransient：重启时被 abort 的 server 后来有没有连上；失败事件按 server 计数", () => {
  const r = mcpTransient([
    rec("mcp.official_auth.request", { context: { mcpServerName: "a", aborted: true } }),
    rec("mcp.official_auth.request", { context: { mcpServerName: "b", aborted: true } }),
    rec("mcp.official_auth.request", { context: { mcpServerName: "c", aborted: false } }),
    rec("mcp.server.connected", { context: { mcpServerName: "a" } }),
    rec("mcp.server.failed", { context: { mcpServerName: "d" } }),
    rec("mcp.server.failed", { context: { mcpServerName: "d" } }),
  ]);
  assert.deepEqual(r.aborted.sort(), ["a", "b"]);
  assert.deepEqual(r.unconnected, ["b"]);
  assert.deepEqual(r.failed, [["server.failed d", 2]]);
});

test("installedStateTests：只挑把 import.meta.url 直接传给 pluginFile 取入口的测试", () => {
  const names = installedStateTests().map((p) => p.split(/[\\/]/).at(-1));
  assert.ok(names.includes("hook-fail-open.test.mjs"), names.join(", "));
  assert.ok(names.includes("guard-per-field.test.mjs"), names.join(", "));
  assert.equal(names.includes("acceptance.test.mjs"), false, "本文件只单测那个函数，不 spawn 插件入口");
  assert.equal(names.includes("guard.test.mjs"), false, "纯函数级的测试直接 import 仓库源");
});

test("parseNodeTestCounts：同时解析 TAP 与 Node 24 spec 汇总输出", () => {
  assert.deepEqual(
    parseNodeTestCounts("1..47\n# tests 47\n# pass 47\n# fail 0\n"),
    { pass: "47", fail: "0" },
  );
  assert.deepEqual(
    parseNodeTestCounts("ℹ tests 170\nℹ pass 169\nℹ fail 1\n"),
    { pass: "169", fail: "1" },
  );
  assert.deepEqual(
    parseNodeTestCounts("\x1b[34mℹ pass 12\x1b[39m\n\x1b[34mℹ fail 0\x1b[39m\n"),
    { pass: "12", fail: "0" },
  );
  assert.deepEqual(parseNodeTestCounts(""), { pass: undefined, fail: undefined });
});

// ---- tests/support/plugin-file.mjs ----
// 这里不把 import.meta.url 直接写成 pluginFile 的实参：C 面靠那个调用形式发现「spawn 入口的测试」，本文件不在其列
const META = import.meta.url;
const REL = "../plugins/project-guardrails/hooks/lib/guard.mjs";

function withInstalled(value, fn) {
  const prev = process.env.ACCEPT_INSTALLED;
  if (value) process.env.ACCEPT_INSTALLED = value;
  else delete process.env.ACCEPT_INSTALLED;
  try {
    return fn();
  } finally {
    if (prev === undefined) delete process.env.ACCEPT_INSTALLED;
    else process.env.ACCEPT_INSTALLED = prev;
  }
}

test("pluginFile：不带 ACCEPT_INSTALLED 取仓库源；带着就改指激活清单里的 installPath", () => {
  const dir = mkdtempSync(join(tmpdir(), "acceptance-plugin-file-"));
  try {
    const fakeInstall = join(dir, "project-guardrails", "9.9.9");
    const manifest = join(dir, "installed_plugins.json");
    writeFileSync(
      manifest,
      JSON.stringify({ plugins: [{ name: "project-guardrails", marketplace: "zcode-plugin", installPath: fakeInstall }] }),
    );
    const repoPath = fileURLToPath(new URL(REL, META));
    // 父进程带着变量时也一样能验「仓库源」那一侧：每一侧都自己设、自己还原
    assert.equal(withInstalled("", () => pluginFile(META, REL)), repoPath);
    assert.equal(withInstalled("", () => pluginFile(META, REL, { manifest })), repoPath);
    assert.equal(withInstalled("1", () => pluginFile(META, REL, { manifest })), join(fakeInstall, "hooks", "lib", "guard.mjs"));
    // 清单路径也能从环境变量来（脚本的 --manifest 就是这么传给子进程里的测试的）
    const prevManifest = process.env.ACCEPT_INSTALLED_MANIFEST;
    process.env.ACCEPT_INSTALLED_MANIFEST = manifest;
    try {
      assert.equal(withInstalled("1", () => pluginFile(META, REL)), join(fakeInstall, "hooks", "lib", "guard.mjs"));
    } finally {
      if (prevManifest === undefined) delete process.env.ACCEPT_INSTALLED_MANIFEST;
      else process.env.ACCEPT_INSTALLED_MANIFEST = prevManifest;
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("pluginFile：改指不了的两个情形都抛错 —— 路径不在 plugins/<插件>/ 下；清单里没有这个插件", () => {
  const dir = mkdtempSync(join(tmpdir(), "acceptance-plugin-file-"));
  try {
    const manifest = join(dir, "installed_plugins.json");
    writeFileSync(manifest, JSON.stringify({ plugins: [] }));
    assert.throws(
      () => withInstalled("1", () => pluginFile(META, "./support/plugin-file.mjs", { manifest })),
      /不在 plugins\/<插件>\/ 下/,
    );
    assert.throws(
      () => withInstalled("1", () => pluginFile(META, "../plugins/no-such-plugin/hooks/x.mjs", { manifest })),
      /没有 zcode-plugin 的 no-such-plugin/,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
