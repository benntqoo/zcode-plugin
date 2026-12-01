// skill 清单用量估算（plugins/skill-forge/scripts/skill-budget.mjs）。
//
// 守三件事：
//   1. 记账公式与宿主一致（buildSkillsContent / formatSkillLine，2026-11-30 读自程序包）：
//      250 是 description 与 when_to_use 的合计、文件路径计入、插件 skill 带别名后缀。
//   2. 发现范围：用户级、项目级、注册表里的插件算得准；应用自带的按上限计，显式停用的不计。
//   3. 同名遮蔽只作用于「出现过多于一次」的名字 —— 后加进来的内置 skill 不能被误删
//      （2026-11-30 踩过：应用内置的 dynamic-workflows 就是这样丢的，对照真值才发现）。
//
// 纯函数直接 import 仓库源（由体检 B 面的逐字节比对担保）；命令行入口经 pluginFile 取，
// 带 ACCEPT_INSTALLED=1 时跑在安装态上。
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { pluginFile } from "./support/plugin-file.mjs";
import {
  DEFAULT_BUDGET,
  DESCRIPTION_MAX,
  HOST_KEYS,
  LINE_CAP,
  LISTING_HEADER,
  collectSkills,
  costOf,
  hostScalar,
  lintReport,
  lintSkill,
  listingLength,
  listingLine,
  main,
  parseFrontmatter,
} from "../plugins/skill-forge/scripts/skill-budget.mjs";

const SCRIPT = pluginFile(import.meta.url, "../plugins/skill-forge/scripts/skill-budget.mjs");

// ---- 临时目录：用例删一遍，退出时再兜底清一遍（做法同 tests/stop-skill-nudge.test.mjs）----
// 夹具构造函数在注册清理之前就可能抛错，只靠 t.after 会留下目录（2026-12-01：首跑 ENOENT 那次漏了两个）。
const MADE = [];
function tmp(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  MADE.push(dir);
  return dir;
}
process.on("exit", () => {
  for (const dir of MADE) rmSync(dir, { recursive: true, force: true });
});

function write(file, content) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
}

const skill = (name, description, extra = "") => `---\nname: ${name}\ndescription: ${description}\n${extra}---\n\n正文\n`;

/**
 * 一套完整的夹具：用户级两条（一条描述超 250）、项目级两条同名（用户级应胜出）加一条被配置停用、
 * 注册表里两个插件（一个被停用）、应用自带两个插件（一个走缓存路径）加一条内置 skill、
 * 一个只在缓存里的显式启用插件（两个版本，高的那个才带 skill）。
 */
