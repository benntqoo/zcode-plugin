// memory-loop memoryDir 直调测试 —— 2026-11-28 统一约定回归：
// 默认载体 .agents/memory（入 git 随仓库同步），guardrails.json memory.dir 可覆盖。
// 覆盖读取必须 fail-open：文件缺/坏/字段非法一律回退默认，绝不抛错。
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { resolveProject, main } from "../plugins/memory-loop/hooks/lib/project.mjs";

/** 临时仓：自带 .git 标记（findProjectRoot 就近命中，不被 home 祖先带跑）。 */
function tmpRepo(files = {}) {
  const root = mkdtempSync(join(tmpdir(), "memloop-md-"));
  mkdirSync(join(root, ".git"), { recursive: true });
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(root, rel);
    mkdirSync(join(abs, ".."), { recursive: true });
    writeFileSync(abs, content);
  }
  return root;
}

// ---- CLI 入口（/memory-add 与 /memory-loop 的路径真源）----
// 回归背景：钩子已迁 .agents/memory 而 /memory-loop 命令仍读写 .zcode/memory，蒸馏静默失效。
// 命令改为调本 CLI 后，这里钉死「命令与钩子解析到同一个目录」，以及四个子命令的全链。

test("CLI status：命令与钩子解析出同一个 memoryDir；空仓的形状", () => {
  const root = tmpRepo();
  try {
    const st = main(["status", "--cwd", root]);
    assert.equal(st.error, undefined);
    assert.equal(st.memoryDir, resolveProject(root).memoryDir);
    assert.equal(st.pending, 0);
    assert.deepEqual(st.memory, { exists: false, lines: 0, bytes: 0 });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("CLI add → pending → clear-inbox 全链；同文重复写不增条", () => {
  const root = tmpRepo();
  try {
    const first = main(["add", "--cwd", root, "--type", "pitfall", "--fact", "坑 A", "--evidence", "abc1234"]);
    assert.equal(first.error, undefined);
    assert.equal(first.duplicate, false);
    assert.equal(first.pending, 1);
    assert.equal(main(["add", "--cwd", root, "--type", "pitfall", "--fact", "坑 A"]).duplicate, true);

    const listed = main(["pending", "--cwd", root]).records;
    assert.equal(listed.length, 1);
    assert.equal(listed[0].fact, "坑 A");
    assert.equal(listed[0].evidence, "abc1234");

    main(["add", "--cwd", root, "--type", "fact", "--fact", "事实 B", "--file", "src\\a.py", "--file", "src/b.py"]);
    const recs = main(["pending", "--cwd", root]).records;
    assert.equal(recs.length, 2);
    // 两次 add 落在同一毫秒时 ts 相同，listInbox 稳定排序保留文件名序（07e7…「事实 B」在 8584…「坑 A」前），
    // 按 fact 查找而非硬编码下标 recs[1]，并同时确认两条记录完整。
    const recA = recs.find((r) => r.fact === "坑 A");
    const recB = recs.find((r) => r.fact === "事实 B");
    assert.ok(recA && recB);
    assert.equal(recA.evidence, "abc1234");
    assert.deepEqual(recB.files, ["src/a.py", "src/b.py"]); // 反斜杠归一

    assert.deepEqual(main(["clear-inbox", "--cwd", root]), { cleared: 2, pending: 0 });
    assert.equal(existsSync(join(resolveProject(root).memoryDir, "inbox")), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("CLI add 的校验错误以 error 返回：类型非法 / 正文为空 / 正文过长；失败不落盘", () => {
  const root = tmpRepo();
  try {
    assert.match(main(["add", "--cwd", root, "--type", "note", "--fact", "x"]).error, /未知类型/);
    assert.match(main(["add", "--cwd", root, "--type", "pitfall"]).error, /事实正文为空/); // 没给 --fact
    assert.match(main(["add", "--cwd", root, "--type", "pitfall", "--fact", "x".repeat(601)]).error, /超过上限/);
    assert.equal(main(["status", "--cwd", root]).pending, 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("CLI status 报告 MEMORY.md 的规模（行数 / 字节）", () => {
  const body = "<!-- memory-loop -->\n- 一条\n";
  const root = tmpRepo({ ".agents/memory/MEMORY.md": body });
  try {
    const m = main(["status", "--cwd", root]).memory;
    assert.equal(m.exists, true);
    assert.equal(m.lines, 3);
    assert.equal(m.bytes, Buffer.byteLength(body, "utf-8"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("两条命令找插件模块的写法一致：走安装注册表，不留占位符、不写死版本或缓存目录", () => {
  // 命令要跑 hooks/lib/project.mjs，就得先知道自己装在哪。留占位符等于让模型去猜缓存目录
  // （可能挑到旧版本）；两份命令各写一遍，必须逐字符相同。
  const dir = fileURLToPath(new URL("../plugins/memory-loop/commands/", import.meta.url));
  const docs = ["memory-add.md", "memory-loop.md"].map((n) => readFileSync(join(dir, n), "utf8"));
  const LOCATOR = /ML=\$\(node -e "([^"]+)"\)\/hooks\/lib\/project\.mjs/;
  for (const doc of docs) {
    const m = doc.match(LOCATOR);
    assert.ok(m, "命令缺少注册表定位式");
    assert.match(m[1], /installed_plugins\.json/);
    assert.match(m[1], /x\.name==='memory-loop'/);
    assert.match(m[1], /installPath/);
    assert.doesNotMatch(doc, /本插件根|plugins[\\/]cache|\.zcode[\\/]memory/);
  }
  assert.equal(docs[0].match(LOCATOR)[1], docs[1].match(LOCATOR)[1]);
});

test("CLI 失败必须显式：未知子命令 / 旧子命令已退役 / home 目录 → error（不得回退到自己猜的路径）", () => {
  const root = tmpRepo();
  try {
    assert.match(main(["bogus", "--cwd", root]).error, /未知子命令/);
    assert.match(main(["commit", "--cwd", root]).error, /未知子命令/); // 游标机制已退役，不得静默成功
    assert.match(main([], root).error, /未知子命令/);
    assert.match(main(["status", "--cwd", homedir()]).error, /home/);
    assert.match(main(["add", "--cwd", homedir(), "--type", "fact", "--fact", "x"]).error, /home/); // home 下拒绝写入
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("默认：无配置 → .agents/memory（2026-11-28 统一约定，替代旧 .zcode/memory）", () => {
  const root = tmpRepo();
  try {
    assert.equal(resolveProject(join(root, "src")).memoryDir, join(root, ".agents", "memory"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("覆盖：.agents/guardrails.json memory.dir 生效（仓库内相对路径）", () => {
  const root = tmpRepo({ ".agents/guardrails.json": JSON.stringify({ memory: { dir: "docs/memory" } }) });
  try {
    assert.equal(resolveProject(root).memoryDir, join(root, "docs", "memory"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("覆盖：.agents 缺失时回退 .zcode/guardrails.json（双路径同表）", () => {
  const root = tmpRepo({ ".zcode/guardrails.json": JSON.stringify({ memory: { dir: "mem" } }) });
  try {
    assert.equal(resolveProject(root).memoryDir, join(root, "mem"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("fail-open：JSON 坏 / 字段非法（绝对、盘符、..）/ 无 memory 键 → 全部回退默认", () => {
  const cases = [
    "{broken",
    JSON.stringify({ memory: { dir: "/abs/path" } }),
    JSON.stringify({ memory: { dir: "C:\\win\\path" } }),
    JSON.stringify({ memory: { dir: "../escape" } }),
    JSON.stringify({ memory: { dir: 42 } }),
    JSON.stringify({ other: 1 }),
  ];
  for (const content of cases) {
    const root = tmpRepo({ ".agents/guardrails.json": content });
    try {
      assert.equal(resolveProject(root).memoryDir, join(root, ".agents", "memory"), content);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
});
