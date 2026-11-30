// 「项目把引擎默认跳过的扩展名声明进 detector.extensions 后，编辑钩子必须照常唤醒引擎」
// 的行为回归（2026-11-30）。首版预过滤把否认表当成「引擎永远不扫」，实测不成立：
// 引擎的 hook 动词与 detect 一样读项目配置，声明过的类型照扫 —— 于是这类文件被 wrapper
// 拦在引擎之前，findings 一条也不报。
//
// 引擎 0.1.32 的语义（读上游 crates/hook 的 resolve_cache_cwd / read_config，并用引擎自带的审计日志
// IMPECCABLE_HOOK_LOG 逐条对过；2026-11-30 订正 —— 此前这里写的是「取离文件最近的配置、与 cwd 无关」，
// 那是在 cwd 恰好没有项目标记的夹具上量出来的，不成立）：
//   - **项目根**：信封的 cwd 下有 .git / package.json / .impeccable 之一 → 它就是项目根；
//     否则从文件所在目录向上取第一个带这三者之一的目录；都没有 → 用 cwd。
//   - **配置只读项目根那一份**：.impeccable/config.json 与 config.local.json（两份都读，local 单独存在
//     也生效）。子目录、祖先目录里的配置不参与。ZCode 的信封 cwd = 工作区根 ⇒ 只有工作区根的声明算数。
//   - 内置 ALLOWED_EXTS 的类型一律扫；其余类型只有项目根声明过才扫；项目根之外的文件直接跳过。
//   - 声明的 ext 按文件名**结尾**匹配：大小写不敏感，带不带点都行，复合扩展名（.blade.php）也行。
//   - 空 ext 与非字符串 ext 被忽略；配置文件坏了当它不存在。
//   - 相对路径按信封的 cwd 解析，没有 cwd 时按进程 cwd。
// wrapper 取的是超集（文件沿途所有祖先的声明都算）：引擎只扫项目根之下的文件，而项目根要么是 cwd
// （此时文件在它之下）、要么是文件的某个祖先，所以顶多启动一次、由引擎自己跳过，不会漏。
//
// 本文件只从 hook-core.mjs 导入修复前就有的两个公共入口（shouldLaunchEngine /
// runDesignHook），为的是能拿修复前的代码来跑：标「核心」的用例应当变红，
// 标「守卫」的用例保持绿（没声明就不启动，是预过滤的收益，旧代码本来就对）。
import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { shouldLaunchEngine, runDesignHook } from "../plugins/impeccable/hooks/lib/hook-core.mjs";

// 本盘根下的绝对路径，跨平台：Windows 上是 D:\proj\…，CI 上是 /proj/…
const ROOT = path.parse(process.cwd()).root;
const P = (...seg) => path.join(ROOT, ...seg);
const cfg = (ext) => JSON.stringify({ detector: { extensions: [{ ext, engine: "html" }] } });

const event = (filePath, cwd = P("elsewhere")) =>
  JSON.stringify({ hook_event_name: "PostToolUse", tool_name: "Edit", tool_input: { file_path: filePath }, cwd });

// 假的项目文件系统：{ 绝对路径: 文本 }；不在表里的回 null（= 文件不存在）。
function fakeProject(files = {}) {
  const readFile = (p) => (Object.prototype.hasOwnProperty.call(files, p) ? files[p] : null);
  return { readFile };
}

// 假的 spawn：记下每次调用与写进 stdin 的字节，关闭时回退出码 7。
function fakeSpawner() {
  const calls = [];
  const spawnFn = (cmd, args) => {
    const stdin = [];
    calls.push({ cmd, args, stdin });
    const child = new EventEmitter();
    child.stdin = new PassThrough();
    child.stdin.on("data", (c) => stdin.push(c));
    process.nextTick(() => child.emit("close", 7));
    return child;
  };
  return { spawnFn, calls };
}

const ATTEMPTS = [["sh", ["/l", "hook"], "/l"]];
const DECLARED_MD = fakeProject({ [P("proj", ".impeccable", "config.json")]: cfg(".md") });
const NO_CONFIG = fakeProject();