function fixture() {
  const base = tmp("skill-budget-");
  const home = join(base, "home");
  const root = join(base, "repo");
  const appDir = join(base, "app");
  const cli = join(home, ".zcode", "cli");
  const cache = join(cli, "plugins", "cache");
  mkdirSync(join(root, ".git"), { recursive: true });

  const alphaUser = join(home, ".zcode", "skills", "alpha", "SKILL.md");
  write(alphaUser, skill("alpha", "A".repeat(300)));
  write(join(home, ".agents", "skills", "beta", "SKILL.md"), skill("beta", "b", "when_to_use: when b\n"));
  write(join(root, ".zcode", "skills", "gamma", "SKILL.md"), skill("gamma", "g"));
  write(join(root, ".agents", "skills", "alpha", "SKILL.md"), skill("alpha", "shadowed copy"));
  const offFile = join(root, ".zcode", "skills", "off", "SKILL.md");
  write(offFile, skill("off", "disabled by config"));

  const one = join(cache, "mkt", "one", "1.0.0");
  write(join(one, ".zcode-plugin", "plugin.json"), JSON.stringify({ name: "one", version: "1.0.0", skills: "./skills" }));
  const s1 = join(one, "skills", "s1", "SKILL.md");
  write(s1, skill("s1", "x"));
  const two = join(cache, "mkt", "two", "1.0.0");
  write(join(two, ".zcode-plugin", "plugin.json"), JSON.stringify({ name: "two", version: "1.0.0" }));
  write(join(two, "skills", "s2", "SKILL.md"), skill("s2", "y"));
  write(
    join(cli, "plugins", "installed_plugins.json"),
    JSON.stringify({ plugins: [
      { id: "one@mkt", name: "one", installPath: one },
      { id: "two@mkt", name: "two", installPath: two },
    ] }),
  );

  const packages = join(appDir, "resources", "glm", "packages");
  const bee = join(packages, "bee-plugin");
  write(join(bee, ".zcode-plugin", "plugin.json"), JSON.stringify({ name: "bee", version: "0.2.0" }));
  write(join(bee, "skills", "bs", "SKILL.md"), skill("bs", "z"));
  const beeCached = join(cache, "zcode-plugins-official", "bee", "0.2.0", "skills", "bs", "SKILL.md");
  write(beeCached, skill("bs", "z"));
  const cee = join(packages, "cee-plugin");
  write(join(cee, ".zcode-plugin", "plugin.json"), JSON.stringify({ name: "cee", version: "0.1.0", skills: "./payload/skills" }));
  const cs = join(cee, "payload", "skills", "cs", "SKILL.md");
  write(cs, skill("cs", "w"));
  const bundled = join(packages, "bundled-skills", "skills", "bundled", "SKILL.md");
  write(bundled, skill("bundled", "bundled skill"));

  const deeLow = join(cache, "zcode-plugins-official", "dee", "1.2.0");
  write(join(deeLow, ".zcode-plugin", "plugin.json"), JSON.stringify({ name: "dee", version: "1.2.0" }));
  const deeHigh = join(cache, "zcode-plugins-official", "dee", "1.10.0");
  write(join(deeHigh, ".zcode-plugin", "plugin.json"), JSON.stringify({ name: "dee", version: "1.10.0" }));
  const ds = join(deeHigh, "skills", "ds", "SKILL.md");
  write(ds, skill("ds", "v"));

  write(
    join(cli, "config.json"),
    JSON.stringify({
      skills: { metadataBudget: 5000, [offFile]: { enable: false } },
      plugins: { enabledPlugins: { "two@mkt": false, "dee@zcode-plugins-official": true } },
    }),
  );
  return { base, home, root, appDir, cli, paths: { alphaUser, s1, beeCached, cs, bundled, ds } };
}

function writeStartupLog(cli, skillRootCount) {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const file = join(cli, "log", `zcode-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.jsonl`);
  write(file, JSON.stringify({ event: "other" }) + "\n" + JSON.stringify({
    event: "bootstrap.app.startup.plugins.completed",
    context: { skillRootCount, pluginCount: 9 },
  }) + "\n");
}

test("一行：250 是 description 与 when_to_use 的合计，路径计入，插件 skill 带别名后缀", () => {
  const file = join("C:", "x", "SKILL.md");
  assert.equal(
    listingLine({ name: "a", description: "d", whenToUse: "w", file }),
    `- a: d - w (file: ${file})`,
  );
  const long = listingLine({ name: "a", description: "x".repeat(400), file });
  assert.equal(long, `- a: ${"x".repeat(LINE_CAP - 1)}... (file: ${file})`);
  assert.equal(
    listingLine({ name: "s", plugin: "p", description: "d", file }),
    `- p:s: d (also loadable as s) (file: ${file})`,
  );
});

test("整份清单：表头、一个空位、各行以空格拼接；没有行时为 0", () => {
  assert.equal(listingLength([]), 0);
  assert.equal(listingLength(["ab", "cde"]), LISTING_HEADER.length + 2 + 2 + 1 + 3);
});

