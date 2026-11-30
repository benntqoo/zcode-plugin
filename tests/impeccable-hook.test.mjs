// impeccable PostToolUse 桥的决策核心（2026-11-30）：
// wrapper 拉起引擎前先看被编辑的文件类型。引擎默认跳过的类型，再看项目有没有在
// detector.extensions 里声明它 —— 声明了引擎就扫，没声明才省掉那趟链路（本机约 0.17 s）。
// 这份名单是上游扫描范围的第二份描述 —— 所以留一份对照，并把「拿不准就启动」逐条钉死。
// 经公共入口（shouldLaunchEngine / runDesignHook）断言「项目声明后放行」的用例在
// tests/impeccable-declared-ext.test.mjs：那一文件只导入修复前也有的符号，
// 换回修复前的 hook-core.mjs 跑，核心用例会红、守卫用例仍绿。
import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import path from "node:path";
import {
  SKIPPED_BY_DEFAULT,
  editedPaths,
  skippedByDefault,
  declaredExtensionsOf,
  declaredByProject,
  shouldLaunchEngine,
  runDesignHook,
} from "../plugins/impeccable/hooks/lib/hook-core.mjs";

// 上游 crates/hook/src/hook_lib.rs 的 ALLOWED_EXTS（4.12.0，commit e8bb443）。
// re-vendor 时对照上游改这份；它一旦与 SKIPPED_BY_DEFAULT 相交，下一条测试会红。
const UPSTREAM_ALLOWED_EXTS = [
  ".tsx", ".jsx", ".html", ".htm", ".vue", ".svelte", ".astro",
  ".css", ".scss", ".sass", ".less", ".ts", ".js",
];

// 本盘根下的绝对路径，跨平台：Windows 上是 D:\proj\…，CI 上是 /proj/…
const ROOT = path.parse(process.cwd()).root;
const P = (...seg) => path.join(ROOT, ...seg);
const cfg = (ext) => JSON.stringify({ detector: { extensions: [{ ext, engine: "html" }] } });

const envelope = (filePath, cwd = P("elsewhere")) =>
  JSON.stringify({ hook_event_name: "PostToolUse", tool_name: "Edit", tool_input: { file_path: filePath }, cwd });

// 假的项目文件系统：{ 绝对路径: 文本 }。记下每次询问的路径；不在表里的回 null（= 文件不存在）。
function fakeProject(files = {}) {
  const asked = [];
  const readFile = (p) => {
    asked.push(p);
    return Object.prototype.hasOwnProperty.call(files, p) ? files[p] : null;
  };
  return { readFile, asked };
}
const NO_CONFIG = fakeProject();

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

test("对照：默认跳过的名单与上游 ALLOWED_EXTS 不相交", () => {
  const clash = [...SKIPPED_BY_DEFAULT].filter((e) => UPSTREAM_ALLOWED_EXTS.includes(`.${e}`));
  assert.deepEqual(clash, []);
});

test("引擎内置会扫的类型：不做配置检查，直接交给引擎", () => {
  for (const f of ["a.html", "a.htm", "a.css", "a.scss", "a.SCSS", "a.jsx", "a.tsx", "a.vue", "a.svelte", "a.astro", "a.js", "a.ts"]) {
    assert.equal(skippedByDefault(f), false, f);
  }
});

test("没把握的类型同样不做配置检查：无扩展名、未知扩展名", () => {
  for (const f of ["Makefile", ".gitignore", "a.", "dir/", "a.weird", "a.mjs", "a.cjs", "a.mdx", "a.php", "a.svg", "a.xml", "D:\\x\\ui"]) {
    assert.equal(skippedByDefault(f), false, f);
  }
});

test("引擎默认跳过的类型才进入配置检查（大小写不敏感）", () => {
  for (const f of ["README.md", "notes.MD", "x.json", "x.yaml", "x.yml", "x.toml", "package-lock.json", "Cargo.lock", "x.py", "x.sh", "x.ps1", "x.swift", "x.kt", "x.sql", "x.png", "x.pdf", "x.woff2", "D:\\x\\README.md"]) {
    assert.equal(skippedByDefault(f), true, f);
  }
});

