// 钩子入口的 fail-open 兜底（2026-11-30）。
//
// 背景：session-entrypoints.mjs 一直有顶层 try/catch，其余入口脚本没有 —— 库函数一旦意外抛错，
// 进程以 exit 1 结束，当次注入或规则判定直接丢失。官方语义下 0 / 2 以外的退出码是「报错」而非拦截，
// 所以不会卡住会话，但输出没了。现在各插件的入口都是同一个形状，本文件逐个守着。
//
// 故障怎么注入：`--import` 预载一个补丁模块，改掉内置模块上的函数后调 syncBuiltinESMExports()，
// 让钩子里的具名导入（`import { existsSync } from "node:fs"`）拿到打过补丁的版本。
// 补丁只在目标路径上抛，并写一个标记文件；测试断言标记存在 —— 证明异常真的在未受保护的代码段里
// 被触发过。少了这一步，「exit 0」的断言会在夹具没走到时空对空假绿。
// 对照组不带补丁跑同一份夹具，断言各钩子的正常输出确实经过那段代码。
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const hookPath = (file) => fileURLToPath(new URL(file, import.meta.url));

// 补丁模块：<module> 的 <fn> 在路径以 suffix 结尾时抛错（suffix 为空 = 每次都抛），并落标记文件；
// 其余调用原样转交。
const PRELOAD = `
import fs from "node:fs";
import path from "node:path";
import { syncBuiltinESMExports } from "node:module";
const [moduleName, fn, suffix, marker] = process.env.FAULT_ARGS.split("|");
// 补丁必须打在**默认导出**（CommonJS 的 exports 对象）上：import() 返回的命名空间对象是只读的，
// 往上面赋值不会生效，钩子里看到的仍是原函数（2026-11-30 踩过：故障没被触发，靠标记断言才发现）。
const mod = (await import(moduleName)).default;const orig = mod[fn];
mod[fn] = function patched(target, ...rest) {
  if (suffix === "" || String(target).split(path.sep).join("/").endsWith(suffix)) {
    fs.writeFileSync(marker, "hit"); // 同步落盘：钩子兜底后会立刻 exit，异步写可能来不及
    throw new Error("injected fault: " + fn + " on " + target);
  }
  return orig.call(mod, target, ...rest);
};
syncBuiltinESMExports();
`;

/** 一个像样的项目：有根标记、有规则文件、收件箱里有一条候选。 */
function tmpRepo() {
  const root = mkdtempSync(join(tmpdir(), "hook-fail-open-"));
  mkdirSync(join(root, ".git"));
  mkdirSync(join(root, ".agents", "memory", "inbox"), { recursive: true });
  writeFileSync(
    join(root, ".agents", "guardrails.json"),
    JSON.stringify({
      context: ["本项目用 pnpm"],
      rules: [{ tool: "Bash", pattern: "\\bnpm\\s+install\\b", action: "deny", reason: "本项目用 pnpm" }],
    }),
  );
  writeFileSync(
    join(root, ".agents", "memory", "inbox", "cand.json"),
    JSON.stringify({ id: "cand", ts: "2026-11-30T00:00:00.000Z", type: "fact", fact: "候选一条" }),
  );
  return root;
}

// 插件数据目录指到临时位置：skill-forge 的 Stop 钩子会往里写「本会话已提醒」的状态文件，
// 不能碰真实的 ~/.zcode/cli/plugins/data/。env 可覆盖 / 追加环境变量。
function runHook(entry, { cwd, payload, scratch, fault, env = {} }) {
  const args = fault ? ["--import", pathToFileURL(fault.preload).href, entry] : [entry];
  const r = spawnSync(process.execPath, args, {
    input: JSON.stringify(payload),
    encoding: "utf-8",
    cwd,
    env: {
      ...process.env,
      PLUGIN_TELEMETRY: "off", // 测试不往生产遥测里写
      ZCODE_PLUGIN_DATA: join(scratch, "plugin-data"),
      ...(fault ? { FAULT_ARGS: [fault.module, fault.fn, fault.suffix, fault.marker].join("|") } : {}),
      ...env,
    },
  });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}