test("前言：平铺键、> 折成一行、| 保留换行、引号不去、缩进子键忽略", () => {
  const fm = parseFrontmatter(
    "\uFEFF---\r\nname: n\r\ndescription: \"quoted: value\"\r\nwhen_to_use: >\r\n  first\r\n  second\r\nmetadata:\r\n  author: agent\r\nnote: |\r\n  a\r\n  b\r\n---\r\n正文",
  );
  assert.equal(fm.name, "n");
  assert.equal(fm.description, '"quoted: value"');
  assert.equal(fm.when_to_use, "first second");
  assert.equal(fm.note, "a\nb");
  assert.equal(fm.metadata, "");
  assert.equal(fm.author, undefined);
  assert.deepEqual(parseFrontmatter("no frontmatter"), {});
});

test("发现范围：三组算得准，应用自带按上限计，停用的不计", (t) => {
  const fx = fixture();
  t.after(() => rmSync(fx.base, { recursive: true, force: true }));
  writeStartupLog(fx.cli, 3);
  const r = collectSkills({ home: fx.home, root: fx.root, appDir: fx.appDir });

  const byName = Object.fromEntries(r.entries.map((e) => [`${e.plugin}:${e.name}`, e]));
  assert.deepEqual(
    r.entries.map((e) => `${e.group}:${e.plugin}:${e.name}`),
    [
      "user::alpha", "user::beta", "workspace::gamma",
      "plugin:one:s1",
      "builtin:bee:bs", "builtin:cee:cs", "builtin::bundled", "builtin:dee:ds",
    ],
  );
  assert.equal(byName[":alpha"].file, fx.paths.alphaUser, "同名时用户级胜出");
  assert.ok(r.notes.some((n) => n.includes("同名遮蔽") && n.includes("alpha")));
  assert.equal(byName["one:s1"].file, fx.paths.s1);
  assert.equal(byName["bee:bs"].file, fx.paths.beeCached, "缓存里有就按缓存路径算 —— 宿主加载的是那一份");
  assert.equal(byName["dee:ds"].file, fx.paths.ds, "缓存里的插件取最高的版本号（1.10.0 高于 1.2.0）");
  assert.equal(byName[":bundled"].plugin, "", "应用内置的 skill 没有插件名，也不能被同名遮蔽误删");

  assert.equal(r.budget, 5000, "预算读 config.json 的 skills.metadataBudget");
  assert.equal(r.certain.count, 4);
  assert.equal(r.certain.groups.user.count, 2);
  assert.equal(r.certain.groups.workspace.count, 1);
  assert.equal(r.certain.groups.plugin.count, 1);
  assert.equal(r.builtin.count, 4);
  assert.equal(r.certain.chars, listingLength(r.entries.filter((e) => e.group !== "builtin").map(e => e.line)));
  assert.equal(r.total, listingLength(r.entries.map((e) => e.line)));
  assert.equal(r.total - r.certain.chars - r.builtin.chars, r.builtin.count, "两组各自成清单，差额恰是组间分隔符");
  assert.equal(r.scriptSkillRoots, 4, "注册表 one + 应用自带 bee、cee + 缓存里的 dee");
  assert.equal(r.hostSkillRoots, 3, "取日志里最后一条启动记录");

  const alpha = byName[":alpha"];
  assert.equal(
    alpha.line,
    `- alpha: ${"A".repeat(LINE_CAP - 1)}... (file: ${fx.paths.alphaUser})`,
  );
  assert.equal(alpha.chars, alpha.line.length);
});

