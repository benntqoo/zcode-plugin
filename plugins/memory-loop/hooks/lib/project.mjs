// 从 cwd 解析「这次会话作用在哪个项目」。
//
// 必须从 payload 的 cwd 现算 —— 插件是全局生效的，写死路径必错。

import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { addFact, clearInbox, listInbox } from "./store.mjs";
import {
  DEFAULT_DISTILL_MAX_AGE_DAYS,
  DEFAULT_DISTILL_THRESHOLD,
  DEFAULT_MAX_CHARS,
  DEFAULT_STALE_DAYS,
  archiveEntry,
  auditMemory,
  listLayerFiles,
  oldestPendingDays,
  searchMemory,
  writeMemoryAtomic,
} from "./memory-ops.mjs";
import { generateViewerHtml } from "./viewer.mjs";

const MAX_UP = 40;

/** 路径归一化，仅用于比较：统一分隔符、去尾斜杠、Windows 下忽略大小写。 */
export function normPath(p) {
  if (!p) return "";
  let s = String(p).replace(/\\/g, "/").replace(/\/+$/, "");
  if (process.platform === "win32") s = s.toLowerCase();
  return s;
}

/** 项目根标记：`.git` / `.zcode` / `.agents` 同等权重，就近者赢 —— 与 project-guardrails 同表。 */
const ROOT_MARKERS = [".git", ".zcode", ".agents"];

/**
 * 从 start 向上找项目根：**就近的标记赢**，三个标记同等权重。
 *
 * 为什么不是「.git 绝对优先」：ZCode 自己的发现顺序是越深的 `.zcode/skills`
 * 优先级越高。落点必须与之一致，否则文件写了不生效。
 *
 * ⚠️ 三个插件（skill-forge / memory-loop / project-guardrails）的标记表必须一致，
 * 否则同一工作区会算出不同的「项目根」—— candidates/skills 与 guardrails 规则
 * 落进不同目录。改这里之前先看另外两份。
 */
export function findProjectRoot(start) {
  let dir = resolve(start);
  for (let i = 0; i < MAX_UP; i++) {
    if (ROOT_MARKERS.some((m) => existsSync(join(dir, m)))) return dir;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return resolve(start);
}

/**
 * 会话的项目上下文。
 *
 * isHome=true 表示算出来的根与 home 重合 —— 调用方**必须放弃**，
 * 否则会以「项目专属」之名写到用户级目录里去。
 *
 * memoryDir：默认 `<root>/.agents/memory`（2026-11-28 统一约定 —— .agents 可入库、
 * 跨 agent 共享，记忆随 git 同步，替代旧的 gitignore 内 `.zcode/memory`）。
 * 仓库可用 guardrails.json（.agents 优先，.zcode 回退）的 `memory.dir` 覆盖。
 */
export function resolveProject(cwd) {
  const start = cwd && String(cwd).trim() ? String(cwd) : process.cwd();
  const root = findProjectRoot(start);
  return {
    root,
    isHome: normPath(root) === normPath(homedir()),
    memoryDir: join(root, readMemoryDirOverride(root) ?? join(".agents", "memory")),
  };
}

/** memory.dir 覆盖声明的候选落点，与 project-guardrails 同表：.agents 优先，.zcode 回退。 */
const OVERRIDE_RELS = [".agents/guardrails.json", ".zcode/guardrails.json"];

/** 只接受仓库内相对路径；绝对、盘符、`..` 一律拒绝（与 project-guardrails safeRelPath 同语义）。 */
function safeRelPath(file) {
  if (typeof file !== "string" || !file.trim()) return null;
  const f = file.trim().replace(/\\/g, "/");
  if (f.startsWith("/") || /^[a-zA-Z]:/.test(f)) return null;
  if (f.split("/").includes("..")) return null;
  return f;
}

/**
 * 读仓库对 memory 载体的覆盖声明（guardrails.json 的 `memory.dir`）。
 * 无文件 / JSON 坏 / 字段非法 → null 回退默认 —— fail-open，与 guard.mjs 同哲学：
 * 这是用户自己写的项目配置，读不到就当没配，绝不因配置写错而停摆。
 */
function readMemoryDirOverride(root) {
  for (const rel of OVERRIDE_RELS) {
    const path = join(root, rel);
    if (!existsSync(path)) continue;
    let parsed;
    try {
      parsed = JSON.parse(readFileSync(path, "utf-8"));
    } catch {
      continue;
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) continue;
    const dir = safeRelPath(parsed.memory?.dir);
    if (dir) return dir;
  }
  return null;
}

// ---------------------------------------------------------------------------
// 命令行入口 —— /memory-add 与 /memory-loop 两个命令经此读写，不自己拼路径。
//
// 为什么命令不自己拼路径：命令是 markdown，路径写进去就是**第二份真源**，与本文件的
// 解析逻辑必然漂移。2026-11-28 实际发生过：钩子已迁 `.agents/memory`，命令仍读写
// `.zcode/memory` ⇒ 钩子写进去的候选命令一条也读不到，蒸馏静默失效。
// 所以路径与 `memory.dir` 覆盖一律只在本文件定义。
//
//   node <plugin>/hooks/lib/project.mjs status                 → {root, memoryDir, pending, memory}
//   node <plugin>/hooks/lib/project.mjs add --type <类型> --fact <正文> [--evidence <来源>] [--file <路径>]…
//                                                               （不给 --fact 则从标准输入读正文）
//   node <plugin>/hooks/lib/project.mjs pending               → 每行一条待蒸馏候选（JSON）
//   node <plugin>/hooks/lib/project.mjs clear-inbox           → 蒸馏完成后清空收件箱
//   任意子命令可加 --cwd <路径> 指定项目目录（缺省当前目录）
//
// 任何异常都输出 {error} 并 exit 1，绝不静默成功。
// ---------------------------------------------------------------------------

const SUBCOMMANDS = ["status", "add", "pending", "clear-inbox", "audit", "search", "archive", "view", "write-memory"];

const VALUE_FLAGS = new Set([
  "--type", "--fact", "--evidence", "--cwd", "--supersedes", "--confidence",
  "--topic", "--path", "--from", "--match", "--match-file", "--reason", "--replaced-by",
  "--out", "--max-chars", "--threshold", "--max-age", "--stale-days", "--content",
]);

function parseArgs(argv) {
  const out = { positional: [], files: [] };
  let afterDashDash = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!afterDashDash && a === "--") {
      afterDashDash = true;
      continue;
    }
    if (!afterDashDash && VALUE_FLAGS.has(a)) out[a.slice(2)] = argv[++i];
    else if (!afterDashDash && a === "--file") out.files.push(argv[++i]);
    else if (!afterDashDash && typeof a === "string" && a.startsWith("--")) out[a.slice(2)] = true;
    else out.positional.push(a);
  }
  return out;
}

