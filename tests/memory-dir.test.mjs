// memory-loop memoryDir 直调测试 —— 2026-11-28 统一约定回归：
// 默认载体 .agents/memory（入 git 随仓库同步），guardrails.json memory.dir 可覆盖。
// 覆盖读取必须 fail-open：文件缺/坏/字段非法一律回退默认，绝不抛错。
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resolveProject } from "../plugins/memory-loop/hooks/lib/project.mjs";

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
