// skill 清单用量的估算 —— /skill-audit 的「清单用量」一项调用。
//
// 背景：ZCode 每轮把所有 skill 的「名字 + 描述」作为一份清单附件注入上下文。清单总长（字符）超过
// `skills.metadataBudget`（缺省 20000）时，整份降级成「只有名字和路径」—— 所有 skill 同时失去触发依据，
// 没有任何告警。记账方式读自宿主程序包（2026-11-30，buildSkillsContent / formatSkillLine）：
//
//   总长 = 表头 + 每条一行，以空格拼接
//   一行 = `- <限定名>: <description 与 when_to_use 拼接后截到 250> (file: <SKILL.md 绝对路径>)`
//   插件 skill 的限定名是 `插件名:skill名`，另带 ` (also loadable as <skill名>)` 后缀。文件路径计入。
//   name / description / when_to_use 的值两头是成对的引号时，宿主先剥掉再拼（NodeSkillAdapter 的 parseScalar，
//   2026-12-01 读自程序包）。
//
// 为什么是估算而不是实数：宿主不把拼好的清单写进日志（2026-11-30 查过，日志里没有任何清单或预算相关的行），
// 会话的 model-io 记录只存对话尾部。所以只能按公式自己算。能算准的是用户级、项目级、从市场安装的插件；
// 算不准的是应用自带的内置插件 —— 哪些内置插件启用中，磁盘上没有名单（插件注册表只记从市场安装的）。
// 内置部分按「应用自带且未被显式停用」计入，作为**上限**报出，并拿日志里的 skillRootCount 做自检。
//
// 只读，不写任何文件。`--lint` 按宿主的规格逐条体检 frontmatter：description 的字符数、顶层键、会不会被丢弃
// （规则同读自 NodeSkillAdapter）。

import { existsSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { normPath, resolveSkillTarget } from "../hooks/lib/project.mjs";

export const LISTING_HEADER = "The following skills are available for use with the Skill tool:";
export const LINE_CAP = 250;
export const DEFAULT_BUDGET = 20000;
const OFFICIAL = "zcode-plugins-official";

/**
 * SKILL.md 的平铺前言：`key: value`，多行用 `>`（折成一行）或 `|`（保留换行）。
 * 值原样返回（同宿主的 parseFlatYaml）；成对引号在取用时才剥，见 hostScalar。
 * 2026-12-01 更正：这里曾写「值两侧的引号宿主不去掉」，说反了 —— 源文件写 `description: "Use when…"` 的条目，
 * 真实清单里那一行没有引号。被截断的行因此多算了一个前引号，就是此前「与真值差 1 个字符」的来历。
 */
export function parseFrontmatter(text) {
  const m = String(text).replace(/^\uFEFF/, "").match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return {};
  const lines = m[1].split(/\r?\n/);
  const out = {};
  for (let i = 0; i < lines.length; i++) {
    const kv = lines[i].match(/^([A-Za-z][A-Za-z0-9_-]*)\s*:\s*(.*)$/);
    if (!kv) continue; // 缩进的子键、空行、 malformed 行：宿主同样跳过
    let value = kv[2];
    const marker = value.trim();
    if (/^[>|][+-]?$/.test(marker)) {
      const fold = marker[0] === ">";
      const buf = [];
      while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1])) buf.push(lines[++i].trim());
      value = buf.join(fold ? " " : "\n");
    }
    out[kv[1]] = value.trim();
  }
  return out;
}

/**
 * 宿主取 name / description / when_to_use 时的处理（NodeSkillAdapter 的 parseScalar）：先 trim，
 * 两头是同一对 `"` 或 `'` 就剥掉再 trim；空的当没有。清单的一行与 description 的上限都按处理后的值算。
 */
export function hostScalar(value) {
  if (value === undefined) return undefined;
  const t = String(value).trim();
  if (t.length === 0) return undefined;
  const paired = (q) => t[0] === q && t[t.length - 1] === q;
  return paired('"') || paired("'") ? t.slice(1, -1).trim() : t;
}

/** 宿主认的顶层键（NodeSkillAdapter）。多出来的键不丢技能，只让 `/skill <名>` 检查输出里的 safeToAutoLoad 变 no。 */
export const HOST_KEYS = ["name", "description", "when_to_use", "license", "metadata"];
/** description 的上限（字符，不是字节）。超过即整条丢弃，不是截断。 */
export const DESCRIPTION_MAX = 1024;

