#!/usr/bin/env node
// scripts/accept-plugin-update.mjs — 插件在 GUI 里更新后的验收入口。
//
// 背景：版本号对上了只说明版本字符串换过了。2026-11-30 两次实证（HANDOFF 第 38、39 段）：pg 1.1.12 装进去的
// 是旧快照（版本号先 bump、市场镜像拍到半成品）；README 的示例规则在安装态上是一条死规则。两件事都要看
// 「行为」才看得出来，而行为只在安装态上跑得出来。
//
// 体检（scripts/healthcheck.mjs）回答「文件对不对」（A 版本三方对账、B 安装缓存逐字节），这里接着回答：
//   A. 激活清单        市场里的插件装没装、装的是哪个版本、installPath 在不在
//   B. 日志对账        更新之后新开/恢复的会话加载的是不是它、钩子有没有失败、
//                      已完成的每次工具调用是否都留下了各钩子的放行行（deny 不留行，见 reconcile）
//   C. 安装态行为回归  仓库里「按路径取入口再 spawn」的测试，带着 ACCEPT_INSTALLED=1 原样再跑一遍 ——
//                      夹具只有一个真源；体检 B 面红（安装缓存是旧快照）时，这里红的就是行为
//   D. impeccable      两条启动分支（sh 主路径 / cmd.exe 回退）用真引擎各跑一次，外加预过滤
//   W. --workspace     用安装态的开场钩子只读直调那个工作区，打印注入的上下文 —— 只报不判
//
// 真实会话里的三条探针（deny / PostToolUse / 项目声明的扩展名）要人在会话里放夹具，不在这里；
// 做法与判据见 .zcode/skills/plugin-update-acceptance/SKILL.md。
//
// 用法：node scripts/accept-plugin-update.mjs [--since <ISO>] [--session <id>] [--log <路径>] [--workspace <目录>] [--manifest <路径>]
//   --since      日志从哪一刻算「更新之后」，缺省取激活清单里最新的 updatedAt
//   --session    对账哪个会话，缺省取更新之后记录最多的那个（通常是回到原会话说一句的那个）
//   --log        日志文件，缺省取 ~/.zcode/cli/log/ 里日期最新的一份
//   --workspace  顺带用安装态的 SessionStart 钩子直调这个工作区
//   --manifest   换一份激活清单看 —— 给脚本自己做反向检验用（指向一份把插件指到坏拷贝上的假清单，C 面该红）
// 只在本机跑（依赖安装态与 ZCode 日志），不进 CI。退出码：任一面硬失败 → 1；否则 0。
// 日志落盘约有一分钟延迟 —— 刚更新的话先别急着下结论。

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
// 测试用这个调用形式取入口路径（tests/support/plugin-file.mjs）；C 面只重跑这些测试 ——
// 纯函数级的测试直接 import 仓库源，带着变量也不会变，不必重跑。
const ENTRY_CALL = "pluginFile(import.meta.url";
const GUARD = "project-guardrails";
const GRADIENT_CSS =
  ".hero-title {\n  background: linear-gradient(90deg, #ff0080, #7928ca);\n" +
  "  -webkit-background-clip: text;\n  background-clip: text;\n  color: transparent;\n}\n";

let hardFails = 0;
const head = (s) => console.log(`\n[${s}]`);
const fail = (msg) => {
  hardFails += 1;
  console.log(`  ❌ ${msg}`);
};
const show = (p) => relative(ROOT, p).split(sep).join("/");
const ms = (iso) => Date.parse(iso);
const market = () => JSON.parse(readFileSync(join(ROOT, "marketplace.json"), "utf-8"));

/** 激活清单里属于本市场的插件。清单读不到就抛错，由 A 面报出来。 */
function activated(manifest = join(homedir(), ".zcode", "cli", "plugins", "installed_plugins.json")) {
  return JSON.parse(readFileSync(manifest, "utf-8")).plugins
    .filter((p) => p.marketplace === market().name)
    .map((p) => ({ name: p.name, version: p.version, installPath: p.installPath ?? p.install_path, updatedAt: p.updatedAt }));
}
const installDir = (rows, name) => {
  const row = rows.find((r) => r.name === name);
  return row && existsSync(row.installPath) ? row.installPath : null;
};

// ---- A. 激活清单 ----

