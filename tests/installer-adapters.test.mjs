// T2：Antigravity Adapter 契約（R1 copy 雜湊一致性、R7 project scope、R9 shim 失敗留痕、R10 反向用例）。
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { antigravityAdapter } from "../installer/adapters/antigravity.mjs";
import { hashDirectory } from "../installer/core/hash.mjs";
import { buildZcodePayload, translateOutput } from "../installer/shims/antigravity-hook.mjs";

const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));
const SHIM_PATH = join(REPO_ROOT, "installer", "shims", "antigravity-hook.mjs");

const MADE = [];
function tmp(prefix) {
  const d = mkdtempSync(join(tmpdir(), prefix));
  MADE.push(d);
  return d;
}
process.on("exit", () => {
  for (const d of MADE) {
    try {
      rmSync(d, { recursive: true, force: true });
    } catch {}
  }
});

test("antigravityAdapter.plan：memory-loop 產出根目錄 hooks.json（timeout:10）、shim 與降級技能（無 $ARGUMENTS 殘留）", () => {
  const actions = antigravityAdapter.plan({
    repoRoot: REPO_ROOT,
    scope: "user",
    mode: "auto",
    homeDir: "C:/fake-home",
  });
  assert.equal(actions.length, 2);

  const ml = actions.find((a) => a.name === "memory-loop");
  assert.ok(ml);
  assert.equal(ml.kind, "plugin");
  assert.equal(ml.mode, "copy");
  assert.ok(ml.files["plugin.json"]);
  assert.ok(ml.files["hooks.json"]);
  assert.equal(ml.files["hooks/hooks.json"], undefined);
  assert.ok(ml.files["shims/antigravity-hook.mjs"]);
  assert.ok(ml.files["hooks/recall-memory.mjs"]);
  assert.ok(ml.files["hooks/lib/project.mjs"]);
  assert.doesNotMatch(ml.files["skills/memory-add/SKILL.md"], /installed_plugins\.json/);
  assert.doesNotMatch(ml.files["skills/memory-add/SKILL.md"], /\$ARGUMENTS/, "降級技能不應殘留 $ARGUMENTS");
  assert.doesNotMatch(ml.files["skills/memory-loop/SKILL.md"], /\$ARGUMENTS/, "降級技能不應殘留 $ARGUMENTS");
  assert.match(ml.files["skills/memory-add/SKILL.md"], /\.gemini/);

  const hooks = JSON.parse(ml.files["hooks.json"]);
  const ss = hooks["memory-loop-session"]?.SessionStart;
  assert.ok(Array.isArray(ss) && ss.length === 1);
  assert.equal(ss[0].type, "command");
  assert.equal(ss[0].timeout, 10);
  assert.match(ss[0].command, /antigravity-hook\.mjs recall-memory/);
});

test("antigravityAdapter.plan（R1+R7）：--mode copy 雜湊與磁碟一致；project scope 定位式指向 .agents/plugins/", () => {
  const copyActions = antigravityAdapter.plan({
    repoRoot: REPO_ROOT,
    scope: "user",
    mode: "copy",
    only: ["jtstudio-code-review"],
    homeDir: "C:/fake-home",
  });
  assert.equal(copyActions.length, 1);
  const act = copyActions[0];
  assert.equal(act.mode, "copy");

  // R1：實際落盤後 hashDirectory 必須與 renderedSha256 完全一致
  const dir = tmp("inst-adp-copy-");
  const owned = Object.keys(act.files);
  for (const rel of owned) {
    const abs = join(dir, ...rel.split("/"));
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, act.files[rel]);
  }
  assert.equal(hashDirectory(dir, owned), act.renderedSha256, "copy 渲染雜湊必須與磁碟雜湊一致");

  // R7：project scope 降級技能必須指向專案 .agents/plugins/，不可寫死 ~/.gemini/config
  const projActions = antigravityAdapter.plan({
    repoRoot: REPO_ROOT,
    scope: "project",
    only: ["memory-loop"],
    projectRoot: dir,
  });
  const projAdd = projActions[0].files["skills/memory-add/SKILL.md"];
  assert.match(projAdd, /\.agents/);
  assert.doesNotMatch(projAdd, /\.gemini/);
});

