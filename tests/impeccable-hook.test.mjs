// impeccable PostToolUse 桥的决策核心（2026-11-30）：
// wrapper 拉起引擎前先看被编辑的文件类型，引擎永远不扫的类型直接放行，
// 省掉一次 sh → 启动器 → 引擎的链路（本机约 0.17 s）。
// 这份否认表与上游的扫描范围是两套实现守同一个不变量 —— 所以留一份对照，
// 并把「拿不准就启动」逐条钉死：这个过滤器只会多扫，不会漏扫。
import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import {
  NEVER_SCANNED,
  editedPaths,
  engineCanScan,
  shouldLaunchEngine,
  runDesignHook,
} from "../plugins/impeccable/hooks/lib/hook-core.mjs";

// 上游 crates/hook/src/hook_lib.rs 的 ALLOWED_EXTS（4.12.0，commit e8bb443）。
// re-vendor 时对照上游改这份；它一旦与 NEVER_SCANNED 相交，下一条测试会红。
const UPSTREAM_ALLOWED_EXTS = [
  ".tsx", ".jsx", ".html", ".htm", ".vue", ".svelte", ".astro",
  ".css", ".scss", ".sass", ".less", ".ts", ".js",
];

const envelope = (filePath) =>
  JSON.stringify({ hook_event_name: "PostToolUse", tool_name: "Edit", tool_input: { file_path: filePath }, cwd: "D:/x" });

// 假的 spawn：记下每次调用与写进 stdin 的字节；fails(第几次调用) 为真时模拟 spawn 失败。
function fakeSpawner(fails = () => false) {
  const calls = [];
  const spawnFn = (cmd, args, options) => {
    const stdin = [];
    calls.push({ cmd, args, options, stdin });
    const child = new EventEmitter();
    child.stdin = new PassThrough();
    child.stdin.on("data", (c) => stdin.push(c));
    process.nextTick(() => {
      if (fails(calls.length)) child.emit("error", new Error("spawn sh ENOENT"));
      else child.emit("close", 7);
    });
    return child;
  };
  const sent = (call) => Buffer.concat(call.stdin).toString("utf8");
  return { spawnFn, calls, sent };
}

const ATTEMPTS = [
  ["sh", ["/l", "hook"], "/l"],
  ["cmd.exe", ["/c", "/l.cmd", "hook"], "/l.cmd"],
];

test("对照：否认表与上游 ALLOWED_EXTS 不相交", () => {
  const clash = [...NEVER_SCANNED].filter((e) => UPSTREAM_ALLOWED_EXTS.includes(`.${e}`));
  assert.deepEqual(clash, []);
});

test("引擎会扫的类型一律放行", () => {
  for (const f of ["a.html", "a.htm", "a.css", "a.scss", "a.SCSS", "a.jsx", "a.tsx", "a.vue", "a.svelte", "a.astro", "a.js", "a.ts"]) {
    assert.equal(engineCanScan(f), true, f);
  }
});

test("没把握的类型也放行：无扩展名、未知扩展名、引擎默认不扫但项目可以配置的类型", () => {
  for (const f of ["Makefile", ".gitignore", "a.", "dir/", "a.weird", "a.mjs", "a.cjs", "a.mdx", "a.php", "a.svg", "a.xml", "D:\\x\\ui"]) {
    assert.equal(engineCanScan(f), true, f);
  }
});

test("引擎从不扫的类型直接跳过（大小写不敏感）", () => {
  for (const f of ["README.md", "notes.MD", "x.json", "x.yaml", "x.yml", "x.toml", "package-lock.json", "Cargo.lock", "x.py", "x.sh", "x.ps1", "x.swift", "x.kt", "x.sql", "x.png", "x.pdf", "x.woff2", "D:\\x\\README.md"]) {
    assert.equal(engineCanScan(f), false, f);
  }
});

test("被编辑路径按引擎的顺序取：tool_input.file_path → tool_input.path → 顶层 file_path", () => {
  assert.deepEqual(
    editedPaths({ tool_name: "Edit", tool_input: { file_path: "b.css", path: "a.css" }, file_path: "c.css" }),
    ["b.css", "a.css", "c.css"],
  );
  assert.deepEqual(editedPaths({ tool_name: "Edit", tool_input: { file_path: "a.css", path: "a.css" } }), ["a.css"]);
  assert.deepEqual(editedPaths({ tool_name: "Write", tool_input: { path: "a.css" } }), ["a.css"]);
  assert.deepEqual(editedPaths({ tool_name: "Edit", tool_input: { file_path: "" }, file_path: "a.css" }), ["a.css"]);
  assert.deepEqual(editedPaths({ tool_name: "Edit", tool_input: { file_path: 42 } }), []);
  assert.deepEqual(editedPaths("not an object"), []);
  assert.deepEqual(editedPaths([]), []);
});

