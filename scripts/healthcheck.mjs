#!/usr/bin/env node
// scripts/healthcheck.mjs — 单人插件的体检入口。
//
// 背景：本市场只有作者一个用户，故障没人报、静默 fail-open 的钩子坏了也无感。
// 单人模式的高频故障全是「多处不同步」类，本脚本把散落的真值收进一条命令：
//
//   A. 三方版本对账    plugins/*/plugin.json ↔ marketplace.json ↔ installed_plugins.json（激活口径）
//   B. 安装缓存逐字节  激活 installPath ↔ 仓库源（.mimosa 等运行时缓存跳过）
//   C. 插件规范审计    子进程跑 scripts/audit-plugins.mjs（ERROR 才算失败，WARN 只报）
//   D. 文档体量闸      子进程跑 doc-protocol 的 check-doc-budget.py（本机装了才跑；
//                       摘要里的 [未检] 算失败 —— 某项没被校验不等于通过）
//   M. 记忆审计        memory-loop 审计（体量 / 断径 / 积压；WARN 不阻挡，--ci 与未装 doc-protocol 均跑）
//   E. 钩子遥测摘要    ~/.zcode/hooks/plugin-telemetry.jsonl（装了遥测才有；只读，不判失败）
//   F. 分发源↔安装态    skills/<名> ↔ ~/.agents/skills、~/.zcode/skills 逐字节比对；
//                       subagents/<名>.md ↔ ~/.zcode/agents/（模型与推理档位两行是本机设置，不比）
//   G. 回归测试        node --test tests/ + project-guardrails 的 bash 套件
//   H. 文档相对链接    scripts/check-md-links.mjs（根文档 / .agents / docs；归档目录不查）
//
// 用法：node scripts/healthcheck.mjs [--ci]
//   --ci  跳过依赖本机状态的检查面（A 的激活口径、B、D、E、F）——给 GitHub Actions 用。
// 退出码：任一面硬失败 → 1；否则 0。E 永不影响退出码。
//
// F / G / H 于 2026-11-29 加入，各自对应一次真实故障：
//   F —— 技能的分发源与安装态分叉过两次（协议修订只落一侧，照 README 重装即把默认值退回旧版）；
//   G —— 钩子回归套件没接进任何例行检查，默认路径变更后 10 条红了两天无人察觉；
//   H —— 挪动交接文档后 5 处相对链接指空，按路径「记号」搜索查不到它们。

import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { resolveProject } from "../plugins/memory-loop/hooks/lib/project.mjs";
import { auditMemory } from "../plugins/memory-loop/hooks/lib/memory-ops.mjs";
import { parseNodeTestCounts } from "./accept-plugin-update.mjs";

const CI = process.argv.includes("--ci") || !!process.env.CI;
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SKIP_DIRS = new Set([".mimosa", ".git", "__pycache__"]); // 运行时缓存，不算内容差异

let hardFails = 0;
const head = (s) => console.log(`\n[${s}]`);

// ---- 小工具 ----

function walkRel(dir, base = dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const abs = join(dir, name);
    const st = statSync(abs);
    if (st.isDirectory()) out.push(...walkRel(abs, base));
    else out.push({ rel: relative(base, abs).split(sep).join("/"), abs, size: st.size });
  }
  return out;
}

function filesEqual(a, b) {
  if (statSync(a).size !== statSync(b).size) return false;
  return Buffer.compare(readFileSync(a), readFileSync(b)) === 0;
}

/** 树级逐字节比对。返回差异行数组（空数组 = 一致）。输出有上限，防 38M vendor 树刷屏。
 *  `otherLabel`：只在第二个目录里有的文件怎么称呼（B 面叫「缓存」，F 面叫「安装态」）。 */
function diffTrees(repoDir, cacheDir, otherLabel = "仅缓存有") {
  const repo = walkRel(repoDir);
  const cacheMap = new Map(walkRel(cacheDir).map((f) => [f.rel, f]));
  const diffs = [];
  for (const f of repo) {
    const c = cacheMap.get(f.rel);
    if (!c) diffs.push(`仅仓库源有: ${f.rel}`);
    else if (f.size !== c.size || !filesEqual(f.abs, c.abs)) diffs.push(`内容不同: ${f.rel}`);
    cacheMap.delete(f.rel);
  }
  for (const rel of cacheMap.keys()) diffs.push(`${otherLabel}: ${rel}`);
  return diffs;
}