/** 一条 skill 按宿主规格的体检：description 的字符数、顶层键、会不会被丢弃及原因。 */
export function lintSkill(text) {
  const source = String(text).replace(/^\uFEFF/, "");
  const hasFrontmatter = /^---\r?\n[\s\S]*?\r?\n---/.test(source);
  const fm = parseFrontmatter(source);
  const keys = Object.keys(fm);
  const description = hostScalar(fm.description);
  const verdicts = [];
  if (!hasFrontmatter) verdicts.push("没有 frontmatter：名字取目录名、没有描述");
  else if (!hostScalar(fm.name)) verdicts.push("dropped: frontmatter 里没有 name");
  if (hasFrontmatter && description === undefined) verdicts.push("dropped: 没有 description");
  if (description !== undefined && description.length > DESCRIPTION_MAX) {
    verdicts.push(`dropped: description ${description.length} 字符，上限 ${DESCRIPTION_MAX}`);
  }
  const extra = keys.filter((k) => !HOST_KEYS.includes(k));
  if (extra.length) verdicts.push(`safeToAutoLoad 会是 no：多余的顶层键 ${extra.join(", ")}`);
  return { keys, descriptionChars: description?.length ?? 0, verdicts };
}

/** 清单里的一行。公式同宿主的 formatSkillLine。 */
export function listingLine({ name, plugin = "", description = "", whenToUse = "", file = "" }) {
  const qualified = plugin ? `${plugin}:${name}` : name;
  const text = whenToUse ? `${description} - ${whenToUse}` : description;
  const shown = text.length > LINE_CAP ? `${text.slice(0, LINE_CAP - 1)}...` : text;
  const alias = qualified !== name ? ` (also loadable as ${name})` : "";
  return `- ${qualified}: ${shown}${alias} (file: ${file})`;
}

/** 整份清单的长度：表头、一个空位、各行，以空格拼接。 */
export function listingLength(lines) {
  if (!lines.length) return 0;
  return LISTING_HEADER.length + 2 + lines.reduce((sum, line) => sum + line.length, 0) + (lines.length - 1);
}

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

function listDirs(dir) {
  try {
    return readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith("."));
  } catch {
    return [];
  }
}

/** 一个技能根下的全部 SKILL.md。见到带 SKILL.md 的目录就停 —— 技能自己的子目录里不再找。 */
export function skillFilesIn(dir, depth = 0) {
  if (!dir || !existsSync(dir) || depth > 4) return [];
  const own = join(dir, "SKILL.md");
  if (existsSync(own)) return [own];
  const out = [];
  for (const e of listDirs(dir)) {
    if (e.name === "node_modules") continue;
    out.push(...skillFilesIn(join(dir, e.name), depth + 1));
  }
  return out.sort();
}

/** 清单的 `skills` 字段：缺省看 `skills/` 目录；字符串或字符串数组是相对插件根的目录；内联对象不落盘。 */
export function pluginSkillDirs(manifest, pluginRoot) {
  const spec = manifest?.skills;
  if (spec == null) return existsSync(join(pluginRoot, "skills")) ? [join(pluginRoot, "skills")] : [];
  const list = typeof spec === "string" ? [spec] : Array.isArray(spec) ? spec.filter((s) => typeof s === "string") : [];
  return list.map((s) => resolve(pluginRoot, s));
}

function compareSemver(a, b) {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}

