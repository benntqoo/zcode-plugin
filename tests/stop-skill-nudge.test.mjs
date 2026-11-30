// Stop 钩子的判定逻辑（plugins/skill-forge/hooks/stop-skill-nudge.mjs）。
//
// 2026-11-30 之前这个钩子只有 fail-open 测试（tests/hook-fail-open.test.mjs），判定本身没有回归 ——
// 改抑制正则时无从知道放行了谁、拦了谁。这里钉四件事：
//
//   正向  回复里报的是命令路径（.zcode/commands/<名>.md、.agents/commands/<名>.md）→ 放行。
//         /skill-forge 会把只由人触发的流程写成命令；不放行就会被再推一轮、逼出一个多余的 skill。
//   守卫  提到 SKILL.md → 放行；三个信号齐、没提任何落点 → 拦截（证明这组信号足以触发，正向用例不是空对空）；
//         同一会话第二次 → 放行（节流）。
//
// 拦截时连提示文案一起断言：文案里要给出命令落点，否则模型被推之后仍然只会写 skill。
// 入口经 pluginFile 取，带 ACCEPT_INSTALLED=1 时跑在安装态上。
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pluginFile } from "./support/plugin-file.mjs";

const ENTRY = pluginFile(import.meta.url, "../plugins/skill-forge/hooks/stop-skill-nudge.mjs");

// ---- 临时目录：用例删一遍，退出时再兜底清一遍（2026-11-30：漏清理的用例一天攒了 95 个夹具目录）----
const MADE = [];
function tmp(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  MADE.push(dir);
  return dir;
}
process.on("exit", () => {
  for (const dir of MADE) rmSync(dir, { recursive: true, force: true });
});

/** 一个像样的项目：有根标记，钩子才会把落点算到这里（否则向上会撞到 home 的 .zcode）。 */
function tmpRepo() {
  const repo = tmp("stop-skill-nudge-repo-");
  mkdirSync(join(repo, ".git"));
  return repo;
}

/**
 * 跑一次钩子。插件数据目录指到临时位置 —— 钩子往里写「本会话已提醒」的状态文件，不能碰真实的
 * ~/.zcode/cli/plugins/data/；遥测关掉。要验「同一会话第二次」就复用同一个 scratch。
 */
function run({ repo, scratch = tmp("stop-skill-nudge-scratch-"), sessionId, message }) {
  const r = spawnSync(process.execPath, [ENTRY], {
    input: JSON.stringify({ hook_event_name: "Stop", session_id: sessionId, cwd: repo, last_assistant_message: message }),
    encoding: "utf-8",
    cwd: repo,
    env: { ...process.env, ZCODE_PLUGIN_DATA: join(scratch, "plugin-data"), PLUGIN_TELEMETRY: "off" },
  });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}

// 完成动作 + 经验信号 + 具体路径，三个信号齐，长度过 80
const SIGNALS =
  "已修复构建。根因是 Windows 上的路径分隔符没有统一，这个坑绕开的方法是入口处统一成正斜杠，" +
  "而不是在每个调用点各自处理；详细过程见 src/app/main.ts 与 docs/notes/build.md，其余配置也已经完成。";
const NOFILE = `${SIGNALS} 本轮没有另外写文件。`;

test("回复报的是命令路径 → 放行（命令也是一种沉淀落点）", () => {
  for (const landing of [".zcode/commands/quote-paths.md", ".agents/commands/quote-paths.md"]) {
    const r = run({ repo: tmpRepo(), sessionId: "cmd", message: `${SIGNALS} 已写成命令 ${landing}，覆盖路径带空格的场景。` });
    assert.equal(r.status, 0, `${landing}: ${r.stderr}`);
    assert.equal(r.stdout, "", landing);
  }
});

test("守卫：提到 SKILL.md → 放行", () => {
  const r = run({ repo: tmpRepo(), sessionId: "skill", message: `${SIGNALS} 已写入 .zcode/skills/quote-paths/SKILL.md。` });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, "");
});

test("守卫：三个信号齐、没提任何落点 → 拦截，文案里有 skill 与命令两个落点", () => {
  const repo = tmpRepo();
  const r = run({ repo, sessionId: "block", message: NOFILE });
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.equal(out.decision, "block");
  const root = repo.replace(/\\/g, "/");
  assert.ok(out.reason.includes(`${root}/.zcode/skills/<kebab-name>/SKILL.md`), out.reason);
  assert.ok(out.reason.includes(`${root}/.zcode/commands/<kebab-name>.md`), out.reason);
});

test("守卫：同一会话第二次 → 放行（每个会话最多推一次）", () => {
  const repo = tmpRepo();
  const scratch = tmp("stop-skill-nudge-scratch-");
  const first = run({ repo, scratch, sessionId: "twice", message: NOFILE });
  assert.equal(JSON.parse(first.stdout).decision, "block", "第一次：拦截");
  const second = run({ repo, scratch, sessionId: "twice", message: NOFILE });
  assert.equal(second.status, 0, second.stderr);
  assert.equal(second.stdout, "", "第二次：放行");
  // 宿主给了数据目录时，状态文件直接落在它下面（只有回退到系统临时目录才套一层 skill-forge/）
  const stateFile = join(scratch, "plugin-data", "nudge-state.json");
  assert.deepEqual(JSON.parse(readFileSync(stateFile, "utf-8")), { twice: 1 }, "记账恰好在拦截之后写了一次");
});