// ---- A. 三方版本对账 ----

function checkVersions() {
  head("A] 版本三方对账（manifest ↔ marketplace ↔ 激活）");
  const market = JSON.parse(readFileSync(join(ROOT, "marketplace.json"), "utf-8"));
  const marketByName = new Map(market.plugins.map((e) => [e.name, e]));

  let installed = null;
  const installedPath = join(homedir(), ".zcode", "cli", "plugins", "installed_plugins.json");
  if (!CI && existsSync(installedPath)) {
    installed = new Map(
      JSON.parse(readFileSync(installedPath, "utf-8")).plugins.map((p) => [p.name, p]),
    );
  }

  const pluginDirs = readdirSync(join(ROOT, "plugins")).filter((d) =>
    existsSync(join(ROOT, "plugins", d, ".zcode-plugin", "plugin.json")),
  );

  for (const name of pluginDirs) {
    const manifest = JSON.parse(
      readFileSync(join(ROOT, "plugins", name, ".zcode-plugin", "plugin.json"), "utf-8"),
    );
    const marketV = marketByName.get(name)?.version;
    const parts = [`manifest ${manifest.version}`];
    let ok = true;
    if (marketV === manifest.version) parts.push(`= marketplace ${marketV}`);
    else {
      ok = false;
      parts.push(`≠ marketplace ${marketV ?? "缺条目"}`);
    }

    if (installed) {
      const act = installed.get(name);
      if (!act) {
        ok = false;
        parts.push(`激活口径缺失（未安装？）`);
      } else if (act.version === manifest.version) {
        parts.push(`= 激活 ${act.version}`);
      } else {
        ok = false;
        parts.push(`≠ 激活 ${act.version}（安装态落后：Settings → Plugins → Update）`);
      }
    }

    if (ok) console.log(`  ✅ ${name}  ${parts.join(" ")}`);
    else {
      hardFails++;
      console.log(`  ❌ ${name}  ${parts.join(" ")}`);
    }
  }
  if (CI) console.log("  ⏭️ --ci：跳过激活口径（CI 上没有本机安装态）");
}

// ---- B. 安装缓存逐字节 ----

function checkCache() {
  if (CI) return;
  head("B] 安装缓存逐字节（激活 installPath ↔ 仓库源）");
  const installedPath = join(homedir(), ".zcode", "cli", "plugins", "installed_plugins.json");
  if (!existsSync(installedPath)) {
    console.log("  ⏭️ 找不到 installed_plugins.json，跳过");
    return;
  }
  for (const p of JSON.parse(readFileSync(installedPath, "utf-8")).plugins) {
    if (p.marketplace !== "zcode-plugin") continue;
    const cacheDir = p.installPath ?? p.install_path;
    const repoDir = join(ROOT, "plugins", p.name);
    // 插件从市场移除后，安装态会一直留到用户在 GUI 里卸载；仓库源目录那时已经不在，
    // 照旧比对会直接抛 ENOENT，把 C–H 一起带走（2026-11-30 移除 taste-skill 时踩到）。
    if (!existsSync(repoDir)) {
      hardFails++;
      console.log(`  ❌ ${p.name}  已安装（${p.version}）但市场里已移除，仓库源 plugins/${p.name} 不存在：Settings → Plugins → Uninstall`);
      continue;
    }
    if (!cacheDir || !existsSync(cacheDir)) {
      hardFails++;
      console.log(`  ❌ ${p.name}  installPath 不可解析: ${cacheDir ?? "无"}`);
      continue;
    }
    const diffs = diffTrees(repoDir, cacheDir);
    if (diffs.length === 0) console.log(`  ✅ ${p.name}  缓存 = 仓库源（逐字节一致）`);
    else {
      hardFails++;
      console.log(`  ❌ ${p.name}  ${diffs.length} 处差异:`);
      for (const d of diffs.slice(0, 10)) console.log(`       ${d}`);
      if (diffs.length > 10) console.log(`       …另有 ${diffs.length - 10} 处`);
    }
  }
}

