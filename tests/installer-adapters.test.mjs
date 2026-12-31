// T2：Antigravity Adapter 契約與 protojson shim 轉譯單元測試。
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { antigravityAdapter } from "../installer/adapters/antigravity.mjs";
import { buildZcodePayload, translateOutput } from "../installer/shims/antigravity-hook.mjs";

const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));

test("antigravityAdapter.plan：memory-loop 產出根目錄 hooks.json、shim 與降級技能；無 hooks/hooks.json", () => {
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
  assert.ok(ml.files["hooks.json"], "原生 Antigravity 插件必須在根目錄產出 hooks.json");
  assert.equal(ml.files["hooks/hooks.json"], undefined, "不可複製 ZCode 專用 hooks/hooks.json");
  assert.ok(ml.files["shims/antigravity-hook.mjs"]);
  assert.ok(ml.files["hooks/recall-memory.mjs"]);
  assert.ok(ml.files["hooks/lib/project.mjs"]);
  assert.ok(ml.files["skills/memory-add/SKILL.md"]);
  assert.ok(ml.files["skills/memory-loop/SKILL.md"]);
  assert.doesNotMatch(ml.files["skills/memory-add/SKILL.md"], /installed_plugins\.json/, "不可殘留 ZCode 註冊表定位式");
  assert.match(ml.files["skills/memory-add/SKILL.md"], /\.gemini/, "應改指 Antigravity 插件路徑");
  assert.deepEqual(ml.degraded, [
    "commands:/memory-add -> skill:memory-add",
    "commands:/memory-loop -> skill:memory-loop",
  ]);

  const hooks = JSON.parse(ml.files["hooks.json"]);
  const ss = hooks["memory-loop-session"]?.SessionStart;
  assert.ok(Array.isArray(ss) && ss.length === 1);
  assert.equal(ss[0].type, "command");
  assert.match(ss[0].command, /antigravity-hook\.mjs recall-memory/);

  const rev = actions.find((a) => a.name === "jtstudio-code-review");
  assert.ok(rev);
  assert.equal(rev.kind, "skill");
  assert.equal(rev.mode, "junction");
  assert.ok(rev.linkTarget.endsWith("jtstudio-code-review"));
});

test("antigravityAdapter.plan：--mode copy 時 jtstudio-code-review 走 copy 模式並計算雜湊", () => {
  const actions = antigravityAdapter.plan({
    repoRoot: REPO_ROOT,
    scope: "user",
    mode: "copy",
    only: ["jtstudio-code-review"],
    homeDir: "C:/fake-home",
  });
  assert.equal(actions.length, 1);
  assert.equal(actions[0].mode, "copy");
  assert.ok(actions[0].files["SKILL.md"]);
  assert.ok(actions[0].files["references/report-template.md"]);
  assert.ok(actions[0].files["references/review-task-template.md"]);
});

test("antigravity-hook shim：camelCase stdin 轉譯與 strict protojson 輸出（SessionStart / PreToolUse / Stop / fail-open）", () => {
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

  // SessionStart → injectSteps
  const ssOut = translateOutput(
    "SessionStart",
    JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: "hello memory" } }),
  );
  assert.deepEqual(ssOut, {
    injectSteps: [{ systemMessage: { systemMessage: "hello memory" } }],
  });

  // PreToolUse → decision + reason
  const preOut = translateOutput(
    "PreToolUse",
    JSON.stringify({ hookSpecificOutput: { permissionDecision: "deny", permissionDecisionReason: "forbidden" } }),
  );
  assert.deepEqual(preOut, { decision: "deny", reason: "forbidden" });

  // Stop block → continue
  const stopOut = translateOutput("Stop", JSON.stringify({ decision: "block", reason: "distill first" }));
  assert.deepEqual(stopOut, { decision: "continue", reason: "distill first" });

  // 空輸出與損毀 JSON → fail-open {}
  assert.deepEqual(translateOutput("SessionStart", ""), {});
  assert.deepEqual(translateOutput("SessionStart", "{broken"), {});
});