function checkManifest(rows) {
  head("A] 激活清单（installed_plugins.json）");
  for (const p of market().plugins) {
    const row = rows.find((r) => r.name === p.name);
    if (!row) {
      fail(`${p.name}  未安装（市场里是 ${p.version}）`);
      continue;
    }
    if (!existsSync(row.installPath)) {
      fail(`${p.name}  ${row.version} 的 installPath 不存在：${row.installPath}`);
      continue;
    }
    const drift = row.version === p.version ? "" : `   ⚠️ 市场里是 ${p.version}（版本对账见体检 A 面）`;
    console.log(`  ✅ ${row.name.padEnd(18)} ${row.version.padEnd(8)} 更新于 ${row.updatedAt}${drift}`);
    console.log(`       ${row.installPath}`);
  }
}

// ---- B. 日志对账（纯函数导出，tests/acceptance.test.mjs 守着）----

/** 更新之后记录最多的会话 —— 通常是用户回到原会话说了一句「可以测了」的那个。没有记录 → null。 */
export function pickSession(records) {
  const counts = new Map();
  for (const r of records) if (r.sessionId) counts.set(r.sessionId, (counts.get(r.sessionId) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** 更新之后的插件解析事件：每次会话启动（含恢复）一条。 */
export function pluginResolutions(records) {
  return records
    .filter((r) => r.event === "bootstrap.app.startup.plugins.completed")
    .map((r) => ({
      ts: r.timestamp,
      sessionId: r.sessionId,
      status: r.status,
      diagnosticCount: r.context?.diagnosticCount,
      hookCount: r.context?.hookCount,
    }));
}

/**
 * 钩子放行行与工具调用对账。ZCode 日志只记放行（hook.run.allowed）与失败；deny 不留行，被拒的调用也就没有
 * tool.call.started。所以判据是：**每次已完成的调用**（有 tool.call.completed）都留下了钩子的放行行。
 *
 * 钩子分两种。`mandatoryPrefixes` 指定的（本市场里不带 matcher 的 PreToolUse 钩子）每次调用都该有行 ——
 * 一行都没有时单列一条，不让「没出现过」等于「没问题」。其余的不知道 matcher，只能按它在哪些工具上放行过、
 * 逐个工具比。一律按调用 id 比，不按数量：刚开始还没完成的调用已经留下了放行行，数数量会被它抵消。
 * 多出来的行属于没执行的调用（被拒，或落盘时还没开始），只计数。
 */
export function reconcile(records, sessionId, mandatoryPrefixes = []) {
  const isMandatory = (source) => mandatoryPrefixes.some((p) => source.startsWith(p));
  const toolOf = new Map();
  const completed = new Set();
  const started = new Set();
  for (const r of records) {
    if (r.sessionId !== sessionId) continue;
    if (r.event === "tool.call.started") {
      started.add(r.toolCallId);
      if (r.context?.toolName) toolOf.set(r.toolCallId, r.context.toolName);
    }
    if (r.event === "tool.call.completed") completed.add(r.toolCallId);
  }
  const completedByTool = new Map();
  for (const id of completed) {
    const tool = toolOf.get(id) ?? "?";
    if (!completedByTool.has(tool)) completedByTool.set(tool, new Set());
    completedByTool.get(tool).add(id);
  }
  const idsBySource = new Map(); // source → Map(tool → Set(toolCallId))
  let orphans = 0;
  for (const r of records) {
    if (r.sessionId !== sessionId || r.event !== "hook.run.allowed") continue;
    if (!started.has(r.toolCallId)) {
      orphans += 1;
      continue;
    }
    const source = r.context?.source ?? "?";
    const tool = toolOf.get(r.toolCallId) ?? "?";
    if (!idsBySource.has(source)) idsBySource.set(source, new Map());
    const tools = idsBySource.get(source);
    if (!tools.has(tool)) tools.set(tool, new Set());
    tools.get(tool).add(r.toolCallId);
  }
  const hooks = [...idsBySource].map(([source, tools]) => {
    const perTool = [...tools].map(([tool, ids]) => {
      const expected = completedByTool.get(tool) ?? new Set();
      return { tool, rows: ids.size, calls: expected.size, missing: [...expected].filter((id) => !ids.has(id)).length };
    });
    const covered = new Set([...tools.values()].flatMap((ids) => [...ids]).filter((id) => completed.has(id))).size;
    const mandatory = isMandatory(source);
    return {
      source,
      mandatory,
      covered,
      perTool,
      missing: mandatory ? completed.size - covered : perTool.reduce((n, x) => n + x.missing, 0),
    };
  });
  for (const prefix of mandatoryPrefixes) {
    if (!hooks.some((h) => h.source.startsWith(prefix))) {
      hooks.push({ source: `${prefix}…`, mandatory: true, covered: 0, perTool: [], missing: completed.size });
    }
  }
  const inFlight = [...started].filter((id) => !completed.has(id)).length;
  return { calls: completed.size, inFlight, orphans, hooks };
}

/** hooks.json 里有没有不带 matcher 的 PreToolUse 组 —— 那种钩子每次工具调用都会被拉起。 */
export function hasUnconditionalPreToolUse(hooksJson) {
  return (hooksJson?.hooks?.PreToolUse ?? []).some((g) => !g.matcher);
}

/** 重启瞬间的 MCP 瞬态：官方 MCP 的请求被 abort（换运行时）之后，同一个 server 有没有再连上。 */
export function mcpTransient(records) {
  const aborted = new Set();
  const connected = new Set();
  const failed = new Map();
  for (const r of records) {
    if (r.event === "mcp.official_auth.request" && r.context?.aborted) aborted.add(r.context.mcpServerName);
    if (r.event === "mcp.server.connected") connected.add(r.context?.mcpServerName);
    if (r.event === "mcp.server.failed" || r.event === "mcp.startup.failed") {
      const key = `${r.event.replace(/^mcp\./, "")} ${r.context?.mcpServerName ?? r.message ?? ""}`.trim();
      failed.set(key, (failed.get(key) ?? 0) + 1);
    }
  }
  return { aborted: [...aborted], unconnected: [...aborted].filter((n) => !connected.has(n)), failed: [...failed] };
}

function latestLog() {
  const dir = join(homedir(), ".zcode", "cli", "log");
  if (!existsSync(dir)) return null;
  const files = readdirSync(dir).filter((f) => /^zcode-\d{4}-\d{2}-\d{2}\.jsonl$/.test(f)).sort();
  return files.length ? join(dir, files.at(-1)) : null;
}

function readLog(path) {
  const out = [];
  for (const line of readFileSync(path, "utf8").split("\n")) {
    if (!line.trim()) continue;
    try {
      out.push(JSON.parse(line));
    } catch {
      // 落盘写到一半的行不计
    }
  }
  return out;
}

function checkLogs({ rows, since, sessionId, logPath }) {
  head("B] 日志对账");
  if (!logPath) {
    console.log("  ⏭️ ~/.zcode/cli/log/ 下没有 zcode-<日期>.jsonl，跳过");
    return;
  }
  const all = readLog(logPath);
  const records = all.filter((r) => ms(r.timestamp) >= ms(since));
  const newest = rows.reduce((a, b) => (ms(a.updatedAt) > ms(b.updatedAt) ? a : b));
  console.log(`  ${logPath}`);
  console.log(`  自 ${since} 起（${newest.name} 的更新时刻）· ${records.length} 条`);
  if (all.length && ms(all[0].timestamp) > ms(since)) console.log("  ⚠️ 这份日志在更新时刻之后才开始，更早的记录在上一份里");
  if (!records.length) {
    console.log("  ⏭️ 更新之后日志里还没有记录 —— 新开或恢复一次会话再看（落盘约有一分钟延迟）");
    return;
  }
  const sess = sessionId ?? pickSession(records);
  console.log(`  对账会话 ${sess}${sessionId ? "" : "（更新之后记录最多的那个；--session 可指定）"}`);

  const resolved = pluginResolutions(records);
  if (!resolved.length) {
    console.log("  ⏭️ 更新之后没有会话启动过，看不到插件解析事件");
  } else {
    const bad = resolved.filter((r) => r.status !== "completed" || r.diagnosticCount !== 0);
    if (bad.length) {
      for (const r of bad) fail(`插件解析 ${r.ts} ${r.sessionId}：status=${r.status} diagnosticCount=${r.diagnosticCount}`);
    } else {
      const hookCounts = [...new Set(resolved.map((r) => r.hookCount))].join(" / ");
      console.log(`  ✅ 插件解析 ${resolved.length} 次，都是 completed、diagnosticCount 0（hookCount ${hookCounts}）`);
    }
  }

  const ctx = records.find((r) => r.sessionId === sess && r.event === "hook.session_start_context.resolved");
  if (!ctx) console.log("  ⏭️ 这个会话在更新之后没有触发 SessionStart 钩子（新开或恢复会话时才有）");
  else if (ctx.status === "completed" && ctx.context?.result === "written") {
    console.log(`  ✅ 本会话开场上下文 ${ctx.timestamp.slice(11, 19)}Z written`);
  } else {
    fail(`本会话开场上下文：status=${ctx.status} result=${ctx.context?.result}`);
  }

  const failed = records.filter((r) => r.event === "hook.run.failed");
  if (failed.length) {
    for (const r of failed) fail(`hook.run.failed ${r.timestamp} ${r.sessionId} ${String(r.message ?? "").slice(0, 80)}`);
  } else {
    console.log("  ✅ hook.run.failed 0 条");
  }
  const unfinished = records.filter((r) => /^hook\.run\./.test(String(r.event)) && r.status && r.status !== "completed");
  for (const r of unfinished) fail(`${r.event} ${r.timestamp} status=${r.status}`);

  // 本市场里不带 matcher 的 PreToolUse 钩子（按已安装的 hooks.json 认）：每次调用都该有它的一行
  const mandatory = [];
  for (const row of rows) {
    const dir = installDir(rows, row.name);
    const file = dir && join(dir, "hooks", "hooks.json");
    if (!file || !existsSync(file)) continue;
    if (!hasUnconditionalPreToolUse(JSON.parse(readFileSync(file, "utf-8")))) continue;
    mandatory.push(`plugin.${row.name}@${market().name}.PreToolUse.`);
  }

  const rec = reconcile(records, sess, mandatory);
  if (!rec.calls) {
    console.log("  ⏭️ 这个会话在更新之后还没有完成的工具调用");
  } else {
    console.log(`  本会话已完成的工具调用 ${rec.calls} 次${rec.inFlight ? `（另有 ${rec.inFlight} 次还没完成，不计）` : ""}，每个钩子后面是「放行行数 / 已完成的调用数」：`);
    for (const h of rec.hooks) {
      const detail = h.perTool.map((x) => `${x.tool} ${x.rows}/${x.calls}`).join(" · ");
      if (!h.missing) console.log(`       ${h.source}  ${detail}`);
      else if (h.mandatory) fail(`${h.source}  应覆盖全部 ${rec.calls} 次调用，实得 ${h.covered} 次`);
      else fail(`${h.source}  ${detail} —— 少 ${h.missing} 行放行行`);
    }
    if (rec.hooks.length && !rec.hooks.some((h) => h.missing)) console.log("  ✅ 每次已完成的调用都留下了各钩子的放行行");
    if (rec.orphans) console.log(`  ℹ️ 另有 ${rec.orphans} 行放行行对应的调用没有执行（被拒，或落盘时还没开始）`);
  }

  const mcp = mcpTransient(records);
  if (mcp.unconnected.length) console.log(`  ⚠️ 重启时被 abort、之后没再连上的 MCP server：${mcp.unconnected.join(", ")}`);
  else if (mcp.aborted.length) console.log(`  ✅ 重启瞬间被 abort 的 ${mcp.aborted.length} 个 MCP server 后来都连上了`);
  if (mcp.failed.length) console.log(`  ℹ️ ${mcp.failed.map(([k, n]) => `${k}×${n}`).join("；")}（与本市场的插件无关，只报）`);
}

// ---- C. 安装态行为回归 ----

/** tests/ 下用 pluginFile(import.meta.url, …) 取入口的测试 —— 它们带着 ACCEPT_INSTALLED 跑的就是安装态。 */
export function installedStateTests(testDir = join(ROOT, "tests")) {
  if (!existsSync(testDir)) return [];
  return readdirSync(testDir)
    .filter((f) => f.endsWith(".test.mjs"))
    .sort()
    .filter((f) => readFileSync(join(testDir, f), "utf8").includes(ENTRY_CALL))
    .map((f) => join(testDir, f));
}

/** 解析 node --test 汇总计数（兼容 TAP `# pass N` 与 Node 24 默认 spec `ℹ pass N`）。 */
export function parseNodeTestCounts(out) {
  const clean = String(out ?? "").replace(/\x1b\[[0-9;]*m/g, "");
  const pass = /^(?:#|ℹ)\s*pass\s+(\d+)\s*$/m.exec(clean)?.[1];
  const fail = /^(?:#|ℹ)\s*fail\s+(\d+)\s*$/m.exec(clean)?.[1];
  return { pass, fail };
}

function checkInstalledBehavior(manifest) {
  head("C] 安装态行为回归（按路径 spawn 入口的测试，带着 ACCEPT_INSTALLED=1 再跑一遍）");
  const files = installedStateTests();
  if (!files.length) {
    fail(`tests/ 下没有用 ${ENTRY_CALL}, …) 取入口的测试 —— 这一面的前提没了`);
    return;
  }
  console.log(`  ${files.map(show).join("  ")}`);
  const r = spawnSync(process.execPath, ["--test", "--test-reporter=tap", ...files], {
    encoding: "utf-8",
    // --manifest 指了一份别的清单时，子进程里的测试也得跟着看那一份
    env: { ...process.env, ACCEPT_INSTALLED: "1", ...(manifest ? { ACCEPT_INSTALLED_MANIFEST: manifest } : {}) },
  });
  const out = (r.stdout ?? "") + (r.stderr ?? "");
  const { pass, fail: failed } = parseNodeTestCounts(out);
  if (r.status === 0 && failed === "0") {
    console.log(`  ✅ ${pass} 条全过（跑在激活的安装缓存上）`);
  } else {
    fail(`exit ${r.status}，通过 ${pass ?? "?"} / 失败 ${failed ?? "?"} —— 体检 B 面红时，红的就是安装态缺的行为`);
    for (const line of out.split("\n")) {
      if (/^not ok|^# (pass|fail)|^✖|^ℹ (pass|fail)/.test(line.trim())) console.log(`       ${line.trim()}`);
    }
  }
}

// ---- D. impeccable 两条启动分支与预过滤 ----

/** 桌面应用的持久 PATH（注册表 Machine + User）。只有 Windows 有；取不到 → null。 */
function persistentPath() {
  if (process.platform !== "win32") return null;
  const r = spawnSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      "[Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')",
    ],
    { encoding: "utf8" },
  );
  return r.status === 0 ? r.stdout.trim() : null;
}

/** 从 dir 往上到盘根，有没有项目级的 impeccable 配置 —— 有的话它可能声明了 .json，预过滤那一验就不干净。 */
function declaredUpTree(dir) {
  for (let d = dir; ; d = dirname(d)) {
    for (const name of ["config.json", "config.local.json"]) if (existsSync(join(d, ".impeccable", name))) return true;
    if (dirname(d) === d) return false;
  }
}

function checkImpeccable(rows) {
  head("D] impeccable 启动分支（真引擎）与预过滤");
  const dir = installDir(rows, "impeccable");
  const entry = dir && join(dir, "hooks", "design-hook.mjs");
  if (!entry || !existsSync(entry)) {
    fail("impeccable 未安装，或安装态没有 hooks/design-hook.mjs");
    return;
  }

  const scratch = mkdtempSync(join(tmpdir(), "accept-plugin-update-"));
  try {
    const css = join(scratch, "gradient-text.css");
    const json = join(scratch, "config.json");
    writeFileSync(css, GRADIENT_CSS);
    writeFileSync(json, "{}\n");
    const envelope = (file) =>
      JSON.stringify({ hook_event_name: "PostToolUse", tool_name: "Write", tool_input: { file_path: file }, cwd: scratch });
    const envWith = (pathValue) => {
      const env = {};
      for (const k of Object.keys(process.env)) if (k.toLowerCase() !== "path") env[k] = process.env[k];
      return { ...env, Path: pathValue, ZCODE_PLUGIN_DATA: join(scratch, "plugin-data"), PLUGIN_TELEMETRY: "off" };
    };
    const run = (pathValue, file) => {
      const started = Date.now();
      const r = spawnSync(process.execPath, [entry], { input: envelope(file), encoding: "utf8", env: envWith(pathValue), cwd: scratch });
      return { status: r.status, stdout: r.stdout ?? "", out: (r.stdout ?? "") + (r.stderr ?? ""), ms: Date.now() - started };
    };

    // 两份 PATH 各跑一次：包装器先试 sh、起不来退 cmd.exe。哪份 PATH 上有 sh，走的才是哪条分支。
    const current = process.env.Path ?? process.env.PATH ?? "";
    const candidates = [["当前 PATH", current]];
    const persistent = persistentPath();
    if (persistent) candidates.push(["持久 PATH（桌面应用继承的那份）", persistent]);
    else if (process.platform === "win32") console.log("  ⏭️ 取不到持久 PATH（没有 powershell），回退分支这一条跳过");

    const seen = new Set();
    let ran = 0;
    for (const [label, pathValue] of candidates) {
      const sh = spawnSync("sh", ["-c", "exit 0"], { encoding: "utf8", env: envWith(pathValue) });
      const mainPath = sh.status === 0;
      if (!mainPath && sh.error?.code !== "ENOENT") {
        console.log(`  ⏭️ ${label}：sh 起不来也不是 ENOENT（${sh.error?.code ?? `exit ${sh.status}`}），这份 PATH 上跳过`);
        continue;
      }
      if (!mainPath && process.platform !== "win32") {
        console.log(`  ⏭️ ${label}：没有 sh，而非 Windows 上包装器没有回退`);
        continue;
      }
      const branch = mainPath ? "sh 主路径" : "cmd.exe 回退";
      ran += 1;
      seen.add(branch);
      const r = run(pathValue, css);
      if (/gradient-text/.test(r.out)) console.log(`  ✅ ${label} → ${branch}：引擎报 gradient-text（${r.ms} ms）`);
      else fail(`${label} → ${branch}：引擎没有报 gradient-text（exit ${r.status}）${r.out.slice(0, 200).trim()}`);
    }
    if (!ran) fail("两份 PATH 上都没跑起来");
    for (const branch of ["sh 主路径", "cmd.exe 回退"]) {
      if (!seen.has(branch)) console.log(`  ⏭️ ${branch}：手头这些 PATH 上走不到`);
    }

    if (declaredUpTree(scratch)) {
      console.log("  ⏭️ 临时目录的上级有 .impeccable/config*.json，可能声明了 .json —— 预过滤这一条验不干净，跳过");
    } else {
      const skip = run(current, json);
      if (skip.status === 0 && skip.stdout === "") {
        console.log(`  ✅ 没被项目声明的 .json → 不唤醒引擎（exit 0、空输出，${skip.ms} ms）`);
      } else {
        fail(`预过滤：.json 本该不唤醒引擎，实得 exit ${skip.status}、输出 ${JSON.stringify(skip.stdout).slice(0, 120)}`);
      }
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

// ---- W. 指定工作区的开场上下文（只报不判）----

function showWorkspace(rows, workspace) {
  head(`W] ${workspace} 的开场上下文（安装态钩子只读直调；只报不判）`);
  const dir = installDir(rows, GUARD);
  if (!workspace || !existsSync(workspace)) {
    fail(`--workspace 指的目录不存在：${workspace}`);
    return;
  }
  if (!dir) {
    fail(`${GUARD} 未安装`);
    return;
  }
  for (const hook of ["session-entrypoints.mjs", "session-rules.mjs"]) {
    const entry = join(dir, "hooks", hook);
    if (!existsSync(entry)) {
      console.log(`  ⏭️ 安装态没有 hooks/${hook}`);
      continue;
    }
    const r = spawnSync(process.execPath, [entry], {
      input: JSON.stringify({ hook_event_name: "SessionStart", cwd: workspace }),
      encoding: "utf8",
      env: { ...process.env, PLUGIN_TELEMETRY: "off" },
    });
    let context = "";
    try {
      context = JSON.parse(r.stdout).hookSpecificOutput?.additionalContext ?? "";
    } catch {
      // 输出不是 JSON：原样打出来
    }
    console.log(`  -- ${hook}（exit ${r.status}）`);
    for (const line of (context || r.stdout).split("\n").filter((l) => l.trim())) console.log(`     ${line}`);
  }
}

// ---- 主流程 ----

export function main(argv = process.argv.slice(2)) {
  const opt = (name) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  hardFails = 0;

  let rows;
  try {
    rows = activated(opt("--manifest"));
  } catch (err) {
    head("A] 激活清单（installed_plugins.json）");
    fail(`读不到激活清单：${err.message}`);
    return hardFails;
  }
  checkManifest(rows);
  if (hardFails) {
    console.log("\n  激活清单就有问题，后面几面没有前提 —— 先在 GUI 里更新 / 安装，再跑体检");
    return hardFails;
  }

  const since = opt("--since") ?? rows.map((r) => r.updatedAt).sort().at(-1);
  checkLogs({ rows, since, sessionId: opt("--session"), logPath: opt("--log") ?? latestLog() });
  checkInstalledBehavior(opt("--manifest"));
  checkImpeccable(rows);
  if (opt("--workspace")) showWorkspace(rows, opt("--workspace"));
  return hardFails;
}

const invokedAs = process.argv[1] ? resolve(process.argv[1]) : "";
const samePath = (a, b) => (process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b);
if (invokedAs && samePath(invokedAs, fileURLToPath(import.meta.url))) {
  const fails = main();
  console.log(`\n== 插件更新验收: ${fails === 0 ? "PASS" : `FAIL（${fails} 硬失败）`} ==`);
  process.exit(fails === 0 ? 0 : 1);
}