test("没有配置与日志时用缺省预算，自检项为空而不是报错", (t) => {
  const base = tmp("skill-budget-empty-");
  t.after(() => rmSync(base, { recursive: true, force: true }));
  // 工作区放在（假的）用户目录之下，向上撞到它的 .zcode：项目级与用户级是同一批目录，不另计。
  // 假 home 要给两遍 —— 参数管扫哪里，环境变量管「落点是否与用户级重合」的判定（脚本里读的是 homedir()）。
  // 此前只给参数，靠真实临时目录的位置凑巧成立：Windows 的临时目录在用户目录之下，向上撞得到真的 home；
  // CI 的 /tmp 不在，那条备注就不出现（2026-12-01：main 上的 CI 因此红了，本机把 TEMP 指到用户目录外可复现）。
  // 走命令行入口，环境变量只作用于子进程。--app-dir 要指向一个不存在的目录：空字符串会被当成「没给」而取默认值。
  const home = join(base, "home");
  mkdirSync(join(home, ".zcode"), { recursive: true });
  write(join(home, ".agents", "skills", "decoy", "SKILL.md"), skill("decoy", "d"));
  const out = spawnSync(
    process.execPath,
    [SCRIPT, "--home", home, "--root", join(home, "ws"), "--app-dir", join(base, "no-app"), "--json"],
    { encoding: "utf-8", env: { ...process.env, HOME: home, USERPROFILE: home } },
  );
  assert.equal(out.status, 0, out.stderr);
  const r = JSON.parse(out.stdout);
  assert.equal(r.budget, DEFAULT_BUDGET);
  assert.equal(r.hostSkillRoots, null);
  assert.deepEqual(
    r.entries.map((e) => `${e.group}:${e.name}`),
    ["user:decoy"],
    "落在用户目录里的工作区不另计项目级：用户级的那条只算一次",
  );
  assert.equal(r.total, listingLength(r.entries.map((e) => e.line)));
  assert.deepEqual(r.notes, [
    "工作区落在用户目录里，项目级与用户级是同一批目录，不另计",
    "没找到应用安装目录：应用自带的 skill 未计入（用 --app-dir 指定）",
  ]);
});

test("命令行：--json 出结构化结果；--cost 报边际成本；目录里没有 SKILL.md 或参数未知时非零退出", (t) => {
  const fx = fixture();
  t.after(() => rmSync(fx.base, { recursive: true, force: true }));
  const run = (args) =>
    spawnSync(process.execPath, [SCRIPT, "--home", fx.home, "--root", fx.root, "--app-dir", fx.appDir, ...args], {
      encoding: "utf-8",
    });

  const json = run(["--json"]);
  assert.equal(json.status, 0, json.stderr);
  const parsed = JSON.parse(json.stdout);
  assert.equal(parsed.entries.length, 8);
  assert.equal(parsed.budget, 5000);

  const text = run(["--cost", join(fx.root, ".zcode", "skills", "gamma"), "--as", "plug"]).stdout;
  assert.match(text, /skill 清单用量（估算）：[\d,]+ \/ 5,000 字符/);
  assert.match(text, /可确定：4 条/);
  assert.match(text, /候选 gamma：\+[\d,]+ 字符/);

  const missing = run(["--cost", join(fx.base, "nowhere")]);
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /候选目录里没有 SKILL\.md/);
  assert.match(main(["--bogus"]).error, /未知参数/);
});

test("hostScalar：成对的引号剥掉、不成对保留、空的当没有（同宿主的 parseScalar）", () => {
  assert.equal(hostScalar('  "Use when …"  '), "Use when …");
  assert.equal(hostScalar("'single'"), "single");
  assert.equal(hostScalar('"starts only'), '"starts only');
  assert.equal(hostScalar('ends only"'), 'ends only"');
  assert.equal(hostScalar("   "), undefined);
  assert.equal(hostScalar(undefined), undefined);
  assert.deepEqual(HOST_KEYS, ["name", "description", "when_to_use", "license", "metadata"], "宿主认五个顶层键，license 在内");
  assert.equal(DESCRIPTION_MAX, 1024);
});