const HOOKS = [
  {
    name: "session-rules.mjs（project-guardrails）",
    file: "../plugins/project-guardrails/hooks/session-rules.mjs",
    payload: (cwd) => ({ hook_event_name: "SessionStart", cwd }),
    // readGuardrailsFile 里的存在性检查不在任何 try 里
    fault: { module: "node:fs", fn: "existsSync", suffix: "guardrails.json" },
    control: (out) => assert.match(out.stdout, /本项目用 pnpm/),
  },
  {
    name: "pretooluse-guard.mjs（project-guardrails）",
    file: "../plugins/project-guardrails/hooks/pretooluse-guard.mjs",
    payload: (cwd) => ({
      hook_event_name: "PreToolUse",
      cwd,
      tool_name: "Bash",
      tool_input: { command: "npm install" },
    }),
    fault: { module: "node:fs", fn: "existsSync", suffix: "guardrails.json" },
    control: (out) => assert.match(out.stdout, /"permissionDecision":"deny"/),
  },
  {
    name: "recall-memory.mjs（memory-loop）",
    file: "../plugins/memory-loop/hooks/recall-memory.mjs",
    payload: (cwd) => ({ hook_event_name: "SessionStart", cwd }),
    // readInbox 里 existsSync 之后的 readdirSync —— 与 clear-inbox 删目录撞车时会真的抛
    fault: { module: "node:fs", fn: "readdirSync", suffix: "inbox" },
    control: (out) => assert.match(out.stdout, /收件箱有 1 条/),
  },
  {
    name: "session-skill-rules.js（skill-forge）",
    file: "../plugins/skill-forge/hooks/session-skill-rules.js",
    payload: (cwd) => ({ hook_event_name: "SessionStart", cwd }),
    // resolveSkillTarget 用 homedir() 判「工作区是不是 home」，判定本身不在任何 try 里
    fault: { module: "os", fn: "homedir", suffix: "" },
    control: (out) => assert.match(out.stdout, /\[skill-forge\] 上下文已被压缩/),
  },
  {
    name: "stop-skill-nudge.js（skill-forge）",
    file: "../plugins/skill-forge/hooks/stop-skill-nudge.js",
    // 同时满足「完成动作 + 经验信号 + 具体路径」且不提 SKILL.md 的一段收尾，才会被 block
    payload: (cwd) => ({
      hook_event_name: "Stop",
      cwd,
      session_id: `sess_fail_open_${process.pid}_${Math.random().toString(36).slice(2)}`,
      last_assistant_message:
        "已完成三个钩子入口的顶层兜底并跑通了全部回归测试，关键点在于任何异常都要退化为放行、而不是让进程以 exit 1 直接退出，改动落在 hooks/lib/io.js 里。",
    }),
    fault: { module: "os", fn: "homedir", suffix: "" },
    control: (out) => assert.match(out.stdout, /"decision":"block"/),
  },
];

for (const h of HOOKS) {
  const entry = hookPath(h.file);

  test(`${h.name}：对照组 —— 夹具确实走到了会抛错的那段代码`, () => {
    const root = tmpRepo();
    const scratch = mkdtempSync(join(tmpdir(), "hook-fail-open-scratch-"));
    try {
      const out = runHook(entry, { cwd: root, payload: h.payload(root), scratch });
      assert.equal(out.status, 0, out.stderr);
      h.control(out);
    } finally {
      rmSync(root, { recursive: true, force: true });
      rmSync(scratch, { recursive: true, force: true });
    }
  });

  test(`${h.name}：库函数意外抛错 → 放行（exit 0、无输出），且异常确实被触发`, () => {
    const root = tmpRepo();
    const scratch = mkdtempSync(join(tmpdir(), "hook-fail-open-scratch-"));
    const fault = { ...h.fault, preload: join(scratch, "fault-preload.mjs"), marker: join(scratch, "marker") };
    try {
      writeFileSync(fault.preload, PRELOAD, "utf-8");
      const out = runHook(entry, { cwd: root, payload: h.payload(root), scratch, fault });

      assert.ok(existsSync(fault.marker), "故障没有被触发 —— 夹具没走到目标代码，本条断言不可信");
      assert.equal(out.status, 0, `应以 exit 0 放行，实际 exit ${out.status}\n${out.stderr}`);
      assert.equal(out.stdout, "", "放行 = 空输出");
      assert.doesNotMatch(out.stderr, /injected fault/, "异常不应以未捕获的形式冒到 stderr");
    } finally {
      rmSync(root, { recursive: true, force: true });
      rmSync(scratch, { recursive: true, force: true });
    }
  });
}