test("apply_patch 的路径藏在补丁正文里，本桥不解析 → 当作没取到", () => {
  assert.deepEqual(editedPaths({ tool_name: "apply_patch", tool_input: { command: "*** Begin Patch" } }), []);
});

test("shouldLaunchEngine：拿不准就启动", () => {
  const launch = (text) => shouldLaunchEngine(Buffer.from(text));
  assert.equal(launch(JSON.stringify({ toolName: "Edit", toolInput: { filePath: "README.md" } })), true, "驼峰信封交给引擎归一");
  assert.equal(launch(JSON.stringify({ hook_event_name: "PostToolUse", tool_name: "Edit" })), true, "没有路径字段");
  assert.equal(launch(JSON.stringify({ tool_name: "apply_patch", tool_input: { command: "x" } })), true, "apply_patch");
  assert.equal(launch("[]"), true, "非对象 JSON");
  assert.equal(launch('"x"'), true, "字符串 JSON");
  assert.equal(launch(""), true, "空输入");
  assert.equal(launch("{not json"), true, "坏 JSON");
});

test("shouldLaunchEngine：按文件类型决定，带 BOM 也一样", () => {
  assert.equal(shouldLaunchEngine(Buffer.from(envelope("README.md"))), false);
  assert.equal(shouldLaunchEngine(Buffer.from(envelope("src/app.tsx"))), true);
  assert.equal(shouldLaunchEngine(Buffer.from("\uFEFF" + envelope("a.json"))), false);
  assert.equal(shouldLaunchEngine(Buffer.from("\uFEFF" + envelope("a.css"))), true);
});

test("shouldLaunchEngine：同一事件里只要有一个可扫路径就启动", () => {
  const ev = JSON.stringify({ tool_name: "Edit", tool_input: { file_path: "notes.md", path: "ui/a.css" } });
  assert.equal(shouldLaunchEngine(Buffer.from(ev)), true);
});

test("runDesignHook：引擎不扫的文件 → 不启动，退出 0", async () => {
  const f = fakeSpawner();
  const code = await runDesignHook(Buffer.from(envelope("README.md")), ATTEMPTS, { spawnFn: f.spawnFn, exists: () => true });
  assert.equal(code, 0);
  assert.equal(f.calls.length, 0);
});

test("runDesignHook：可扫文件 → 只启动第一支，stdin 原样转交，退出码如实传导", async () => {
  const f = fakeSpawner();
  const input = envelope("src/app.tsx");
  const code = await runDesignHook(Buffer.from(input), ATTEMPTS, { spawnFn: f.spawnFn, exists: () => true });
  assert.equal(code, 7);
  assert.deepEqual(f.calls.map((c) => c.cmd), ["sh"]);
  assert.deepEqual(f.calls[0].args, ["/l", "hook"]);
  assert.deepEqual(f.calls[0].options.stdio, ["pipe", "inherit", "inherit"]);
  assert.equal(f.sent(f.calls[0]), input);
});

test("runDesignHook：sh 起不来就退到 cmd.exe", async () => {
  const f = fakeSpawner((n) => n === 1);
  const code = await runDesignHook(Buffer.from(envelope("a.css")), ATTEMPTS, { spawnFn: f.spawnFn, exists: () => true });
  assert.equal(code, 7);
  assert.deepEqual(f.calls.map((c) => c.cmd), ["sh", "cmd.exe"]);
  assert.deepEqual(f.calls[1].args, ["/c", "/l.cmd", "hook"]);
});

test("runDesignHook：启动器文件不在就跳过那一支；全都起不来退出 0", async () => {
  const a = fakeSpawner();
  assert.equal(await runDesignHook(Buffer.from(envelope("a.css")), ATTEMPTS, { spawnFn: a.spawnFn, exists: (p) => p === "/l.cmd" }), 7);
  assert.deepEqual(a.calls.map((c) => c.cmd), ["cmd.exe"]);

  const b = fakeSpawner(() => true);
  assert.equal(await runDesignHook(Buffer.from(envelope("a.css")), ATTEMPTS, { spawnFn: b.spawnFn, exists: () => true }), 0);
  assert.equal(b.calls.length, 2);

  const c = fakeSpawner();
  assert.equal(await runDesignHook(Buffer.from(envelope("a.css")), ATTEMPTS, { spawnFn: c.spawnFn, exists: () => false }), 0);
  assert.equal(c.calls.length, 0);
});
