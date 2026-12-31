// T3：沙箱全鏈端到端測試（dry-run → install → doctor → 實跑 Antigravity shim 與 memory-add → 竄改偵測 → update → owned-only uninstall）。
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { isLink, removeLinkOnly } from "../installer/core/fs-ops.mjs";

const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));
const HARNESS_CLI = join(REPO_ROOT, "scripts", "harness.mjs");

const MADE = [];
const LINKS = [];
function tmp(prefix) {
  const d = mkdtempSync(join(tmpdir(), prefix));
  MADE.push(d);
  return d;
}
process.on("exit", () => {
  for (const l of LINKS) {
    try {
      removeLinkOnly(l);
    } catch {}
  }
  for (const d of MADE) {
    try {
      rmSync(d, { recursive: true, force: true });
    } catch {}
  }
});

function runHarness(args) {
  const r = spawnSync(process.execPath, [HARNESS_CLI, ...args, "--json"], {
    encoding: "utf-8",
    env: { ...process.env, PLUGIN_TELEMETRY: "off" },
  });
  return { status: r.status, json: JSON.parse(r.stdout), stderr: r.stderr };
}

test("沙箱全鏈：dry-run → install → doctor PASS → 實跑 shim/add → 衝突保護 → 漂移偵測 → update → owned-only uninstall", () => {
  const scratch = tmp("inst-e2e-");
  const fakeHome = join(scratch, "home");
  const fakeConfig = join(fakeHome, ".gemini", "config");
  const fakeLock = join(fakeHome, ".agents", ".zcode-harness-lock.json");
  const fakeWs = join(scratch, "ws");
  mkdirSync(fakeConfig, { recursive: true });
  writeFileSync(join(fakeConfig, "config.json"), JSON.stringify({ plugins: {}, userSettings: {} }, null, 2));
  mkdirSync(join(fakeWs, ".git"), { recursive: true });
  mkdirSync(join(fakeWs, ".agents", "memory"), { recursive: true });
  writeFileSync(
    join(fakeWs, ".agents", "memory", "MEMORY.md"),
    "<!-- memory-loop -->\n# 測試記憶\n- **沙箱事實**：Antigravity shim 注入驗證通過。\n",
  );

  const common = ["--harness", "antigravity", "--home", fakeHome, "--config-root", fakeConfig, "--lock", fakeLock];

  // 1. dry-run：不寫任何檔案
  const dry = runHarness(["install", ...common, "--dry-run"]);
  assert.equal(dry.status, 0);
  assert.equal(existsSync(fakeLock), false);
  assert.equal(existsSync(join(fakeConfig, "plugins", "memory-loop")), false);
  assert.equal(dry.json.results.length, 2);

  // 2. 正式 install
  const inst = runHarness(["install", ...common]);
  assert.equal(inst.status, 0, inst.stderr);
  assert.equal(existsSync(fakeLock), true);
  const mlDir = join(fakeConfig, "plugins", "memory-loop");
  const revLink = join(fakeConfig, "skills", "jtstudio-code-review");
  LINKS.push(revLink);
  assert.equal(existsSync(join(mlDir, "hooks.json")), true);
  assert.equal(isLink(revLink), true);

  // 3. doctor 應全綠
  const doc1 = runHarness(["doctor", ...common]);
  assert.equal(doc1.status, 0, JSON.stringify(doc1.json));
  assert.equal(doc1.json.ok, true);
  assert.equal(doc1.json.hardFails, 0);

  // 4. 實跑已安裝的 Antigravity shim（SessionStart → injectSteps）
  const shimRes = spawnSync(process.execPath, [join(mlDir, "shims", "antigravity-hook.mjs"), "recall-memory"], {
    cwd: mlDir,
    input: JSON.stringify({
      conversationId: "conv-e2e",
      workspacePaths: [fakeWs],
      cwd: fakeWs,
      hookEventName: "SessionStart",
    }),
    encoding: "utf-8",
    env: { ...process.env, PLUGIN_ROOT: mlDir, PLUGIN_TELEMETRY: "off" },
  });
  assert.equal(shimRes.status, 0, shimRes.stderr);
  const agyOut = JSON.parse(shimRes.stdout);
  assert.ok(Array.isArray(agyOut.injectSteps) && agyOut.injectSteps.length === 1);
  assert.match(agyOut.injectSteps[0].systemMessage.systemMessage, /Antigravity shim 注入驗證通過/);

  // 5. 實跑已安裝的 memory-loop project.mjs add 寫入沙箱收件箱
  const addRes = spawnSync(
    process.execPath,
    [join(mlDir, "hooks", "lib", "project.mjs"), "add", "--cwd", fakeWs, "--type", "fact", "--fact", "Antigravity 沙箱寫入測試"],
    { encoding: "utf-8", env: { ...process.env, PLUGIN_TELEMETRY: "off" } },
  );
  assert.equal(addRes.status, 0, addRes.stderr);
  const addJson = JSON.parse(addRes.stdout);
  assert.equal(addJson.added, true);
  assert.equal(addJson.pending, 1);

  // 6. 竄改安裝態檔案 → doctor 必抓出 D3 FAIL → update --force 修復回 PASS
  writeFileSync(join(mlDir, "plugin.json"), '{"name":"tampered"}\n');
  const docTampered = runHarness(["doctor", ...common]);
  assert.equal(docTampered.status, 1);
  assert.ok(docTampered.json.checks.some((c) => c.code === "D3" && c.severity === "FAIL"));

  const upd = runHarness(["update", ...common, "--force"]);
  assert.equal(upd.status, 0);
  const docRestored = runHarness(["doctor", ...common]);
  assert.equal(docRestored.status, 0);
  assert.equal(docRestored.json.ok, true);

  // 7. owned-only 卸載：在安裝目錄放一個未登記使用者檔案，卸載後必須完整保留，且真源不傷
  const userNote = join(mlDir, "user-private-note.txt");
  writeFileSync(userNote, "keep-me");
  const uninst = runHarness(["uninstall", ...common]);
  assert.equal(uninst.status, 0);
  assert.equal(existsSync(join(mlDir, "hooks.json")), false);
  assert.equal(existsSync(userNote), true, "owned-only 卸載不得刪除未登記的使用者檔案");
  assert.equal(isLink(revLink), false, "skill junction 應已移除");
  assert.equal(existsSync(join(REPO_ROOT, "skills", "jtstudio-code-review", "SKILL.md")), true, "倉內真源必須完好");

  // 8. 衝突保護：目標已存在且不在鎖檔內 → exit 3
  const conflict = runHarness(["install", ...common, "--only", "memory-loop"]);
  assert.equal(conflict.status, 3, "已有未登記目標目錄且無 --force 時必須 exit 3");
});