test("核心：项目声明了 .md，编辑 README.md 要唤醒引擎", () => {
  assert.equal(shouldLaunchEngine(Buffer.from(event(P("proj", "README.md"))), DECLARED_MD), true);
});

test("核心：只有 config.local.json 声明也算", () => {
  const proj = fakeProject({ [P("proj", ".impeccable", "config.local.json")]: cfg(".md") });
  assert.equal(shouldLaunchEngine(Buffer.from(event(P("proj", "README.md"))), proj), true);
});

test("核心：声明在上级目录，子目录里的文件同样唤醒", () => {
  assert.equal(shouldLaunchEngine(Buffer.from(event(P("proj", "src", "ui", "README.md"))), DECLARED_MD), true);
});

test("核心：runDesignHook 在声明后真的启动引擎，stdin 原样转交", async () => {
  const f = fakeSpawner();
  const input = event(P("proj", "README.md"));
  const code = await runDesignHook(Buffer.from(input), ATTEMPTS, { spawnFn: f.spawnFn, exists: () => true, readFile: DECLARED_MD.readFile });
  assert.equal(code, 7, "退出码来自引擎");
  assert.equal(f.calls.length, 1, "启动了一支");
  assert.equal(Buffer.concat(f.calls[0].stdin).toString("utf8"), input);
});

test("守卫：项目没有声明 → 不启动（预过滤的收益）", async () => {
  assert.equal(shouldLaunchEngine(Buffer.from(event(P("proj", "README.md"))), NO_CONFIG), false);
  const f = fakeSpawner();
  const code = await runDesignHook(Buffer.from(event(P("proj", "README.md"))), ATTEMPTS, { spawnFn: f.spawnFn, exists: () => true, readFile: NO_CONFIG.readFile });
  assert.equal(code, 0);
  assert.equal(f.calls.length, 0);
});

test("核心：相对路径按信封的 cwd 解析，声明要在 cwd 那一侧", () => {
  const asked = [];
  const readFile = (p) => {
    asked.push(p);
    return DECLARED_MD.readFile(p);
  };
  assert.equal(shouldLaunchEngine(Buffer.from(event("README.md", P("proj"))), { readFile }), true);
  assert.ok(asked.includes(P("proj", ".impeccable", "config.json")), "读的是 cwd 下的配置");
  // 同一个相对路径，cwd 换到没声明的地方 → 不启动
  assert.equal(shouldLaunchEngine(Buffer.from(event("README.md", P("elsewhere"))), { readFile }), false);
});

test("核心：绝对路径按文件自己的位置找配置，不看 cwd", () => {
  assert.equal(shouldLaunchEngine(Buffer.from(event(P("proj", "README.md"), P("elsewhere"))), DECLARED_MD), true);
  assert.equal(shouldLaunchEngine(Buffer.from(event(P("elsewhere", "README.md"), P("proj"))), DECLARED_MD), false);
});

test("核心：声明写法不影响结论 —— 大小写、不带点、复合扩展名", () => {
  const proj = fakeProject({
    [P("proj", ".impeccable", "config.json")]: JSON.stringify({
      detector: { extensions: [{ ext: "MD", engine: "html" }, { ext: ".blade.php", engine: "html" }] },
    }),
  });
  assert.equal(shouldLaunchEngine(Buffer.from(event(P("proj", "readme.md"))), proj), true, "声明大写、文件小写");
  assert.equal(shouldLaunchEngine(Buffer.from(event(P("proj", "README.MD"))), proj), true, "文件大写");
  assert.equal(shouldLaunchEngine(Buffer.from(event(P("proj", "view.blade.php"))), proj), true, "复合扩展名");
});

test("核心：路径里带 .. 或混用分隔符，按规范化后的位置找", () => {
  const withDots = `${P("proj", "src")}/../README.md`;
  assert.equal(shouldLaunchEngine(Buffer.from(event(withDots)), DECLARED_MD), true);
});