function localDate(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 宿主最近一次启动记录的「带 skill 的插件根」个数；找不到返回 null。 */
export function hostSkillRootCount(cli) {
  for (let day = 0; day < 3; day++) {
    const file = join(cli, "log", `zcode-${localDate(day)}.jsonl`);
    if (!existsSync(file)) continue;
    let found = null;
    for (const line of readFileSync(file, "utf8").split("\n")) {
      if (!line.includes('"bootstrap.app.startup.plugins.completed"')) continue;
      try {
        const count = JSON.parse(line).context?.skillRootCount;
        if (Number.isFinite(count)) found = count;
      } catch {
        // 坏行跳过
      }
    }
    if (found != null) return found;
  }
  return null;
}

export function defaultAppDir() {
  return process.env.ZCODE_WINDOWS_APP_INSTALL_DIR || "";
}

/**
 * 收集清单里的每一行。
 *
 * group：`user` 用户级 / `workspace` 项目级 / `plugin` 从市场安装的插件 / `builtin` 应用自带（上限）。
 * 前三组能算准，合起来是「可确定」部分；第四组按上限报。
 */
export function collectSkills({ home = homedir(), root = process.cwd(), appDir = defaultAppDir() } = {}) {
  const cli = join(home, ".zcode", "cli");
  const config = readJson(join(cli, "config.json")) ?? {};
  const declared = Number(config?.skills?.metadataBudget);
  const budget = Number.isFinite(declared) && declared > 0 ? declared : DEFAULT_BUDGET;
  const disabledSkills = new Set(
    Object.entries(config?.skills ?? {}).filter(([, v]) => v && v.enable === false).map(([k]) => normPath(k)),
  );
  const enabledPlugins = config?.plugins?.enabledPlugins ?? {};
  const suppressed = new Set(config?.plugins?.suppressedBuiltins ?? []);

  const entries = [];
  const notes = [];
  const seenFiles = new Set();
  const seenPlugins = new Set();
  const add = (group, file, plugin = "") => {
    const key = normPath(file);
    if (seenFiles.has(key) || disabledSkills.has(key)) return;
    const text = readFileSync(file, "utf8");
    const fm = parseFrontmatter(text);
    const name = hostScalar(fm.name) || basename(dirname(file));
    seenFiles.add(key);
    const line = listingLine({
      name,
      plugin,
      description: hostScalar(fm.description) ?? "",
      whenToUse: hostScalar(fm.when_to_use) ?? "",
      file,
    });
    entries.push({ group, plugin, name, file, chars: line.length, line, lint: lintSkill(text) });
  };
  const addPlugin = (group, pluginRoot, plugin) => {
    const dirs = pluginSkillDirs(readJson(join(pluginRoot, ".zcode-plugin", "plugin.json")), pluginRoot);
    if (!dirs.length) return false;
    for (const dir of dirs) for (const file of skillFilesIn(dir)) add(group, file, plugin);
    return true;
  };

  // 用户级在前：同名时用户级胜出（ZCode：first same-named skill wins，user scope has priority）。
  // 工作区落在用户目录里时（向上找不到项目标记，或标记就在 home），项目级与用户级是同一批目录 —— 不另计。
  const target = resolveSkillTarget(root);
  const bases = [[home, "user"]];
  if (target.isUserLevel) notes.push("工作区落在用户目录里，项目级与用户级是同一批目录，不另计");
  else bases.push([target.root, "workspace"]);
  for (const [base, group] of bases) {
    for (const rel of [".zcode/skills", ".agents/skills"]) {
      for (const file of skillFilesIn(join(base, rel))) add(group, file);
    }
  }
  const firstByName = new Map();
  for (const e of entries) {
    if (e.plugin) continue;
    const kept = firstByName.get(e.name);
    if (!kept) firstByName.set(e.name, e);
    else notes.push(`同名遮蔽：${e.name} 保留 ${kept.group} 的 ${kept.file}，不计 ${e.file}`);
  }

  let scriptSkillRoots = 0;
  for (const row of readJson(join(cli, "plugins", "installed_plugins.json"))?.plugins ?? []) {
    if (!row?.installPath || enabledPlugins[row.id] === false) continue;
    seenPlugins.add(row.name);
    if (addPlugin("plugin", row.installPath, row.name)) scriptSkillRoots += 1;
  }

  if (appDir && existsSync(appDir)) {
    const packages = join(appDir, "resources", "glm", "packages");
    const packageRoot = join(packages, "bundled-skills", "skills");
    const skip = (name) => seenPlugins.has(name) || enabledPlugins[`${name}@${OFFICIAL}`] === false || suppressed.has(name);
    for (const e of listDirs(packages)) {
      if (e.name === "bundled-skills") continue;
      const dir = join(packages, e.name);
      const manifest = readJson(join(dir, ".zcode-plugin", "plugin.json"));
      const name = manifest?.name ?? e.name.replace(/-plugin$/, "");
      if (skip(name)) continue;
      seenPlugins.add(name);
      if (!addPlugin("builtin", dir, name)) continue;
      scriptSkillRoots += 1;
      // 宿主加载的是缓存里的那一份，路径更长 —— 有缓存就按缓存路径算
      for (const entry of entries) {
        if (entry.plugin !== name || !manifest?.version) continue;
        const cached = join(cli, "plugins", "cache", OFFICIAL, name, manifest.version, relative(dir, entry.file));
        if (!existsSync(cached)) continue;
        const cachedText = readFileSync(cached, "utf8");
        const { description, when_to_use: whenToUse } = parseFrontmatter(cachedText);
        entry.file = cached;
        entry.line = listingLine({
          name: entry.name,
          plugin: name,
          description: hostScalar(description) ?? "",
          whenToUse: hostScalar(whenToUse) ?? "",
          file: cached,
        });
        entry.chars = entry.line.length;
        entry.lint = lintSkill(cachedText);
      }
    }
    for (const file of skillFilesIn(packageRoot)) add("builtin", file);
    // 显式启用、但既不在注册表也不在应用包里的官方插件：取缓存里最高的版本
    for (const [id, on] of Object.entries(enabledPlugins)) {
      const [name, market] = id.split("@");
      if (on !== true || market !== OFFICIAL || skip(name)) continue;
      const base = join(cli, "plugins", "cache", OFFICIAL, name);
      const versions = listDirs(base).map((v) => v.name).filter((v) => /^\d+\.\d+\.\d+$/.test(v)).sort(compareSemver);
      if (!versions.length) continue;
      seenPlugins.add(name);
      if (addPlugin("builtin", join(base, versions.at(-1)), name)) scriptSkillRoots += 1;
    }
  } else {
    notes.push("没找到应用安装目录：应用自带的 skill 未计入（用 --app-dir 指定）");
  }

  // 只在「同名出现过多于一次」的条目里判遮蔽；后加进来的内置 skill 没有插件名，但不在那张表里
  const shadowed = new Set(
    entries.filter((e) => !e.plugin && firstByName.has(e.name) && firstByName.get(e.name) !== e),
  );
  const kept = entries.filter((e) => !shadowed.has(e));
  const sum = (group) => {
    const rows = kept.filter((e) => e.group === group);
    return { count: rows.length, chars: rows.reduce((total, e) => total + e.chars, 0) };
  };
  const certainGroups = { user: sum("user"), workspace: sum("workspace"), plugin: sum("plugin") };
  const builtin = sum("builtin");
  const total = listingLength(kept.map((e) => e.line));
  return {
    budget,
    total,
    certain: {
      count: Object.values(certainGroups).reduce((n, g) => n + g.count, 0),
      chars: listingLength(kept.filter((e) => e.group !== "builtin").map((e) => e.line)),
      groups: certainGroups,
    },
    builtin,
    entries: kept,
    scriptSkillRoots,
    hostSkillRoots: hostSkillRootCount(cli),
    notes,
  };
}

/** 候选 skill 的边际成本：按它此刻所在的路径、以 `插件:名字` 的形态（给了 plugin 时）计一行多长。 */
export function costOf(dirs, plugin = "") {
  return dirs.map((dir) => {
    const file = join(resolve(dir), "SKILL.md");
    if (!existsSync(file)) throw new Error(`候选目录里没有 SKILL.md：${dir}`);
    const fm = parseFrontmatter(readFileSync(file, "utf8"));
    const name = hostScalar(fm.name) || basename(resolve(dir));
    const line = listingLine({
      name,
      plugin,
      description: hostScalar(fm.description) ?? "",
      whenToUse: hostScalar(fm.when_to_use) ?? "",
      file,
    });
    return { name, chars: line.length };
  });
}

const fmt = (n) => n.toLocaleString("en-US");

export function report(result, costs = []) {
  const headroom = result.budget - (result.total + costs.reduce((sum, c) => sum + c.chars, 0));
  const lines = [
    `skill 清单用量（估算）：${fmt(result.total)} / ${fmt(result.budget)} 字符（${Math.round((result.total / result.budget) * 100)}%）`,
    `  可确定：${result.certain.count} 条 ${fmt(result.certain.chars)} 字符（用户级 ${result.certain.groups.user.count} 条 · 项目级 ${result.certain.groups.workspace.count} 条 · 市场安装的插件 ${result.certain.groups.plugin.count} 条）`,
    `  应用自带：${result.builtin.count} 条 ${fmt(result.builtin.chars)} 字符 —— 上限：按「自带且未被显式停用」计入，可能含未启用的`,
  ];
  if (result.hostSkillRoots != null) {
    const diff = result.scriptSkillRoots - result.hostSkillRoots;
    lines.push(
      `  自检：宿主最近一次启动记录 ${result.hostSkillRoots} 个带 skill 的插件根，脚本计了 ${result.scriptSkillRoots} 个` +
        (diff > 0
          ? `（多出的 ${diff} 个是没启用的插件根，上面「应用自带」里因此多计了它们带的条目 —— 根数不等于条目数）`
          : diff < 0
            ? "（脚本少数了，清单偏小）"
            : "（一致）"),
    );
  } else {
    lines.push("  自检：日志里没找到宿主启动记录，应用自带的条数无法核对");
  }
  const top = [...result.entries].sort((a, b) => b.chars - a.chars).slice(0, 5);
  if (top.length) lines.push(`  最大的 ${top.length} 条：${top.map((e) => `${e.name}=${fmt(e.chars)}`).join(" · ")}`);
  for (const cost of costs) {
    lines.push(`  候选 ${cost.name}：+${fmt(cost.chars)} 字符`);
  }
  if (costs.length) {
    lines.push(
      headroom >= 0
        ? `  加入后约 ${fmt(result.total + costs.reduce((sum, c) => sum + c.chars, 0))} / ${fmt(result.budget)}，余 ${fmt(headroom)} 字符`
        : `  加入后超出预算 ${fmt(-headroom)} 字符 —— 整份清单会降级成只有名字`,
    );
  }
  for (const note of result.notes) lines.push(`  注：${note}`);
  return lines.join("\n");
}

/** `--lint` 的分级：会被宿主丢弃的（DROP）< 不丢但有提醒的（WARN）< 合规的（OK）。 */
const lintRank = (e) => (e.lint.verdicts.some((v) => v.startsWith("dropped")) ? 0 : e.lint.verdicts.length ? 1 : 2);

/** `--lint` 的输出：每条 skill 一行，按 DROP / WARN / OK 排。标记用 ASCII —— Bash 工具的输出按 GBK 解码时也认得出。 */
export function lintReport(result) {
  const rows = [...result.entries].sort(
    (a, b) => lintRank(a) - lintRank(b) || `${a.group}:${a.name}`.localeCompare(`${b.group}:${b.name}`),
  );
  const counts = [0, 0, 0];
  const lines = rows.map((e) => {
    const rank = lintRank(e);
    counts[rank] += 1;
    const where = e.plugin ? `${e.group}:${e.plugin}` : e.group;
    const keys = e.lint.keys.length ? e.lint.keys.join(",") : "-";
    return `[${["DROP", "WARN", "OK"][rank]}] ${where}:${e.name}\tdesc=${e.lint.descriptionChars} 字符\tkeys=${keys}\t${e.lint.verdicts.join("；") || "ok"}`;
  });
  lines.push(`合计 ${rows.length} 条：会被丢弃 ${counts[0]}，不丢但有提醒 ${counts[1]}，合规 ${counts[2]}`);
  return lines.join("\n");
}

/**
 * 命令行：`--root` `--home` `--app-dir` `--budget`（仅覆盖显示的预算）；`--cost <目录,…>` 估算候选的边际成本，
 * `--as <插件名>` 按插件 skill 计；`--lint` 逐条报 frontmatter 规格；`--json` 输出结构化结果（每条带 lint）。
 */
export function main(argv = process.argv.slice(2)) {
  const opts = { root: process.cwd(), home: homedir(), appDir: defaultAppDir(), cost: [], as: "", json: false, lint: false, budget: 0 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json") opts.json = true;
    else if (a === "--lint") opts.lint = true;
    else if (a === "--cost") opts.cost.push(...String(argv[++i] ?? "").split(",").filter(Boolean));
    else if (a === "--as") opts.as = String(argv[++i] ?? "");
    else if (a === "--root" || a === "--home" || a === "--app-dir" || a === "--budget") {
      const v = argv[++i];
      if (a === "--budget") opts.budget = Number(v);
      else if (v) opts[a === "--app-dir" ? "appDir" : a.slice(2)] = resolve(v);
    } else return { error: `未知参数：${a}` };
  }
  try {
    const result = collectSkills(opts);
    if (opts.budget > 0) result.budget = opts.budget;
    const costs = opts.cost.length ? costOf(opts.cost, opts.as) : [];
    if (opts.json) return { ...result, costs };
    if (opts.lint) return { text: lintReport(result) };
    return { text: report(result, costs) };
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
}

function isDirectEntry(argv1, metaUrl) {
  if (!argv1) return false;
  const real = (p) => {
    try { return realpathSync(p); } catch { return resolve(p); }
  };
  return real(argv1) === real(fileURLToPath(metaUrl));
}

if (isDirectEntry(process.argv[1], import.meta.url)) {
  const out = main();
  if (out.error) {
    console.error(out.error);
    process.exit(1);
  }
  console.log(out.text ?? JSON.stringify(out, null, 2));
}
