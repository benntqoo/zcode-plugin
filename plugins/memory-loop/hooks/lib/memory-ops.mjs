// memory-loop P0+P1 核心操作（零外部依赖，纯 Node 内置模块）：
//   - 蒸馏门槛预警（数量 / 最旧天数，摘要上限 800 字符）
//   - 注入相关性排序（[pin] / 路径亲和 / 类型 / 时效，解析失败回退按行截断）
//   - 确定性 audit（断径 / 超限 / 积压 / 长寿未复核，过滤示例路径）
//   - 零依赖 search（跨 MEMORY.md / topics/*.md / 可选 archive/*.md）
//   - 软删 archive（必填 reason，先原子写 archive/YYYY-MM.md 再原子更新活跃档）
//   - 原子写 MEMORY.md（备份 → tmp → rename → 校验）

import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { listInbox } from "./store.mjs";

export const DEFAULT_CLI_PATH = fileURLToPath(new URL("./project.mjs", import.meta.url));

export const DEFAULT_MAX_CHARS = 4000;
export const DEFAULT_DISTILL_THRESHOLD = 5;
export const DEFAULT_DISTILL_MAX_AGE_DAYS = 14;
export const DEFAULT_STALE_DAYS = 180;
export const DISTILL_SUMMARY_MAX_CHARS = 800;
export const WARN_USAGE_RATIO = 0.8;

const DATE_RE = /\b(20\d{2}-\d{2}-\d{2})\b/g;
const KNOWN_ROOT_DIRS = new Set([".agents", ".zcode", ".minimax", ".github", "plugins", "skills", "subagents", "scripts", "tests", "docs", "src", "app", "packages", "lib", "cmd", "internal"]);

/** 原子写文本：先写同目录 .tmp，再 renameSync 覆盖目标。 */
export function writeTextAtomic(filePath, content) {
  mkdirSync(dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, content, "utf-8");
  renameSync(tmp, filePath);
}

/** 原子写 MEMORY.md：先备 .MEMORY.md.bak → tmp → rename → 校验。 */
export function writeMemoryAtomic(ctx, content) {
  const text = String(content ?? "");
  if (!text.trim()) return { error: "MEMORY.md 内容为空，拒绝写入" };
  if (!text.includes("<!-- memory-loop -->")) {
    return { error: "MEMORY.md 缺少首行标记 <!-- memory-loop -->，拒绝写入" };
  }
  const memFile = join(ctx.memoryDir, "MEMORY.md");
  const bakFile = join(ctx.memoryDir, ".MEMORY.md.bak");
  try {
    mkdirSync(ctx.memoryDir, { recursive: true });
    if (existsSync(memFile)) {
      writeTextAtomic(bakFile, readFileSync(memFile, "utf-8"));
    }
    writeTextAtomic(memFile, text);
    const verified = readFileSync(memFile, "utf-8");
    if (verified !== text) return { error: "写入校验失败：落盘内容不一致" };
    return {
      written: true,
      file: memFile,
      backup: existsSync(bakFile) ? bakFile : null,
      chars: verified.length,
      bytes: Buffer.byteLength(verified, "utf-8"),
    };
  } catch (e) {
    return { error: `写入 MEMORY.md 失败：${String(e?.message ?? e)}` };
  }
}

/** 列出子目录下全部 .md 文件（按文件名排序）。 */
export function listLayerFiles(ctx, subdir) {
  const dir = join(ctx.memoryDir, subdir);
  if (!existsSync(dir)) return [];
  try {
    return readdirSync(dir)
      .filter((f) => f.endsWith(".md"))
      .sort()
      .map((name) => ({ name, rel: `${subdir}/${name}`, abs: join(dir, name) }));
  } catch {
    return [];
  }
}

/** 计算收件箱最旧条目的天数（无有效 ts 返回 0）。 */
export function oldestPendingDays(records, now = Date.now()) {
  let oldestMs = Infinity;
  for (const r of records) {
    const ms = Date.parse(r?.ts);
    if (Number.isFinite(ms) && ms < oldestMs) oldestMs = ms;
  }
  if (!Number.isFinite(oldestMs)) return 0;
  return Math.max(0, Math.floor((now - oldestMs) / 86400000));
}

