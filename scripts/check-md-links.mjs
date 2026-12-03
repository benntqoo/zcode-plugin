#!/usr/bin/env node
// scripts/check-md-links.mjs — Markdown 相对链接检查。
//
// 为什么需要：相对链接按**文件所在目录**解析，文档一旦挪动位置，链接就可能指空，
// 而按路径「记号」搜索（`docs/history`、`.agents/history` 之类）查不到它们 ——
// 2026-11 的统一存放迁移挪动了三个仓库的交接文档，事后只查了记号，漏掉 5 处真链接。
//
// 用法：node scripts/check-md-links.mjs <仓库根> [要检查的文件或目录…]
//   不给路径时用默认集：根目录 *.md、.agents/（不含 archive/ —— 归档逐字保留，旧链接有意不修）、docs/、subagents/
//   传目录则递归；跳过 http(s) / mailto / 纯锚点，以及引用式链接定义。
// 退出码：有断链 → 1；否则 0。

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

const [rootArg, ...targets] = process.argv.slice(2);
if (!rootArg) {
  console.error("用法: node scripts/check-md-links.mjs <仓库根> [文件或目录…]");
  process.exit(2);
}
const ROOT = resolve(rootArg);
const SKIP_DIRS = new Set(["node_modules", ".git", "archive"]); // archive：归档物逐字保留，旧链接有意不修

const LINK = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const REF_DEF = /^\s{0,3}\[[^\]]+\]:\s*(\S+)/gm;

function walk(path, out = []) {
  if (!existsSync(path)) return out;
  if (!statSync(path).isDirectory()) {
    out.push(path);
    return out;
  }
  for (const ent of readdirSync(path, { withFileTypes: true })) {
    if (SKIP_DIRS.has(ent.name)) continue;
    walk(join(path, ent.name), out);
  }
  return out;
}

const defaults = [...readdirSync(ROOT).filter((f) => f.toLowerCase().endsWith(".md")).map((f) => join(ROOT, f)), join(ROOT, ".agents"), join(ROOT, "docs"), join(ROOT, "subagents")];
const files = (targets.length ? targets : defaults).flatMap((t) => walk(resolve(ROOT, t))).filter((f) => f.toLowerCase().endsWith(".md"));

let checked = 0;
const broken = [];
for (const file of files) {
  let text;
  try {
    text = readFileSync(file, "utf-8");
  } catch {
    continue;
  }
  const hrefs = [...text.matchAll(LINK)].map((m) => m[1]).concat([...text.matchAll(REF_DEF)].map((m) => m[1]));
  for (const href of hrefs) {
    if (/^(https?:|mailto:|#)/.test(href)) continue;
    const target = href.split("#", 1)[0];
    if (!target) continue;
    checked++;
    if (!existsSync(resolve(dirname(file), target))) broken.push({ file: relative(ROOT, file).split(sep).join("/"), href });
  }
}

if (broken.length) {
  console.log(`❌ 相对链接 ${checked} 个，断 ${broken.length} 个：`);
  for (const b of broken.slice(0, 30)) console.log(`   ${b.file}  →  ${b.href}`);
  if (broken.length > 30) console.log(`   …另有 ${broken.length - 30} 处`);
  process.exit(1);
}
console.log(`✅ 相对链接 ${checked} 个全部可达（${files.length} 个文件）`);
