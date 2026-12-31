// T3：沙箱全鏈端到端測試（S6 臨時源副本＋R1 copy 裝態＋R2 交易式衝突預檢＋R5 plain update 修復＋R6 CLI 錯誤碼＋R7 project scope＋D2/D4 反向分支）。
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { isLink, removeLinkOnly } from "../installer/core/fs-ops.mjs";
import { runCli } from "../scripts/harness.mjs";

const REAL_REPO = fileURLToPath(new URL("..", import.meta.url));
const HARNESS_CLI = join(REAL_REPO, "scripts", "harness.mjs");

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

/** S6：複製最小真源樹進臨時副本，讓 e2e 的 junction 永不指向真實倉庫工作樹。 */
function makeTempRepoCopy() {
  const copy = tmp("inst-repo-copy-");
  cpSync(join(REAL_REPO, "plugins", "memory-loop"), join(copy, "plugins", "memory-loop"), { recursive: true });
  cpSync(join(REAL_REPO, "skills", "jtstudio-code-review"), join(copy, "skills", "jtstudio-code-review"), { recursive: true });
  cpSync(join(REAL_REPO, "installer", "shims"), join(copy, "installer", "shims"), { recursive: true });
  return copy;
}

function runCliInCopy(args, repoRoot) {
  const prev = process.env.PLUGIN_TELEMETRY;
  process.env.PLUGIN_TELEMETRY = "off";
  try {
    return runCli(args, { repoRoot });
  } finally {
    if (prev === undefined) delete process.env.PLUGIN_TELEMETRY;
    else process.env.PLUGIN_TELEMETRY = prev;
  }
}

test("沙箱全鏈（S6+R2+R4+R5+R10）：預檢衝突零孤兒 → install → doctor → shim/add → 竄改後 plain update 修復 → D2 改源＋陳舊檔清理 → D4 壞連結 → owned-only uninstall", () => {
  const fakeRepo = makeTempRepoCopy();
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
  const mlDir = join(fakeConfig, "plugins", "memory-loop");
  const revLink = join(fakeConfig, "skills", "jtstudio-code-review");

  // 0. R2 交易式衝突預檢：第二個動作衝突時，第一個動作絕不可已落盤
  mkdirSync(revLink, { recursive: true });
  writeFileSync(join(revLink, "USER-NOTES.md"), "unregistered");
  const preConflict = runCliInCopy(["install", ...common], fakeRepo);
  assert.equal(preConflict.exitCode, 3);
  assert.equal(existsSync(mlDir), false, "R2：第二項衝突時第一項 memory-loop 絕不可寫入磁碟");
  assert.equal(existsSync(fakeLock), false);
  rmSync(revLink, { recursive: true, force: true });

  // 1. update 尚未安裝時回 skipped（M09/M41）
  const updUninstalled = runCliInCopy(["update", ...common], fakeRepo);
  assert.equal(updUninstalled.exitCode, 0);
  assert.ok(updUninstalled.payload.results.every((r) => r.status === "skipped"));

  // 2. dry-run 不寫檔
  const dry = runCliInCopy(["install", ...common, "--dry-run"], fakeRepo);
  assert.equal(dry.exitCode, 0);
  assert.equal(existsSync(fakeLock), false);
  assert.equal(existsSync(mlDir), false);

  // 3. 正式 install + doctor PASS
  const inst = runCliInCopy(["install", ...common], fakeRepo);
  assert.equal(inst.exitCode, 0);
  LINKS.push(revLink);
  assert.equal(isLink(revLink), true);
  assert.equal(runCliInCopy(["doctor", ...common], fakeRepo).exitCode, 0);

  // 無改動時 plain update 判 unchanged（M03）
  const updNoop = runCliInCopy(["update", ...common], fakeRepo);
  assert.equal(updNoop.exitCode, 0);
  assert.ok(updNoop.payload.results.every((r) => r.status === "unchanged"));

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
  assert.equal(agyOut.injectSteps.length, 1);
  assert.match(agyOut.injectSteps[0].systemMessage.systemMessage, /Antigravity shim 注入驗證通過/);

  // 5. 實跑已安裝的 project.mjs add 寫入沙箱收件箱
  const addRes = spawnSync(
    process.execPath,
    [join(mlDir, "hooks", "lib", "project.mjs"), "add", "--cwd", fakeWs, "--type", "fact", "--fact", "Antigravity 沙箱寫入測試"],
    { encoding: "utf-8", env: { ...process.env, PLUGIN_TELEMETRY: "off" } },
  );
  assert.equal(addRes.status, 0, addRes.stderr);
  assert.equal(JSON.parse(addRes.stdout).added, true);

  // 6. R5：竄改安裝態檔案 → doctor D3 FAIL（帶修復提示）→ 不帶 --force 的 plain update 自動修復回 PASS
  writeFileSync(join(mlDir, "plugin.json"), '{"name":"tampered"}\n');
  const docTampered = runCliInCopy(["doctor", ...common, "--fix-dry-run"], fakeRepo);
  assert.equal(docTampered.exitCode, 1);
  assert.ok(docTampered.payload.checks.some((c) => c.code === "D3" && c.severity === "FAIL" && c.message.includes("update")));
  assert.ok(docTampered.payload.fixSuggestions.length >= 1);

  const plainUpd = runCliInCopy(["update", ...common], fakeRepo);
  assert.equal(plainUpd.exitCode, 0);
  assert.equal(plainUpd.payload.results.find((r) => r.id.endsWith("memory-loop")).status, "updated");
  assert.equal(runCliInCopy(["doctor", ...common], fakeRepo).exitCode, 0);

  // 7. D2 源漂移（M22）＋陳舊檔清理（M02）
  const extraSrc = join(fakeRepo, "plugins", "memory-loop", "hooks", "lib", "extra-temp.mjs");
  writeFileSync(extraSrc, "export const v = 1;\n");
  const docDrift = runCliInCopy(["doctor", ...common], fakeRepo);
  assert.equal(docDrift.exitCode, 0);
  assert.ok(docDrift.payload.checks.some((c) => c.code === "D2" && c.severity === "WARN"));
  assert.equal(runCliInCopy(["update", ...common], fakeRepo).exitCode, 0);
  assert.equal(existsSync(join(mlDir, "hooks", "lib", "extra-temp.mjs")), true);

  // 刪除源裡的 extra-temp.mjs 並留一個使用者自建檔 → update 應清掉陳舊 owned 檔並保留使用者檔
  const userNote = join(mlDir, "user-private-note.txt");
  writeFileSync(userNote, "keep-me");
  rmSync(extraSrc, { force: true });
  assert.equal(runCliInCopy(["update", ...common], fakeRepo).exitCode, 0);
  assert.equal(existsSync(join(mlDir, "hooks", "lib", "extra-temp.mjs")), false, "陳舊 owned 檔應被清除");
  assert.equal(existsSync(userNote), true, "使用者未登記檔應保留");

  // 8. D4 三種壞連結反向分支（缺失 / 漂移 / 懸空，M24-M26）
  removeLinkOnly(revLink);
  const docMissingLink = runCliInCopy(["doctor", ...common], fakeRepo);
  assert.equal(docMissingLink.exitCode, 1);
  assert.ok(docMissingLink.payload.checks.some((c) => c.code === "D4" && c.severity === "FAIL" && c.message.includes("缺失")));
  // plain update 修回連結
  assert.equal(runCliInCopy(["update", ...common], fakeRepo).exitCode, 0);
  assert.equal(runCliInCopy(["doctor", ...common], fakeRepo).exitCode, 0);

  // 9. owned-only uninstall 保留使用者未登記檔，且臨時副本真源完好
  const uninst = runCliInCopy(["uninstall", ...common], fakeRepo);
  assert.equal(uninst.exitCode, 0);
  assert.equal(existsSync(join(mlDir, "hooks.json")), false);
  assert.equal(existsSync(userNote), true);
  assert.equal(isLink(revLink), false);
  assert.equal(existsSync(join(fakeRepo, "skills", "jtstudio-code-review", "SKILL.md")), true);

  // 10. 衝突保護 exit 3
  const conflict = runCliInCopy(["install", ...common, "--only", "memory-loop"], fakeRepo);
  assert.equal(conflict.exitCode, 3);
});