function numOpt(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function statusOf(ctx, opts = {}) {
  const maxChars = numOpt(opts.maxChars ?? process.env.MEMORY_LOOP_MAX_CHARS, DEFAULT_MAX_CHARS);
  const threshold = numOpt(opts.threshold ?? process.env.MEMORY_LOOP_DISTILL_THRESHOLD, DEFAULT_DISTILL_THRESHOLD);
  const maxAgeDays = numOpt(opts.maxAgeDays ?? process.env.MEMORY_LOOP_DISTILL_MAX_AGE_DAYS, DEFAULT_DISTILL_MAX_AGE_DAYS);
  const memFile = join(ctx.memoryDir, "MEMORY.md");
  let memory = { exists: false, lines: 0, bytes: 0 };
  let memoryChars = 0;
  try {
    if (existsSync(memFile)) {
      const text = readFileSync(memFile, "utf-8");
      memoryChars = text.trim().length;
      memory = { exists: true, lines: text.split(/\r?\n/).length, bytes: Buffer.byteLength(text, "utf-8") };
    }
  } catch {
    // 读不了按不存在处理
  }
  const inbox = listInbox(ctx);
  const ageDays = oldestPendingDays(inbox);
  const usageRatio = maxChars > 0 ? Number((memoryChars / maxChars).toFixed(3)) : 0;
  return {
    root: ctx.root,
    memoryDir: ctx.memoryDir,
    pending: inbox.length,
    memory,
    memoryChars,
    maxChars,
    truncated: memoryChars > maxChars,
    usageRatio,
    oldestPendingDays: ageDays,
    pendingOverThreshold: inbox.length >= threshold || ageDays >= maxAgeDays,
    topicsCount: listLayerFiles(ctx, "topics").length,
    archiveCount: listLayerFiles(ctx, "archive").length,
  };
}

export function main(argv = process.argv.slice(2), { stdinText } = {}) {
  const a = parseArgs(argv);
  const [sub, ...rest] = a.positional;
  try {
    const ctx = resolveProject(a.cwd);
    if (ctx.isHome) throw new Error("cwd 解析到 home —— home 不是项目，拒绝操作（防把项目记忆写进全局目录）");
    const maxChars = numOpt(a["max-chars"] ?? process.env.MEMORY_LOOP_MAX_CHARS, DEFAULT_MAX_CHARS);
    const threshold = numOpt(a.threshold ?? process.env.MEMORY_LOOP_DISTILL_THRESHOLD, DEFAULT_DISTILL_THRESHOLD);
    const maxAgeDays = numOpt(a["max-age"] ?? process.env.MEMORY_LOOP_DISTILL_MAX_AGE_DAYS, DEFAULT_DISTILL_MAX_AGE_DAYS);
    const staleDays = numOpt(a["stale-days"], DEFAULT_STALE_DAYS);

    if (sub === "status") return statusOf(ctx, { maxChars, threshold, maxAgeDays });
    if (sub === "add") {
      if (a["stdin-json"]) {
        const parsed = parseStdinJsonPayload(stdinText);
        if (parsed.error) return parsed;
        return addFact(ctx, {
          type: parsed.data.type ?? a.type,
          fact: parsed.data.fact ?? a.fact,
          evidence: parsed.data.evidence ?? a.evidence,
          files: parsed.data.files ?? a.files,
          confidence: parsed.data.confidence ?? a.confidence,
          supersedes: parsed.data.supersedes ?? a.supersedes,
        });
      }
      return addFact(ctx, {
        type: a.type,
        fact: a.fact,
        evidence: a.evidence,
        files: a.files,
        confidence: a.confidence,
        supersedes: a.supersedes,
      });
    }
    if (sub === "pending") return { records: listInbox(ctx) };
    if (sub === "clear-inbox") return clearInbox(ctx);
    if (sub === "audit") return auditMemory(ctx, { maxChars, threshold, maxAgeDays, staleDays });
    if (sub === "search") {
      return searchMemory(ctx, {
        query: rest.join(" "),
        topic: a.topic || "",
        pathFilter: a.path || "",
        includeArchive: !!a["include-archive"],
      });
    }
    if (sub === "archive") {
      let match = a.match;
      let from = a.from || "MEMORY.md";
      let reason = a.reason;
      let replacedBy = a["replaced-by"] || "";
      if (a["stdin-json"]) {
        const parsed = parseStdinJsonPayload(stdinText);
        if (parsed.error) return parsed;
        if (parsed.data.match !== undefined) match = parsed.data.match;
        if (parsed.data.from !== undefined) from = parsed.data.from;
        if (parsed.data.reason !== undefined) reason = parsed.data.reason;
        if (parsed.data.replacedBy !== undefined) replacedBy = parsed.data.replacedBy;
      } else if (a["match-file"]) {
        if (!existsSync(a["match-file"])) return { error: `找不到 --match-file：${a["match-file"]}` };
        match = readFileSync(a["match-file"], "utf-8").trim();
      }
      return archiveEntry(ctx, { match, from, reason, replacedBy });
    }
    if (sub === "view") {
      return generateViewerHtml(ctx, {
        outPath: a.out || undefined,
        maxChars,
        threshold,
        maxAgeDays,
        staleDays,
      });
    }
    if (sub === "write-memory") return writeMemoryAtomic(ctx, a.content);
    throw new Error(`未知子命令: ${sub ?? "(空)"} —— 只认 ${SUBCOMMANDS.join(" / ")}`);
  } catch (e) {
    return { error: String(e?.message ?? e) };
  }
}

function parseStdinJsonPayload(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return { error: "--stdin-json 收到空标准输入" };
  try {
    const data = JSON.parse(s);
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return { error: "--stdin-json 载荷必须是 JSON 对象" };
    }
    return { data };
  } catch (e) {
    return { error: `--stdin-json 解析失败：${String(e?.message ?? e)}` };
  }
}