/** 生成 SessionStart 的收件箱提示（达门槛时附 ≤800 字符摘要，引导 --dry-run 两阶段确认）。 */
export function formatInboxHint(records, { memoryDir, cliPath = DEFAULT_CLI_PATH, threshold = DEFAULT_DISTILL_THRESHOLD, maxAgeDays = DEFAULT_DISTILL_MAX_AGE_DAYS, now = Date.now() } = {}) {
  const pending = records.length;
  if (pending === 0) return null;
  const ageDays = oldestPendingDays(records, now);
  const overThreshold = pending >= threshold || ageDays >= maxAgeDays;
  const inboxPath = join(memoryDir, "inbox");

  if (!overThreshold) {
    return (
      `[memory-loop] 收件箱有 ${pending} 条待蒸馏的事实候选（${inboxPath}）。` +
      `需要时运行 /memory-loop 蒸馏进 MEMORY.md —— 不运行也没关系，不影响当前任务。`
    );
  }

  const reason = pending >= threshold
    ? `已达 ${pending}/${threshold} 条门槛`
    : `最旧候选已积压 ${ageDays} 天（门槛 ${maxAgeDays} 天）`;
  const header =
    `[memory-loop] 收件箱有 ${pending} 条待蒸馏预警（${reason}，${inboxPath}）。` +
    `建议运行 /memory-loop --dry-run 先生成 MEMORY.md 变更 diff，待确认后再原子写入并清空收件箱：\n`;

  const lines = [];
  let used = 0;
  let omitted = 0;
  for (const r of records) {
    const date = typeof r.ts === "string" ? r.ts.slice(0, 10) : "unknown";
    const sup = r.supersedes ? ` [supersedes: ${r.supersedes.slice(0, 40)}]` : "";
    const oneLine = `- [${r.type}] ${r.fact.replace(/\s+/g, " ").slice(0, 110)}${sup} (${date})`;
    if (used + oneLine.length + 1 > DISTILL_SUMMARY_MAX_CHARS) {
      omitted += 1;
      continue;
    }
    lines.push(oneLine);
    used += oneLine.length + 1;
  }
  const normCli = String(cliPath).replace(/\\/g, "/");
  if (omitted > 0) lines.push(`…另有 ${omitted} 条候选（运行 node '${normCli}' pending 查看全部）`);
  return header + lines.join("\n");
}

/**
 * 解析 Markdown 记忆文件为「头部 + 分节 + 多行列表条目」。
 * 条目边界：列首 `- ` / `* ` 为新条目，其后的缩进延续行（含缩进子列表）归属同一条目，
 * 直到空行、下一个列首列表项或标题为止。
 * 供排序注入、archive 软删与 HTML 检视器共用同一模型。
 * 当没有列表条目时返回 null（默认要求含 ##/### 标题；allowNoHeading=true 时允许无标题文件）。
 */