test("antigravity-hook shim（R9+R10）：正常轉譯＋子鉤子非零失敗／缺失／逾時皆 fail-open {} 並留 stderr 痕跡", () => {
  const zp = buildZcodePayload({
    conversationId: "conv-1",
    workspacePaths: ["/ws/demo"],
    hookEventName: "PreToolUse",
    toolCall: { id: "t1", name: "run_command", args: { CommandLine: "echo hi" } },
  });
  assert.equal(zp.hook_event_name, "PreToolUse");
  assert.equal(zp.cwd, "/ws/demo");
  assert.equal(zp.session_id, "conv-1");
  assert.equal(zp.tool_name, "run_command");
  assert.deepEqual(zp.tool_input, { CommandLine: "echo hi" });

  assert.deepEqual(
    translateOutput("SessionStart", JSON.stringify({ hookSpecificOutput: { additionalContext: "hello memory" } })),
    { injectSteps: [{ systemMessage: { systemMessage: "hello memory" } }] },
  );
  assert.deepEqual(
    translateOutput("PreToolUse", JSON.stringify({ hookSpecificOutput: { permissionDecision: "deny", permissionDecisionReason: "forbidden" } })),
    { decision: "deny", reason: "forbidden" },
  );
  assert.deepEqual(
    translateOutput("Stop", JSON.stringify({ decision: "block", reason: "distill first" })),
    { decision: "continue", reason: "distill first" },
  );
  assert.deepEqual(translateOutput("SessionStart", ""), {});
  assert.deepEqual(translateOutput("SessionStart", "{broken"), {});

  // R9 + M37/M38：實跑子行程非零退出、缺少鉤子與逾時，皆應輸出 {}（exit 0）且 stderr 留 fail_open 痕跡
  const fakePlugin = tmp("inst-shim-fail-");
  mkdirSync(join(fakePlugin, "hooks"), { recursive: true });
  writeFileSync(
    join(fakePlugin, "hooks", "broken.mjs"),
    'process.stdout.write(JSON.stringify({hookSpecificOutput:{additionalContext:"must-not-leak"}})); process.stderr.write("boom"); process.exit(1);\n',
  );
  writeFileSync(join(fakePlugin, "hooks", "slow.mjs"), "setTimeout(() => {}, 5000);\n");

  const rBroken = spawnSync(process.execPath, [SHIM_PATH, "broken"], {
    input: JSON.stringify({ hookEventName: "SessionStart", cwd: fakePlugin }),
    encoding: "utf-8",
    env: { ...process.env, PLUGIN_ROOT: fakePlugin },
  });
  assert.equal(rBroken.status, 0);
  assert.deepEqual(JSON.parse(rBroken.stdout), {}, "子進程非零退出不得轉譯其 stdout");
  assert.match(rBroken.stderr, /\[antigravity-hook fail_open\].*reason=child_failed/);

  const rMissing = spawnSync(process.execPath, [SHIM_PATH, "no-such-hook"], {
    input: JSON.stringify({ hookEventName: "SessionStart", cwd: fakePlugin }),
    encoding: "utf-8",
    env: { ...process.env, PLUGIN_ROOT: fakePlugin },
  });
  assert.equal(rMissing.status, 0);
  assert.deepEqual(JSON.parse(rMissing.stdout), {});
  assert.match(rMissing.stderr, /\[antigravity-hook fail_open\].*reason=hook_not_found/);

  const rSlow = spawnSync(process.execPath, [SHIM_PATH, "slow"], {
    input: JSON.stringify({ hookEventName: "SessionStart", cwd: fakePlugin }),
    encoding: "utf-8",
    env: { ...process.env, PLUGIN_ROOT: fakePlugin, HARNESS_SHIM_TIMEOUT_MS: "120" },
  });
  assert.equal(rSlow.status, 0);
  assert.deepEqual(JSON.parse(rSlow.stdout), {});
  assert.match(rSlow.stderr, /\[antigravity-hook fail_open\].*reason=timeout/);
});