// ---- C. 规范审计 ----

function checkAudit() {
  head("C] 插件规范审计（scripts/audit-plugins.mjs）");
  const r = spawnSync(process.execPath, [join(ROOT, "scripts", "audit-plugins.mjs"), ROOT], {
    encoding: "utf-8",
  });
  const last = (r.stdout ?? "").trim().split("\n").pop() ?? "";
  if (r.status === 0) {
    console.log(`  ✅ ${last.replace(/^==\s*|\s*==$/g, "")}`);
  } else {
    hardFails++;
    console.log(`  ❌ ${last}`);
    for (const line of (r.stdout ?? "").split("\n")) {
      if (line.includes("ERROR") && !line.startsWith("==")) console.log(`       ${line.trim()}`);
    }
  }
}

// ---- D. 文档体量闸 ----

function checkBudget() {
  if (CI) return;
  head("D] 文档体量闸（doc-protocol check-doc-budget.py）");
  const candidates = [
    join(homedir(), ".agents", "skills", "doc-protocol", "assets", "check-doc-budget.py"),
    join(homedir(), ".zcode", "skills", "doc-protocol", "assets", "check-doc-budget.py"),
  ];
  const script = candidates.find((p) => existsSync(p));
  if (!script) {
    console.log("  ⏭️ 本机未装 doc-protocol 技能，跳过（仓库约定载体见 doc-budget.json）");
    return;
  }
  for (const py of ["python", "python3"]) {
    const r = spawnSync(py, ["-I", "-X", "utf8", script, "--root", ROOT], {
      encoding: "utf-8",
      env: { ...process.env, PYTHONUTF8: "1" }, // 注意：-I 隔离模式忽略 PYTHON* env，真正起作用的是 -X utf8
    });
    if (r.error) continue; // 该解释器不存在，试下一个
    // 人读摘要里：越线项照旧列出；[未检] 是硬失败（某项没被校验 ≠ 通过）；[已关闭] 只提示
    const summary = (r.stderr ?? "").split("\n");
    const unchecked = summary.filter((l) => l.includes("[未检]"));
    for (const line of summary) {
      if (/[（(]超|violation|死行|🔴|🟡/.test(line)) console.log(`       ${line.trim()}`);
      else if (r.status === 0 && line.includes("[已关闭]")) console.log(`       ${line.trim()}`);
    }
    if (unchecked.length) {
      hardFails++;
      console.log(`  ❌ ${unchecked.length} 项未被校验（路径上没有文件）—— 先查 doc-budget.json 里的路径：`);
      for (const line of unchecked) console.log(`       ${line.trim()}`);
    } else if (r.status === 0) console.log(`  ✅ exit 0`);
    else {
      hardFails++;
      console.log(`  ❌ exit ${r.status}（越线项见其输出）`);
    }
    return;
  }
  console.log("  ⏭️ 本机没有 python 解释器，跳过");
}

/** 独立记忆审计（WARN-only，不阻挡）：CI 与未装 doc-protocol 的机器同样执行。 */
export function checkMemoryAudit(root = ROOT) {
  head("M] memory-loop 审计（体量 / 断径 / 积压；WARN 不阻挡）");
  try {
    const ctx = resolveProject(root);
    if (ctx.isHome) {
      console.log("  ⏭️ cwd 解析到 home，跳过");
      return { skipped: true };
    }
    const a = auditMemory(ctx);
    const pct = Math.round(a.memory.usageRatio * 100);
    if (a.warnings.length === 0) {
      console.log(`  ✅ memory-loop 审计：MEMORY.md ${a.memory.chars}/${a.memory.maxChars} (${pct}%) · 0 断径 · ${a.inbox.pending} 待蒸馏`);
    } else {
      console.log(`  ⚠️ memory-loop 审计（WARN，不阻挡）：MEMORY.md ${a.memory.chars}/${a.memory.maxChars} (${pct}%)`);
      for (const w of a.warnings) console.log(`       ⚠️ ${w}`);
    }
    return a;
  } catch (e) {
    console.log(`  ⚠️ memory-loop 审计跳过：${String(e?.message ?? e)}`);
    return { error: String(e?.message ?? e) };
  }
}

// ---- E. 钩子遥测摘要 ----

function checkTelemetry() {
  if (CI) return;
  head("E] 钩子遥测摘要（~/.zcode/hooks/plugin-telemetry.jsonl）");
  const path = join(homedir(), ".zcode", "hooks", "plugin-telemetry.jsonl");
  if (!existsSync(path)) {
    console.log("  ⏭️ 无遥测文件（插件 ≥1.1.5/1.0.3/1.1.4 起自动记录；更新后跑一轮钩子再看）");
    return;
  }
  const lines = readFileSync(path, "utf-8").trimEnd().split("\n").filter(Boolean);
  const SUCCESS = new Set(["pass", "context"]); // context 注入也是正常成功事件
  const byOutcome = {};
  const byPlugin = {};
  let bad = 0;
  const notable = [];
  let failOpen = 0;
  let lastFailOpen = null;
  for (const line of lines) {
    try {
      const r = JSON.parse(line);
      byOutcome[r.outcome] = (byOutcome[r.outcome] ?? 0) + 1;
      byPlugin[r.plugin] = (byPlugin[r.plugin] ?? 0) + 1;
      if (!SUCCESS.has(r.outcome)) notable.push(line);
      if (r.outcome === "fail_open") {
        failOpen++;
        lastFailOpen = r;
      }
    } catch {
      bad++;
    }
  }
  console.log(`  共 ${lines.length} 条（轮转上限 2000 行/512KB）· 按结果 ${JSON.stringify(byOutcome)} · 按插件 ${JSON.stringify(byPlugin)}`);
  if (bad) console.log(`  ⚠️ ${bad} 行解析失败（不算硬失败，多半是轮转截断）`);
  if (failOpen) {
    // 兜底放行 = 钩子内部出了意外错误、当次输出或判定已丢。进程 exit 0，ZCode 日志里没有它的条目 —— 这里是唯一的痕迹。
    console.log(`  ⚠️ 兜底放行 ${failOpen} 次 —— 钩子内部出过意外错误，当次的输出或判定已丢失（只报不判，要查）`);
    if (lastFailOpen) {
      console.log(`       最近一次：${lastFailOpen.plugin} · ${lastFailOpen.ts} · ${String(lastFailOpen.error ?? "").slice(0, 260)}`);
    }
  }
  if (notable.length) {
    console.log("  最近非常规事件（block / ask / deny / fail_open 等，只报不判，定位靠夹具与日志）：");
    // 标签说的是「最近」：取文件末尾的几条，不是开头的
    for (const l of notable.slice(-5)) console.log(`       ${l.slice(0, 260)}`);
  }
}

// ---- F. 分发源 ↔ 安装态（技能目录、子智能体文件） ----

function checkSkillDrift() {
  if (CI) return;
  head("F] 分发源 ↔ 安装态（skills/<名>、subagents/<名>.md ↔ 用户级安装态）");
  const srcRoot = join(ROOT, "skills");
  if (existsSync(srcRoot)) checkSkillDirDrift(srcRoot);
  else console.log("  ⏭️ 仓库没有 skills/，跳过");
  checkSubagentDrift();
}

function checkSkillDirDrift(srcRoot) {
  const destRoots = [
    join(homedir(), ".agents", "skills"),
    join(homedir(), ".zcode", "skills"),
  ].filter((p) => existsSync(p));

  for (const name of readdirSync(srcRoot).sort()) {
    const srcDir = join(srcRoot, name);
    if (!statSync(srcDir).isDirectory()) continue;
    const dests = destRoots.map((r) => join(r, name)).filter((p) => existsSync(p));
    if (dests.length === 0) {
      console.log(`  ⏭️ ${name}: 本机未安装，跳过`);
      continue;
    }
    for (const dest of dests) {
      const diffs = diffTrees(srcDir, dest, "仅安装态有");
      if (diffs.length === 0) {
        console.log(`  ✅ ${name}  分发源 = 安装态（${relative(homedir(), dest).split(sep).join("/")}）`);
      } else {
        hardFails++;
        console.log(`  ❌ ${name}  分发源 ≠ 安装态（${relative(homedir(), dest).split(sep).join("/")}），${diffs.length} 处差异:`);
        for (const d of diffs.slice(0, 10)) console.log(`       ${d}`);
        console.log("       ⇒ 以仓库源为准：把本机改动回流 skills/，再重铺安装态");
      }
    }
  }
}

/**
 * 子智能体定义里「换一台机器也该一样」的部分。只在前言范围内动三刀，正文原样：
 *   - 换行统一成 LF；
 *   - 去掉 `model` 与 `thoughtLevel` 两行 —— 它们是本机设置：界面上「继承默认」不写它们，
 *     选了具体模型就固定成那个。分发源（subagents/<名>.md）不钉模型，安装态可以钉，不算分叉；
 *   - 去掉前言结束线之后的空行与文件末尾的空白（设置页保存出的文件在结束线后多一个空行）。
 */
export function portableAgent(text) {
  return splitAgent(text).portable;
}

/** 比较一份子智能体定义的分发源与安装态。equal 为真时 override 列出安装态里被忽略的本机设置。 */
export function compareAgentDefinition(src, dest) {
  const a = portableAgent(src);
  const b = portableAgent(dest);
  const override = splitAgent(dest).local.map(([key, value]) => `${key}:${value.trim()}`);
  if (a === b) return { equal: true, override, diffs: [] };
  // 去掉结尾换行再按行拆：否则末尾那个空元素会把「仅一侧有」的行号推后一行
  const aLines = a.replace(/\n$/, "").split("\n");
  const bLines = b.replace(/\n$/, "").split("\n");
  const diffs = [];
  const n = Math.max(aLines.length, bLines.length);
  for (let i = 0; i < n && diffs.length < 6; i++) {
    if (aLines[i] === bLines[i]) continue;
    if (aLines[i] === undefined) diffs.push(`仅安装态有（第 ${i + 1} 行起）: ${bLines[i]}`);
    else if (bLines[i] === undefined) diffs.push(`仅分发源有（第 ${i + 1} 行起）: ${aLines[i]}`);
    else diffs.push(`第 ${i + 1} 行: 分发源「${aLines[i].trim()}」≠ 安装态「${bLines[i].trim()}」`);
  }
  return { equal: false, override, diffs };
}

const LOCAL_KEYS = ["model", "thoughtLevel"];

/** 拆出前言与正文，算出可移植形态；local 是前言里被视作本机设置的键值。没有前言时整篇当正文。 */
function splitAgent(text) {
  const t = String(text).replace(/\r\n/g, "\n");
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(t);
  if (!m) return { portable: t.replace(/\s*$/, "\n"), local: [] };
  const lines = m[1].split("\n");
  const local = lines.map((line) => /^(model|thoughtLevel):([^\n]*)$/.exec(line)).filter(Boolean).map((e) => [e[1], e[2]]);
  const fm = lines.filter((line) => !LOCAL_KEYS.some((k) => line.startsWith(k + ":")));
  // 末尾统一成恰好一个换行：手写的源文件常常没有结尾换行，设置页保存的有
  const body = m[2].replace(/^\n+/, "").replace(/\s*$/, "\n");
  return { portable: `---\n${fm.join("\n")}\n---\n${body}`, local };
}

function checkSubagentDrift() {
  const srcRoot = join(ROOT, "subagents");
  if (!existsSync(srcRoot)) return;
  console.log("  -- 子智能体：subagents/<名>.md ↔ ~/.zcode/agents/（模型与推理档位是本机设置，不比）");
  const destRoot = join(homedir(), ".zcode", "agents");
  for (const file of readdirSync(srcRoot).filter((f) => f.endsWith(".md") && f !== "README.md" && f !== "AGENTS.md").sort()) {
    const dest = join(destRoot, file);
    if (!existsSync(dest)) {
      console.log(`  ⏭️ ${file}: 本机未安装，跳过`);
      continue;
    }
    const r = compareAgentDefinition(readFileSync(join(srcRoot, file), "utf-8"), readFileSync(dest, "utf-8"));
    const note = r.override.length ? `；本机设置：${r.override.join("、")}` : "";
    if (r.equal) console.log(`  ✅ ${file}  分发源 = 安装态（~/.zcode/agents/${file}${note}）`);
    else {
      hardFails++;
      console.log(`  ❌ ${file}  分发源 ≠ 安装态（~/.zcode/agents/${file}${note}）:`);
      for (const d of r.diffs) console.log(`       ${d}`);
      console.log("       ⇒ 以仓库源为准：本机改动先回流 subagents/，再重新复制（模型行除外）");
    }
  }
}

// ---- G. 回归测试 ----

/** Windows 上 PATH 里的 bash 可能是 WSL 的；优先用 Git 自带的，找不到再退回 PATH。 */
function findBash() {
  if (process.platform !== "win32") return "bash";
  const known = ["C:/Program Files/Git/bin/bash.exe", "C:/Program Files/Git/usr/bin/bash.exe"];
  return known.find((p) => existsSync(p)) ?? "bash";
}

function checkRegression() {
  head("G] 回归测试（node --test + project-guardrails bash 套件）");
  const env = { ...process.env, PLUGIN_TELEMETRY: "off" }; // 测试不该往生产遥测里写

  const testDir = join(ROOT, "tests");
  const files = existsSync(testDir)
    ? readdirSync(testDir).filter((f) => f.endsWith(".test.mjs")).sort().map((f) => join(testDir, f))
    : [];
  if (files.length === 0) {
    console.log("  ⏭️ tests/ 下没有 *.test.mjs，跳过 node --test");
  } else {
    const r = spawnSync(process.execPath, ["--test", "--test-reporter=tap", ...files], { encoding: "utf-8", env });
    const out = (r.stdout ?? "") + (r.stderr ?? "");
    const { pass, fail } = parseNodeTestCounts(out);
    if (r.status === 0 && fail === "0") console.log(`  ✅ node --test：${pass} 条全过`);
    else {
      hardFails++;
      console.log(`  ❌ node --test：exit ${r.status}，通过 ${pass ?? "?"} / 失败 ${fail ?? "?"}`);
      for (const line of out.split("\n")) {
        if (/^not ok|^# (pass|fail)|^✖|^ℹ (pass|fail)/.test(line.trim())) console.log(`       ${line.trim()}`);
      }
    }
  }

  const suite = join(ROOT, "plugins", "project-guardrails", "test", "entrypoints.test.sh");
  if (!existsSync(suite)) {
    console.log("  ⏭️ 未找到 bash 套件，跳过");
    return;
  }
  const bash = findBash();
  const r = spawnSync(bash, [suite], { encoding: "utf-8", env });
  if (r.error) {
    console.log(`  ⏭️ bash 套件：起不了 bash（${r.error.code}），跳过`);
    return;
  }
  const out = (r.stdout ?? "") + (r.stderr ?? "");
  const m = /== 结果：PASS=(\d+) FAIL=(\d+) ==/.exec(out);
  if (r.status === 0 && m) console.log(`  ✅ bash 套件：${m[1]} 条全过`);
  else {
    hardFails++;
    console.log(`  ❌ bash 套件：exit ${r.status}${m ? `，PASS=${m[1]} FAIL=${m[2]}` : ""}`);
    for (const line of out.split("\n")) if (/FAIL/.test(line)) console.log(`       ${line.trim()}`);
  }
}

// ---- H. 文档相对链接 ----

function checkLinks() {
  head("H] 文档相对链接（根文档 / .agents / docs；按文件所在目录解析）");
  const r = spawnSync(process.execPath, [join(ROOT, "scripts", "check-md-links.mjs"), ROOT], { encoding: "utf-8" });
  const out = ((r.stdout ?? "") + (r.stderr ?? "")).trim();
  if (r.status === 0) {
    console.log(`  ✅ ${out}`);
  } else {
    hardFails++;
    console.log(`  ❌ exit ${r.status}`);
    for (const line of out.split("\n")) console.log(`       ${line.trimEnd()}`);
  }
}

// ---- 主流程（被直接运行才跑；被测试 import 时不跑）----

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  checkVersions();
  checkCache();
  checkAudit();
  checkBudget();
  checkMemoryAudit();
  checkTelemetry();
  checkSkillDrift();
  checkRegression();
  checkLinks();

  console.log(`\n== healthcheck 结果: ${hardFails === 0 ? "PASS" : `FAIL（${hardFails} 硬失败）`} ==`);
  process.exit(hardFails === 0 ? 0 : 1);
}
