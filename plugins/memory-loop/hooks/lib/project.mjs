// 从 cwd 解析「这次会话作用在哪个项目」。
//
// 必须从 payload 的 cwd 现算 —— 插件是全局生效的，写死路径必错。

import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { homedir } from "node:os";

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