/** 读标准输入的全部文本。读不到返回空串，不抛错。 */
async function readStdinText() {
  let raw = "";
  try {
    for await (const chunk of process.stdin) raw += typeof chunk === "string" ? chunk : chunk.toString("utf-8");
  } catch {
    raw = "";
  }
  return raw;
}

function isDirectEntry(argv1, metaUrl) {
  if (!argv1) return false;
  const real = (p) => {
    try { return realpathSync(p); } catch { return resolve(p); }
  };
  return real(argv1) === real(fileURLToPath(metaUrl));
}

// 仅当「本文件被直接执行」时才跑 CLI；被 import 时不产生副作用（两侧取 realpath 以兼容 junction / symlink）。
if (isDirectEntry(process.argv[1], import.meta.url)) {
  const argv = process.argv.slice(2);
  let stdinText;
  if (argv.includes("--stdin-json")) {
    stdinText = await readStdinText();
  } else {
    if (argv[0] === "add" && !argv.includes("--fact")) argv.push("--fact", await readStdinText());
    if (argv[0] === "write-memory" && !argv.includes("--content")) argv.push("--content", await readStdinText());
  }
  const out = main(argv, { stdinText });
  if (out.records) {
    for (const r of out.records) console.log(JSON.stringify(r));
  } else if (argv[0] === "search" && !argv.includes("--json") && Array.isArray(out.hits)) {
    for (const h of out.hits) console.log(`${h.file}:${h.line}: ${h.text}`);
  } else {
    console.log(JSON.stringify(out));
  }
  process.exit(out.error ? 1 : 0);
}