// 2026-12-01：源文件写 `description: "Use when…"` 的条目，真实清单里那一行没有引号 —— 宿主取值时剥掉成对引号。
// 此前脚本按原值算，被截断的行多算一个前引号。
test("清单的一行与候选估价都按剥掉引号之后的值算", (t) => {
  const base = tmp("skill-budget-quote-");
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const home = join(base, "home");
  const root = join(base, "repo");
  mkdirSync(join(root, ".git"), { recursive: true });
  const dir = join(home, ".agents", "skills", "q");
  write(join(dir, "SKILL.md"), '---\nname: "q"\ndescription: "quoted desc"\nwhen_to_use: \'when q\'\n---\n\n正文\n');
  const r = collectSkills({ home, root, appDir: "" });
  const q = r.entries.find((e) => e.name === "q");
  assert.equal(q.line, `- q: quoted desc - when q (file: ${join(dir, "SKILL.md")})`);
  assert.equal(q.chars, q.line.length);
  assert.deepEqual(costOf([dir]), [{ name: "q", chars: q.chars }]);
});

test("lint：按宿主的规格报字符数、多余的顶层键、会不会被丢弃；--lint 把会丢的排在最前", (t) => {
  const base = tmp("skill-budget-lint-");
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const home = join(base, "home");
  const root = join(base, "repo");
  const appDir = join(base, "no-app");
  mkdirSync(join(root, ".git"), { recursive: true });
  const skills = join(root, ".zcode", "skills");
  write(join(skills, "fine", "SKILL.md"), '---\nname: fine\ndescription: "ok"\nlicense: MIT\n---\n正文\n');
  write(
    join(skills, "extra", "SKILL.md"),
    "---\nname: extra\ndescription: has author\nauthor: someone\nmetadata:\n  version: 1\n---\n正文\n",
  );
  write(join(skills, "long", "SKILL.md"), `---\nname: long\ndescription: ${"x".repeat(DESCRIPTION_MAX + 1)}\n---\n正文\n`);
  write(join(skills, "noname", "SKILL.md"), "---\ndescription: no name here\n---\n正文\n");
  const read = (name) => readFileSync(join(skills, name, "SKILL.md"), "utf8");

  assert.deepEqual(
    lintSkill(read("fine")),
    { keys: ["name", "description", "license"], descriptionChars: 2, verdicts: [] },
    "license 是宿主认的键；字符数按剥掉引号之后的值算",
  );
  assert.deepEqual(lintSkill(read("extra")).verdicts, ["safeToAutoLoad 会是 no：多余的顶层键 author"], "缩进的子键不算顶层键");
  assert.deepEqual(lintSkill(read("long")).verdicts, [`dropped: description ${DESCRIPTION_MAX + 1} 字符，上限 ${DESCRIPTION_MAX}`]);
  assert.deepEqual(lintSkill(read("noname")).verdicts, ["dropped: frontmatter 里没有 name"]);
  assert.deepEqual(lintSkill("---\nname: bare\n---\n正文\n").verdicts, ["dropped: 没有 description"]);
  assert.match(lintSkill("正文而已").verdicts[0], /没有 frontmatter/);

  const text = lintReport(collectSkills({ home, root, appDir }));
  const order = text.split("\n").map((line) => line.match(/\] \S+:(\S+)\t/)?.[1]).filter(Boolean);
  assert.deepEqual(order, ["long", "noname", "extra", "fine"], "DROP 在前，其次 WARN，最后 OK");
  assert.match(text, /^合计 4 条：会被丢弃 2，不丢但有提醒 1，合规 1$/m);

  const cli = (args) => spawnSync(process.execPath, [SCRIPT, "--home", home, "--root", root, "--app-dir", appDir, ...args], { encoding: "utf-8" });
  const lint = cli(["--lint"]);
  assert.equal(lint.status, 0, lint.stderr);
  assert.equal(lint.stdout.trimEnd(), text, "命令行的 --lint 与 lintReport 逐字相同");
  const json = JSON.parse(cli(["--json"]).stdout);
  assert.match(json.entries.find((e) => e.name === "long").lint.verdicts[0], /^dropped: description 1025/);
});
