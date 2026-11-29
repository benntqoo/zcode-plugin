// memory-loop memoryDir 直调测试 —— 2026-11-28 统一约定回归：
// 默认载体 .agents/memory（入 git 随仓库同步），guardrails.json memory.dir 可覆盖。
// 覆盖读取必须 fail-open：文件缺/坏/字段非法一律回退默认，绝不抛错。
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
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

// ---- CLI 入口（/memory-loop 命令的路径真源）----
// 回归背景：钩子已迁 .agents/memory 而 /memory-loop 命令仍读写 .zcode/memory，
// 蒸馏静默失效。命令改为调本 CLI 后，这里钉死「命令与钩子解析到同一个目录」。

test("CLI status：命令与钩子解析出同一个 memoryDir（命令不再自己拼路径）", () => {
  const root = tmpRepo();
  try {
    const st = main(["status", root]);
    assert.equal(st.error, undefined);
    assert.equal(st.memoryDir, resolveProject(root).memoryDir);
    assert.equal(st.candidates, 0);
    assert.equal(st.pending, 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("CLI status：候选数与待蒸馏数；坏行/空行不计", () => {
  const root = tmpRepo({
    ".agents/memory/candidates.jsonl": ['{"summary":"a"}', "", "   ", '{"summary":"b"}'].join("\n"),
    ".agents/memory/state.json": JSON.stringify({ distilled: 1 }),
  });
  try {
    const st = main(["status", root]);
    assert.equal(st.candidates, 2);
    assert.equal(st.distilled, 1);
    assert.equal(st.pending, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("CLI commit：游标推进到候选总行数，pending 归零；重复 commit 幂等", () => {
  const root = tmpRepo({ ".agents/memory/candidates.jsonl": '{"summary":"a"}\n{"summary":"b"}\n' });
  try {
    assert.equal(main(["commit", root]).pending, 0);
    const st = main(["status", root]);
    assert.equal(st.distilled, 2);
    assert.equal(main(["commit", root]).pending, 0); // 幂等
    assert.equal(JSON.parse(readFileSync(join(st.memoryDir, "state.json"), "utf-8")).distilled, 2);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("CLI commit：目录不存在时自动创建；memory.dir 覆盖对命令同样生效", () => {
  const root = tmpRepo({ ".agents/guardrails.json": JSON.stringify({ memory: { dir: "docs/mem" } }) });
  try {
    const st = main(["commit", root]);
    assert.equal(st.error, undefined);
    assert.equal(st.memoryDir, join(root, "docs", "mem"));
    assert.ok(existsSync(join(root, "docs", "mem", "state.json")));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("CLI 失败必须显式：未知子命令 / home 目录 → 返回 error（调用方不得回退到自己猜的路径）", () => {
  const root = tmpRepo();
  try {
    assert.match(main(["bogus", root]).error, /未知子命令/);
    assert.match(main(["status", homedir()]).error, /home/);
    assert.match(main([], root).error, /未知子命令/);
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