export function parseMemoryEntries(markdown, { allowNoHeading = false } = {}) {
  const normalized = String(markdown ?? "").replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  const headerLines = [];
  const sections = [];
  let currentSection = null;
  let currentEntry = null;
  let entryCount = 0;

  const ensureImplicitSection = () => {
    if (!currentSection) {
      currentSection = { heading: "", title: "", entries: [], preamble: [] };
      sections.push(currentSection);
    }
  };

  const flushEntry = () => {
    if (currentEntry && currentSection) {
      currentSection.entries.push(currentEntry);
      entryCount += 1;
    }
    currentEntry = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const hMatch = /^(#{1,3})\s+(.+)$/.exec(line);
    if (hMatch && (hMatch[1].length >= 2 || allowNoHeading)) {
      flushEntry();
      currentSection = { heading: line, title: hMatch[2].trim(), entries: [], preamble: [] };
      sections.push(currentSection);
      continue;
    }
    if (!currentSection && !allowNoHeading) {
      headerLines.push(line);
      continue;
    }
    if (/^[-*]\s+/.test(line)) {
      flushEntry();
      ensureImplicitSection();
      currentEntry = { lines: [line], startLine: i + 1, endLine: i + 1, sectionTitle: currentSection.title };
    } else if (currentEntry) {
      if (line.trim() === "") {
        flushEntry();
      } else {
        currentEntry.lines.push(line);
        currentEntry.endLine = i + 1;
      }
    } else if (currentSection && line.trim() !== "") {
      currentSection.preamble.push(line);
    } else if (!currentSection) {
      headerLines.push(line);
    }
  }
  flushEntry();

  if (sections.length === 0 || entryCount === 0) return null;
  return { header: headerLines.join("\n").trimEnd(), sections, entryCount };
}

/** 提取一条文本里最新日期（毫秒），无日期返回 0。 */
function latestDateMs(text) {
  let max = 0;
  for (const m of String(text).matchAll(DATE_RE)) {
    const ms = Date.parse(m[1]);
    if (Number.isFinite(ms) && ms > max) max = ms;
  }
  return max;
}

/** 给单条记忆打相关性分数。 */
function scoreEntry(raw, sectionTitle, changedPaths, now) {
  let score = 0;
  const lower = raw.toLowerCase();
  if (/\[pin\]/i.test(raw) || /核心|必读|索引|topics\//i.test(sectionTitle) || /topics\/[\w.-]+\.md/.test(raw)) {
    score += 10;
  }
  if (Array.isArray(changedPaths) && changedPaths.length > 0) {
    for (const p of changedPaths) {
      const norm = String(p).replace(/\\/g, "/").toLowerCase();
      if (!norm) continue;
      const base = basename(norm);
      const top = norm.split("/")[0];
      if (lower.includes(norm) || (base.length >= 4 && lower.includes(base)) || (top.length >= 3 && lower.includes(`${top}/`))) {
        score += 3;
        break;
      }
    }
  }
  if (/pitfall|坑|根因|挂人|convention|口径|约定|红线/i.test(raw)) score += 2;
  else if (/fact|实测|实证|环境/i.test(raw)) score += 1;

  const dMs = latestDateMs(raw);
  if (dMs > 0 && now - dMs <= 30 * 86400000) score += 1;
  return score;
}

/**
 * 注入相关性排序与裁剪：
 * - 未超 maxChars 原样返回；
 * - 超限时按 [pin]/topics 索引 > 路径亲和 > 类型 > 时效 选入条目，保留原分节顺序；
 * - 解析失败时回退按行截断；
 * - 被裁条目在尾部附索引提示。
 */
export function rankAndSelectMemory(markdown, { maxChars = DEFAULT_MAX_CHARS, changedPaths = [], now = Date.now(), memFile = "MEMORY.md" } = {}) {
  const mem = String(markdown ?? "").trim();
  if (!mem) return { text: "", truncated: false, droppedCount: 0, droppedTopics: [], fallback: false };
  if (mem.length <= maxChars) {
    return { text: mem, truncated: false, droppedCount: 0, droppedTopics: [], fallback: false };
  }

  const parsed = parseMemoryEntries(mem);
  if (!parsed) {
    const cut = mem.lastIndexOf("\n", maxChars);
    const body = mem.slice(0, cut > maxChars * 0.8 ? cut : maxChars);
    return {
      text: `${body}\n…（已截断，完整内容见 ${memFile}）`,
      truncated: true,
      droppedCount: 0,
      droppedTopics: [],
      fallback: true,
    };
  }

  const flat = [];
  parsed.sections.forEach((sec, sIdx) => {
    sec.entries.forEach((ent, eIdx) => {
      const raw = ent.lines.join("\n");
      flat.push({
        sIdx,
        eIdx,
        sectionTitle: sec.title,
        heading: sec.heading,
        raw,
        score: scoreEntry(raw, sec.title, changedPaths, now),
      });
    });
  });

  // 按分数降序，同分保留原文档顺序
  const ranked = [...flat].sort((a, b) => b.score - a.score || a.sIdx - b.sIdx || a.eIdx - b.eIdx);

  const footerReserve = 120;
  const budget = Math.max(200, maxChars - footerReserve);
  const headerPart = parsed.header ? `${parsed.header}\n` : "";
  let used = headerPart.length;
  const selected = new Set();
  const usedSections = new Set();

  for (const item of ranked) {
    const headingCost = usedSections.has(item.sIdx) ? 0 : item.heading.length + 2;
    const cost = headingCost + item.raw.length + 1;
    if (used + cost <= budget) {
      selected.add(item);
      usedSections.add(item.sIdx);
      used += cost;
    }
  }

  // 如果因为单条超长导致 0 条入选，回退按行截断
  if (selected.size === 0) {
    const cut = mem.lastIndexOf("\n", maxChars);
    const body = mem.slice(0, cut > maxChars * 0.8 ? cut : maxChars);
    return {
      text: `${body}\n…（已截断，完整内容见 ${memFile}）`,
      truncated: true,
      droppedCount: flat.length,
      droppedTopics: [...new Set(flat.map((x) => x.sectionTitle))],
      fallback: true,
    };
  }

  const dropped = flat.filter((x) => !selected.has(x));
  const droppedTopics = [...new Set(dropped.map((x) => x.sectionTitle))];

  const outLines = [];
  if (parsed.header) outLines.push(parsed.header);
  parsed.sections.forEach((sec, sIdx) => {
    const picked = flat.filter((x) => x.sIdx === sIdx && selected.has(x));
    if (picked.length === 0) return;
    outLines.push("", sec.heading);
    for (const p of picked) outLines.push(p.raw);
  });

  const topicNote = droppedTopics.length ? `（主题：${droppedTopics.slice(0, 3).join("、")}${droppedTopics.length > 3 ? "等" : ""}）` : "";
  outLines.push(`…（已按相关性裁剪，另有 ${dropped.length} 条未注入${topicNote}；可用 /memory-loop search 检索或查看 ${memFile}）`);

  return {
    text: outLines.join("\n").trim(),
    truncated: true,
    droppedCount: dropped.length,
    droppedTopics,
    fallback: false,
  };
}

/** 过滤示例/占位符/外部路径，只保留像「仓库内真实相对路径」的候选。 */
export function isRepoPathCandidate(raw, rootEntries) {
  if (typeof raw !== "string") return false;
  const p = raw.trim().replace(/\\/g, "/");
  if (!p || p.length > 200) return false;
  if (/[<>?*{}|"\s]/.test(p) || p.includes("…") || p.includes("...")) return false;
  if (p.startsWith("/") || p.startsWith("~") || p.startsWith("$") || /^[a-zA-Z]:/.test(p)) return false;
  if (/^https?:\/\//i.test(p)) return false;
  if (/(^|\/)(foo|bar|baz|example|sample|your-|xxx|path\/to)\b/i.test(p)) return false;
  if (!p.includes("/")) return false;
  const first = p.split("/")[0];
  if (first === "." || first === "..") return false;
  return rootEntries.has(first) || KNOWN_ROOT_DIRS.has(first);
}

/** 从 Markdown 正文中抽取反引号里的仓库相对路径（跳过围栏代码块）。 */
function extractBacktickPaths(text, rootEntries) {
  const found = new Set();
  let inFence = false;
  for (const line of String(text).split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    for (const m of line.matchAll(/`([^`\n]+)`/g)) {
      const candidate = m[1].trim().replace(/\/+$/, "");
      if (isRepoPathCandidate(candidate, rootEntries)) found.add(candidate);
    }
  }
  return [...found];
}

/** 确定性审计：断径 / 超限 / 积压 / 长寿未复核。 */
export function auditMemory(ctx, {
  maxChars = DEFAULT_MAX_CHARS,
  threshold = DEFAULT_DISTILL_THRESHOLD,
  maxAgeDays = DEFAULT_DISTILL_MAX_AGE_DAYS,
  staleDays = DEFAULT_STALE_DAYS,
  now = Date.now(),
} = {}) {
  const memFile = join(ctx.memoryDir, "MEMORY.md");
  const memExists = existsSync(memFile);
  const memText = memExists ? readFileSync(memFile, "utf-8") : "";
  const chars = memText.trim().length;
  const usageRatio = maxChars > 0 ? Number((chars / maxChars).toFixed(3)) : 0;
  const truncated = chars > maxChars;
  const nearLimit = usageRatio >= WARN_USAGE_RATIO;

  const inbox = listInbox(ctx);
  const ageDays = oldestPendingDays(inbox, now);
  const pendingOverThreshold = inbox.length >= threshold || ageDays >= maxAgeDays;

  const topics = listLayerFiles(ctx, "topics");
  const archive = listLayerFiles(ctx, "archive");

  const rootEntries = new Set();
  try {
    for (const n of readdirSync(ctx.root)) rootEntries.add(n);
  } catch {}

  const brokenPaths = [];
  const staleEntries = [];
  const scanFiles = [];
  if (memExists) scanFiles.push({ rel: "MEMORY.md", text: memText });
  for (const t of topics) {
    try {
      scanFiles.push({ rel: t.rel, text: readFileSync(t.abs, "utf-8") });
    } catch {}
  }

  for (const f of scanFiles) {
    for (const ref of extractBacktickPaths(f.text, rootEntries)) {
      if (!existsSync(join(ctx.root, ref))) {
        brokenPaths.push({ file: f.rel, ref });
      }
    }
    const lines = f.text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      if (!/^\s*[-*]\s+/.test(lines[i])) continue;
      const dMs = latestDateMs(lines[i]);
      if (dMs > 0) {
        const days = Math.floor((now - dMs) / 86400000);
        if (days > staleDays) {
          staleEntries.push({ file: f.rel, line: i + 1, ageDays: days, preview: lines[i].trim().slice(0, 100) });
        }
      }
    }
  }

  for (const rec of inbox) {
    for (const ref of rec.files ?? []) {
      if (isRepoPathCandidate(ref, rootEntries) && !existsSync(join(ctx.root, ref))) {
        brokenPaths.push({ file: `inbox/${rec.id}.json`, ref });
      }
    }
  }

  const warnings = [];
  if (truncated) warnings.push(`MEMORY.md 已超出注入上限（${chars}/${maxChars} 字符，${Math.round(usageRatio * 100)}%），将触发相关性裁剪`);
  else if (nearLimit) warnings.push(`MEMORY.md 接近注入上限（${chars}/${maxChars} 字符，${Math.round(usageRatio * 100)}% ≥ 80%）`);
  if (pendingOverThreshold) warnings.push(`收件箱待蒸馏积压：${inbox.length} 条（最旧 ${ageDays} 天）`);
  if (brokenPaths.length > 0) warnings.push(`发现 ${brokenPaths.length} 处引用路径已不存在（疑似过时）`);
  if (staleEntries.length > 0) warnings.push(`发现 ${staleEntries.length} 条超过 ${staleDays} 天未复核的条目`);

  return {
    ok: warnings.length === 0,
    warnings,
    memory: { exists: memExists, chars, maxChars, usageRatio, truncated, nearLimit },
    inbox: { pending: inbox.length, oldestPendingDays: ageDays, threshold, maxAgeDays, overThreshold: pendingOverThreshold },
    topics: { count: topics.length, files: topics.map((t) => t.rel) },
    archive: { count: archive.length, files: archive.map((a) => a.rel) },
    brokenPaths,
    staleEntries,
  };
}

/** 零依赖全文检索（支持空格分词 AND、topic 过滤、路径过滤、可选包含 archive）。 */
export function searchMemory(ctx, { query = "", topic = "", pathFilter = "", includeArchive = false } = {}) {
  const terms = String(query ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  const pathNorm = String(pathFilter ?? "").trim().replace(/\\/g, "/").toLowerCase();
  const topicNorm = String(topic ?? "").trim().replace(/\.md$/i, "").toLowerCase();

  const targets = [];
  const memFile = join(ctx.memoryDir, "MEMORY.md");
  if (!topicNorm && existsSync(memFile)) {
    targets.push({ rel: "MEMORY.md", abs: memFile, layer: "memory" });
  }
  for (const t of listLayerFiles(ctx, "topics")) {
    const slug = t.name.replace(/\.md$/i, "").toLowerCase();
    if (topicNorm && slug !== topicNorm) continue;
    targets.push({ rel: t.rel, abs: t.abs, layer: "topics" });
  }
  if (includeArchive && !topicNorm) {
    for (const a of listLayerFiles(ctx, "archive")) {
      targets.push({ rel: a.rel, abs: a.abs, layer: "archive" });
    }
  }

  const hits = [];
  for (const t of targets) {
    let text = "";
    try {
      text = readFileSync(t.abs, "utf-8");
    } catch {
      continue;
    }
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim()) continue;
      const lower = line.toLowerCase();
      if (terms.length > 0 && !terms.every((term) => lower.includes(term))) continue;
      if (pathNorm && !lower.includes(pathNorm)) continue;
      hits.push({ file: t.rel, line: i + 1, layer: t.layer, text: line.trim() });
    }
  }

  return { query: String(query ?? "").trim(), count: hits.length, hits };
}

/**
 * 软删归档（删除 = supersede/archive，非真删，永不自动 commit）：
 *   1. 先原子追加到 <memoryDir>/archive/YYYY-MM.md
 *   2. 再原子更新原活跃档移除该行
 */
export function archiveEntry(ctx, { match, from = "MEMORY.md", reason, replacedBy = "", now = Date.now() } = {}) {
  const mText = String(match ?? "").trim();
  const rText = String(reason ?? "").trim();
  if (!mText) return { error: "缺少 --match（要归档的条目关键词或原文片段）" };
  if (!rText) return { error: "缺少 --reason（软删归档必须说明淘汰或取代原因）" };

  const relFrom = String(from || "MEMORY.md").trim().replace(/\\/g, "/");
  if (relFrom.startsWith("/") || /^[a-zA-Z]:/.test(relFrom) || relFrom.split("/").includes("..")) {
    return { error: `非法的 --from 路径：${relFrom}` };
  }
  const srcAbs = resolve(ctx.memoryDir, relFrom);
  if (!srcAbs.startsWith(resolve(ctx.memoryDir))) {
    return { error: `来源文件超出 memoryDir：${relFrom}` };
  }
  if (!existsSync(srcAbs)) return { error: `找不到来源文件：${relFrom}` };

  const raw = readFileSync(srcAbs, "utf-8");
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  const lines = raw.split(/\r?\n/);
  const parsed = parseMemoryEntries(raw, { allowNoHeading: true });
  const allEntries = parsed ? parsed.sections.flatMap((s) => s.entries) : [];
  const matchedEntry = allEntries.find((e) => e.lines.join("\n").toLowerCase().includes(mText.toLowerCase()));
  if (!matchedEntry) return { error: `在 ${relFrom} 中未匹配到含「${mText}」的列表条目` };

  const startIdx = matchedEntry.startLine - 1;
  const endIdx = matchedEntry.endLine - 1;
  const removedBlock = lines.slice(startIdx, endIdx + 1);
  const removedLine = removedBlock.join("\n");
  const d = new Date(now);
  const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  const ymd = `${ym}-${String(d.getUTCDate()).padStart(2, "0")}`;
  const archiveRel = `archive/${ym}.md`;
  const archiveAbs = join(ctx.memoryDir, "archive", `${ym}.md`);
  const rep = replacedBy && String(replacedBy).trim() ? ` | replaced_by: ${String(replacedBy).trim()}` : "";
  const firstCleaned = removedBlock[0].replace(/^[-*]\s+/, "");
  const contLines = removedBlock.slice(1).map((l) => (l.startsWith("  ") ? l : `  ${l}`));
  const archiveLine = [
    `- [superseded ${ymd} | from: ${relFrom} | reason: ${rText}${rep}] ${firstCleaned}`,
    ...contLines,
  ].join("\n");

  try {
    // 第 1 步：先原子写归档文件
    const existingArchive = existsSync(archiveAbs)
      ? readFileSync(archiveAbs, "utf-8").replace(/\s*$/, "")
      : `# Memory Archive (${ym})`;
    writeTextAtomic(archiveAbs, `${existingArchive}\n${archiveLine}\n`);

    // 第 2 步：再原子更新原活跃档（整段移出，不留孤儿延续行）
    const remaining = [...lines.slice(0, startIdx), ...lines.slice(endIdx + 1)].join(eol);
    writeTextAtomic(srcAbs, remaining);

    return {
      archived: true,
      from: relFrom,
      archiveFile: archiveRel,
      removedLine: removedLine.trim(),
      removedLines: removedBlock.length,
      archiveLine,
    };
  } catch (e) {
    return { error: `归档失败：${String(e?.message ?? e)}` };
  }
}