test("核心：信封没有 cwd 时，相对路径按进程 cwd 解析（真实文件系统，默认读取器）", (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "imp-hook-cwd-"));
  const prev = process.cwd();
  t.after(() => {
    process.chdir(prev);
    rmSync(dir, { recursive: true, force: true });
  });
  mkdirSync(path.join(dir, ".impeccable"));
  writeFileSync(path.join(dir, ".impeccable", "config.json"), cfg(".md"));
  process.chdir(dir);
  const env = JSON.stringify({ hook_event_name: "PostToolUse", tool_name: "Edit", tool_input: { file_path: "README.md" } });
  assert.equal(shouldLaunchEngine(Buffer.from(env)), true);
});

// ---- 与真实引擎对账：上面那套语义是量出来的，引擎在就把结论钉住 ----

const SKILL_SCRIPTS = fileURLToPath(new URL("../plugins/impeccable/skills/impeccable/scripts/", import.meta.url));
const ENGINE_VERSION = readFileSync(path.join(SKILL_SCRIPTS, "VERSION"), "utf8").trim();
const ENGINE = path.join(homedir(), ".impeccable", "bin", ENGINE_VERSION, process.platform === "win32" ? "impeccable.exe" : "impeccable");

const LOW_CONTRAST = [
  "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>probe</title></head>",
  "<body style=\"background:#ffffff;margin:0;padding:24px\">",
  "<p style=\"color:#fafafa;font-size:16px\">Probe paragraph with very low contrast text.</p>",
  "</body></html>",
  "",
].join("\n");

test(`跨侧：引擎 ${ENGINE_VERSION} 只认项目根的声明 —— 根目录声明过才扫，根目录没声明不扫，子目录的声明不算；wrapper 与之一致（本机有引擎才跑）`, { skip: !existsSync(ENGINE), timeout: 60000 }, (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "imp-hook-engine-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  // 每个夹具根都放一个 .git 标记，让它成为引擎眼里的项目根（真实信封的 cwd 就是工作区根）：
  // 结论不依赖这台机器的 Temp / home 里有没有 .impeccable 或 .git。
  const project = (name, declareAtRoot) => {
    const p = path.join(dir, name);
    mkdirSync(path.join(p, ".git"), { recursive: true });
    if (declareAtRoot) {
      mkdirSync(path.join(p, ".impeccable"), { recursive: true });
      writeFileSync(path.join(p, ".impeccable", "config.json"), cfg(".md"));
    }
    return p;
  };
  const declared = project("declared", true);
  const plain = project("plain", false);
  // 声明只在子目录、根目录没有 —— 真实会话里第一次没验出来，就是这个布局
  const nested = project("nested", false);
  mkdirSync(path.join(nested, "sub", ".impeccable"), { recursive: true });
  writeFileSync(path.join(nested, "sub", ".impeccable", "config.json"), cfg(".md"));
  for (const p of [declared, plain, path.join(nested, "sub")]) writeFileSync(path.join(p, "README.md"), LOW_CONTRAST);

  const engineAnswers = (projectRoot, file) => {
    const r = spawnSync(ENGINE, ["hook"], { cwd: projectRoot, input: event(file, projectRoot), encoding: "utf8", timeout: 45000 });
    assert.equal(r.error, undefined, String(r.error));
    return (r.stdout || "").trim();
  };

  const said = engineAnswers(declared, path.join(declared, "README.md"));
  assert.ok(said.length > 0, "根目录声明过：引擎自己会扫");
  assert.ok(said.includes("README.md"), said);
  assert.equal(engineAnswers(plain, path.join(plain, "README.md")), "", "根目录没声明：引擎跳过");
  assert.equal(engineAnswers(nested, path.join(nested, "sub", "README.md")), "", "只有子目录声明：引擎的项目根是 cwd，不认它");

  // 默认读取器读的是真实磁盘 —— wrapper 与引擎在每个布局上的结论
  assert.equal(shouldLaunchEngine(Buffer.from(event(path.join(declared, "README.md"), declared))), true);
  assert.equal(shouldLaunchEngine(Buffer.from(event(path.join(plain, "README.md"), plain))), false);
  // 超集的一侧：wrapper 仍放行子目录里的声明，引擎被启动后自己跳过（多一次启动，不是漏）
  assert.equal(shouldLaunchEngine(Buffer.from(event(path.join(nested, "sub", "README.md"), nested))), true);
});