test("declaredExtensionsOf：取 detector.extensions 里的 ext，空串与非字符串条目丢弃", () => {
  assert.deepEqual(
    declaredExtensionsOf(JSON.stringify({ detector: { extensions: [{ ext: ".md", engine: "html" }, { ext: ".blade.php" }] } })),
    [".md", ".blade.php"],
  );
  assert.deepEqual(
    declaredExtensionsOf(JSON.stringify({ detector: { extensions: [{ ext: "" }, { ext: 5 }, { ext: null }, { engine: "html" }, ".txt", { ext: ".txt" }] } })),
    [".txt"],
  );
  for (const text of [
    "{}",
    JSON.stringify({ detector: {} }),
    JSON.stringify({ detector: { extensions: ".md" } }),
    JSON.stringify({ detector: null }),
    JSON.stringify([{ ext: ".md" }]),
    "{not json",
    null,
    undefined,
    42,
  ]) {
    assert.deepEqual(declaredExtensionsOf(text), [], String(text));
  }
});

test("declaredByProject：项目声明了这个类型 → 引擎会扫（引擎 0.1.32 实测的四种写法）", () => {
  const read = (text, file = "README.md", at = P("proj")) => declaredByProject(path.join(at, file), fakeProject({ [path.join(at, ".impeccable", "config.json")]: text }).readFile);

  assert.equal(read(cfg(".md")), true, "同目录 config.json 声明 .md");
  assert.equal(
    declaredByProject(P("proj", "README.md"), fakeProject({ [P("proj", ".impeccable", "config.local.json")]: cfg(".md") }).readFile),
    true,
    "只有 config.local.json 声明也算",
  );
  assert.equal(read(cfg(".md"), "README.md", P("proj", "src", "ui")), true, "声明在上级目录");
  assert.equal(read(cfg(".md"), "UP.MD"), true, "文件名大写");
  assert.equal(read(cfg(".MD")), true, "声明大写");
  assert.equal(read(cfg("md")), true, "声明不带点");
  assert.equal(read(cfg(".blade.php"), "x.blade.php"), true, "复合扩展名按文件名结尾匹配（extname 是 .php）");
});

test("declaredByProject：守卫 —— 没声明就不扫，预过滤的收益留在这里", () => {
  const read = (files, file = "README.md") => declaredByProject(P("proj", file), fakeProject(files).readFile);
  const at = (name, text) => ({ [P("proj", ".impeccable", name)]: text });

  assert.equal(read({}), false, "没有 .impeccable");
  assert.equal(read(at("config.json", "{}")), false, "配置里没有 extensions");
  assert.equal(read(at("config.json", cfg(".txt"))), false, "声明的是别的类型");
  assert.equal(read(at("config.json", cfg(".md")), "notes.txt"), false, "文件是别的类型");
  assert.equal(read(at("config.json", "{not json")), false, "配置坏了 = 该文件没有声明");
  assert.equal(read(at("config.json", JSON.stringify({ detector: { extensions: [{ ext: "" }] } }))), false, "空 ext 不匹配任何文件");
  assert.equal(read(at("config.json", JSON.stringify({ detector: { extensions: [{ ext: 5 }] } }))), false, "非字符串 ext 不匹配任何文件");
  assert.equal(read({ [P("proj", "elsewhere", "config.json")]: cfg(".md") }), false, "配置不在向上找的路径上");
});

test("declaredByProject：从文件所在目录找到盘根，每层问两份配置；命中即停", () => {
  const empty = fakeProject();
  assert.equal(declaredByProject(P("proj", "src", "ui", "README.md"), empty.readFile), false);
  const folders = [...new Set(empty.asked.map((p) => path.dirname(path.dirname(p))))];
  assert.deepEqual(folders, [P("proj", "src", "ui"), P("proj", "src"), P("proj"), ROOT]);
  assert.deepEqual(
    empty.asked.slice(0, 2),
    [P("proj", "src", "ui", ".impeccable", "config.json"), P("proj", "src", "ui", ".impeccable", "config.local.json")],
  );

  // 声明在 proj：读到这里就返回，不再往上，也不再读同层的 config.local.json
  const hit = fakeProject({ [P("proj", ".impeccable", "config.json")]: cfg(".md") });
  assert.equal(declaredByProject(P("proj", "src", "ui", "README.md"), hit.readFile), true);
  assert.equal(hit.asked.at(-1), P("proj", ".impeccable", "config.json"));
  assert.equal(hit.asked.length, 5, "ui 两份 + src 两份 + proj 的 config.json");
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
  const launch = (text) => shouldLaunchEngine(Buffer.from(text), NO_CONFIG);
  assert.equal(launch(JSON.stringify({ toolName: "Edit", toolInput: { filePath: "README.md" } })), true, "驼峰信封交给引擎归一");
  assert.equal(launch(JSON.stringify({ hook_event_name: "PostToolUse", tool_name: "Edit" })), true, "没有路径字段");
  assert.equal(launch(JSON.stringify({ tool_name: "apply_patch", tool_input: { command: "x" } })), true, "apply_patch");
  assert.equal(launch("[]"), true, "非对象 JSON");
  assert.equal(launch('"x"'), true, "字符串 JSON");
  assert.equal(launch(""), true, "空输入");
  assert.equal(launch("{not json"), true, "坏 JSON");
});