// ---- stop-skill-nudge 的状态目录（resolveStateDir）----
// 只认宿主给的绝对路径，且不含 `..`；拿不到或不合规就退回临时目录下的固定子目录。

const STOP_NUDGE = HOOKS.find((h) => h.file.endsWith("stop-skill-nudge.js"));

test("stop-skill-nudge：状态目录只认绝对路径（不含 ..），否则退回临时目录下的固定子目录", () => {
  const scratch = mkdtempSync(join(tmpdir(), "hook-fail-open-dir-"));
  const fakeTmp = join(scratch, "tmp"); // 让 os.tmpdir() 落在这里：回退位置才可控、可断言
  mkdirSync(fakeTmp);
  const declaredAbs = join(scratch, "host-given-data");
  // 用 join 会把 `..` 规范化掉，这条必须字符串拼
  const withDotDot = `${join(scratch, "a")}${sep}..${sep}b`;
  const cases = [
    { name: "宿主给的绝对路径", value: declaredAbs, expectFallback: false },
    { name: "相对路径", value: "rel-data", expectFallback: true },
    { name: "绝对路径但含 ..", value: withDotDot, expectFallback: true },
    { name: "没给", value: "", expectFallback: true },
  ];
  const fallbackState = join(fakeTmp, "skill-forge", "nudge-state.json");
  try {
    for (const c of cases) {
      const root = tmpRepo();
      try {
        const out = runHook(STOP_NUDGE.file && hookPath(STOP_NUDGE.file), {
          cwd: root,
          payload: STOP_NUDGE.payload(root),
          scratch,
          env: { TEMP: fakeTmp, TMP: fakeTmp, ZCODE_PLUGIN_DATA: c.value },
        });
        assert.equal(out.status, 0, `${c.name}: ${out.stderr}`);
        assert.match(out.stdout, /"decision":"block"/, c.name); // 四种情形都走到了「记账」那一步

        const inDeclared = existsSync(join(declaredAbs, "nudge-state.json"));
        const inFallback = existsSync(fallbackState);
        if (c.expectFallback) {
          assert.ok(inFallback, `${c.name}：状态文件应落在临时目录下的固定子目录`);
          assert.ok(!inDeclared, `${c.name}：不该落进别的目录`);
          // 含 `..` 的那条规范化后指向 <scratch>/b —— 也不能落在那儿
          assert.ok(!existsSync(join(scratch, "b", "nudge-state.json")), `${c.name}：不该按规范化后的路径落盘`);
        } else {
          assert.ok(inDeclared, `${c.name}：状态文件应落在宿主给的目录`);
          assert.ok(!inFallback, `${c.name}：不该退回临时目录`);
        }
        // 相对路径绝不能相对 cwd 落盘
        assert.ok(!existsSync(join(root, "rel-data")), `${c.name}：不应在 cwd 下建出目录`);
        // 前一种情形留下的文件不能让后一种假绿
        rmSync(join(declaredAbs, "nudge-state.json"), { force: true });
        rmSync(fallbackState, { force: true });
      } finally {
        rmSync(root, { recursive: true, force: true });
      }
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});
