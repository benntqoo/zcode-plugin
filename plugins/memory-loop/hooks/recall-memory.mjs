// SessionStart 钩子 —— 把项目级蒸馏记忆注入上下文，并提示怎样新增事实。
//
// 注入四样东西：
//  1. <memoryDir>/MEMORY.md —— 蒸馏后的长期记忆（超 MAX_CHARS 时按相关性排序裁剪，解析失败回退按行截断）
//  2. topics/ 专题索引提示 —— 仅当存在专题全文文件时
//  3. 收件箱待蒸馏提示 —— 达门槛（默认 ≥5 条或最旧 ≥14 天）时升级为结构化预警（摘要 ≤800 字符）
//  4. 一句「怎样新增事实」的提示 —— 每次都发
//
// 整段包在 try/catch 里：任何意外抛错都退化为放行（emitFailOpen，遥测留一笔）。

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { readStdinAsync, field, emitContext, emitPass, emitFailOpen } from "./lib/io.mjs";
import { resolveProject } from "./lib/project.mjs";
import { listInbox } from "./lib/store.mjs";
import {
  DEFAULT_DISTILL_MAX_AGE_DAYS,
  DEFAULT_DISTILL_THRESHOLD,
  DEFAULT_MAX_CHARS,
  formatInboxHint,
  listLayerFiles,
  rankAndSelectMemory,
} from "./lib/memory-ops.mjs";

const MAX_CHARS = Number(process.env.MEMORY_LOOP_MAX_CHARS) || DEFAULT_MAX_CHARS;
const DISTILL_THRESHOLD = Number(process.env.MEMORY_LOOP_DISTILL_THRESHOLD) || DEFAULT_DISTILL_THRESHOLD;
const DISTILL_MAX_AGE_DAYS = Number(process.env.MEMORY_LOOP_DISTILL_MAX_AGE_DAYS) || DEFAULT_DISTILL_MAX_AGE_DAYS;

const ADD_HINT =
  "[memory-loop] 本轮若得到值得长期保留的事实（可复用的口径 / 非显然的坑及根因 / 外部系统与环境事实 / 用户偏好），" +
  "收尾时用 /memory-add 写入候选（可带 --supersedes 标记取代旧说法）；进度、数字、一次性过程不记。";

/** 取当前工作树改动路径，供注入相关性排序用；超时或非 git 仓一律 fail-open 返回 []。 */
function detectChangedPaths(root) {
  try {
    const r = spawnSync("git", ["status", "--porcelain"], { cwd: root, encoding: "utf-8", timeout: 150 });
    if (r.status !== 0 || !r.stdout) return [];
    return r.stdout
      .split(/\r?\n/)
      .filter((l) => l.length >= 4)
      .map((l) => l.slice(3).trim().replace(/^"|"$/g, ""))
      .filter(Boolean);
  } catch {
    return [];
  }
}

try {
  const payload = await readStdinAsync();

  if (field(payload, "hook_event_name", "hookEventName") !== "SessionStart") emitPass();

  const cwd = field(payload, "cwd") || process.cwd();
  const ctx = resolveProject(cwd);
  if (ctx.isHome) emitPass();

  const memFile = join(ctx.memoryDir, "MEMORY.md");
  const parts = [];

  if (existsSync(memFile)) {
    let mem = "";
    try {
      mem = readFileSync(memFile, "utf-8").trim();
    } catch {
      mem = "";
    }
    if (mem) {
      const changedPaths = mem.length > MAX_CHARS ? detectChangedPaths(ctx.root) : [];
      const selected = rankAndSelectMemory(mem, { maxChars: MAX_CHARS, changedPaths, memFile });
      parts.push(`[memory-loop] 本项目长期记忆（${memFile}）:\n${selected.text}`);
    }
  }

  const topics = listLayerFiles(ctx, "topics");
  if (topics.length > 0) {
    parts.push(
      `[memory-loop] 另有 ${topics.length} 份专题全文（${topics.map((t) => t.rel).join("、")}），不占启动预算；按需用 \`project.mjs search <关键词>\` 检索。`,
    );
  }

  const inboxHint = formatInboxHint(listInbox(ctx), {
    memoryDir: ctx.memoryDir,
    threshold: DISTILL_THRESHOLD,
    maxAgeDays: DISTILL_MAX_AGE_DAYS,
  });
  if (inboxHint) parts.push(inboxHint);

  parts.push(ADD_HINT);
  emitContext("SessionStart", parts.join("\n\n"));
} catch (err) {
  emitFailOpen(err);
}