test("shouldLaunchEngine：按文件类型决定，带 BOM 也一样；内置类型不碰配置", () => {
  const launch = (text) => {
    const proj = fakeProject();
    return { result: shouldLaunchEngine(Buffer.from(text), proj), asked: proj.asked };
  };
  // 默认跳过的路径：文件所在目录与盘根，各问两份
  const skippedAsks = [P("x", ".impeccable", "config.json"), P("x", ".impeccable", "config.local.json"), P(".impeccable", "config.json"), P(".impeccable", "config.local.json")];
  assert.deepEqual(launch(envelope(P("x", "README.md"))), { result: false, asked: skippedAsks });
  assert.deepEqual(launch("\uFEFF" + envelope(P("x", "a.json"))), { result: false, asked: skippedAsks });
  assert.deepEqual(launch(envelope(P("x", "src", "app.tsx"))), { result: true, asked: [] }, "内置类型不读配置");
  assert.deepEqual(launch("\uFEFF" + envelope(P("x", "a.css"))), { result: true, asked: [] }, "内置类型不读配置");
});

test("shouldLaunchEngine：同一事件里只要有一个可扫路径就启动", () => {
  const ev = JSON.stringify({ tool_name: "Edit", tool_input: { file_path: "notes.md", path: "ui/a.css" }, cwd: P("x") });
  assert.equal(shouldLaunchEngine(Buffer.from(ev), NO_CONFIG), true);
});

test("runDesignHook：引擎不扫的文件 → 不启动，退出 0", async () => {
  const f = fakeSpawner();
  const code = await runDesignHook(Buffer.from(envelope(P("x", "README.md"))), ATTEMPTS, { spawnFn: f.spawnFn, exists: () => true, readFile: NO_CONFIG.readFile });
  assert.equal(code, 0);
  assert.equal(f.calls.length, 0);
});

test("runDesignHook：可扫文件 → 只启动第一支，stdin 原样转交，退出码如实传导", async () => {
  const f = fakeSpawner();
  const input = envelope(P("x", "src", "app.tsx"));
  const code = await runDesignHook(Buffer.from(input), ATTEMPTS, { spawnFn: f.spawnFn, exists: () => true, readFile: NO_CONFIG.readFile });
  assert.equal(code, 7);
  assert.deepEqual(f.calls.map((c) => c.cmd), ["sh"]);
  assert.deepEqual(f.calls[0].args, ["/l", "hook"]);
  assert.deepEqual(f.calls[0].options.stdio, ["pipe", "inherit", "inherit"]);
  assert.equal(f.sent(f.calls[0]), input);
});

test("runDesignHook：sh 起不来就退到 cmd.exe", async () => {
  const f = fakeSpawner((n) => n === 1);
  const code = await runDesignHook(Buffer.from(envelope(P("x", "a.css"))), ATTEMPTS, { spawnFn: f.spawnFn, exists: () => true, readFile: NO_CONFIG.readFile });
  assert.equal(code, 7);
  assert.deepEqual(f.calls.map((c) => c.cmd), ["sh", "cmd.exe"]);
  assert.deepEqual(f.calls[1].args, ["/c", "/l.cmd", "hook"]);
});

test("runDesignHook：启动器文件不在就跳过那一支；全都起不来退出 0", async () => {
  const a = fakeSpawner();
  assert.equal(await runDesignHook(Buffer.from(envelope(P("x", "a.css"))), ATTEMPTS, { spawnFn: a.spawnFn, exists: (p) => p === "/l.cmd", readFile: NO_CONFIG.readFile }), 7);
  assert.deepEqual(a.calls.map((c) => c.cmd), ["cmd.exe"]);

  const b = fakeSpawner(() => true);
  assert.equal(await runDesignHook(Buffer.from(envelope(P("x", "a.css"))), ATTEMPTS, { spawnFn: b.spawnFn, exists: () => true, readFile: NO_CONFIG.readFile }), 0);
  assert.equal(b.calls.length, 2);

  const c = fakeSpawner();
  assert.equal(await runDesignHook(Buffer.from(envelope(P("x", "a.css"))), ATTEMPTS, { spawnFn: c.spawnFn, exists: () => false, readFile: NO_CONFIG.readFile }), 0);
  assert.equal(c.calls.length, 0);
});