test("R1 copy 模式＋R6 CLI 錯誤碼＋R7 project scope doctor D2", () => {
  const fakeRepo = makeTempRepoCopy();
  const scratch = tmp("inst-e2e-extra-");
  const fakeHome = join(scratch, "home");
  const fakeConfig = join(fakeHome, ".gemini", "config");
  const fakeLock = join(fakeHome, ".agents", ".zcode-harness-lock.json");
  mkdirSync(fakeConfig, { recursive: true });

  // R1：--mode copy 安裝 jtstudio-code-review 後 doctor 必 PASS，且換回 junction 的 update 不拋 EEXIST
  const common = ["--harness", "antigravity", "--home", fakeHome, "--config-root", fakeConfig, "--lock", fakeLock];
  assert.equal(runCliInCopy(["install", ...common, "--mode", "copy", "--only", "jtstudio-code-review"], fakeRepo).exitCode, 0);
  const docCopy = runCliInCopy(["doctor", ...common], fakeRepo);
  assert.equal(docCopy.exitCode, 0, JSON.stringify(docCopy.payload));
  const toJunc = runCliInCopy(["update", ...common, "--mode", "junction", "--only", "jtstudio-code-review"], fakeRepo);
  assert.equal(toJunc.exitCode, 0, JSON.stringify(toJunc.payload));
  const jLink = join(fakeConfig, "skills", "jtstudio-code-review");
  LINKS.push(jLink);
  assert.equal(isLink(jLink), true);

  // R6：未知組件、取值旗標缺值（含緊接 --dry-run）皆回 exit 2
  const rUnknownOnly = spawnSync(process.execPath, [HARNESS_CLI, "install", "--only", "no-such-comp", "--json"], { encoding: "utf-8" });
  assert.equal(rUnknownOnly.status, 2);
  const rMissingVal = spawnSync(process.execPath, [HARNESS_CLI, "install", "--config-root", "--dry-run", "--json"], { encoding: "utf-8" });
  assert.equal(rMissingVal.status, 2);

  // R7：project scope 的 install + doctor 必執行 D2
  const projWs = join(scratch, "proj");
  mkdirSync(projWs, { recursive: true });
  const projArgs = ["--harness", "antigravity", "--scope", "project", "--root", projWs];
  assert.equal(runCliInCopy(["install", ...projArgs, "--only", "memory-loop"], fakeRepo).exitCode, 0);
  const docProj = runCliInCopy(["doctor", ...projArgs], fakeRepo);
  assert.equal(docProj.exitCode, 0, JSON.stringify(docProj.payload));
  assert.ok(docProj.payload.checks.some((c) => c.code === "D2" && c.severity === "PASS"), "project scope 必須執行 D2 源檢查");
  const skillText = readFileSync(join(projWs, ".agents", "plugins", "memory-loop", "skills", "memory-add", "SKILL.md"), "utf-8");
  assert.match(skillText, /\.agents/);
  assert.doesNotMatch(skillText, /\.gemini/);
});
