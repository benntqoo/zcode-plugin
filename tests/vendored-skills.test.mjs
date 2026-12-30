// vendored 上游 skill 的「零改动」守卫（skills/ 下来自 mattpocock/skills 与 Cocoon-AI/architecture-diagram-generator 两上游）。
//
// 根 AGENTS.md：skills/ 里的上游 skill 零改动，更新走机械 diff。这条规则此前没有任何机械守卫。
// 这里对三件事：
//
//   1. 文件集合与内容对 VENDORED.sha256 —— 多一个文件、少一个文件、改一个字节都红。
//      哈希按「CRLF 统一成 LF」后的内容算：本仓库没有 .gitattributes，换行符跟各机的 core.autocrlf 走，
//      按 working-tree 字节算会在别的机器上误报。
//   2. 对「没搬的那 16 条」的引用恰是已知清单。re-vendor 之后上游若新增了对没搬 skill 的依赖，这里先红，
//      逼人做决定：把它一起搬进来，还是记进来源说明的「已知悬空引用」。
//      只认四种写法（斜杠命令、反引号包住的名字、调 Skill 工具、「X skill」）—— implement、research
//      这些名字作普通英文单词到处都是，裸词匹配没有意义。
//   3. 拍平分桶之后没有断掉的相对链接。上游约定 skill 之间不互相链文件（靠调 Skill 工具），
//      这里验证它在本仓库里成立：相对链接只能指向同一个 skill 目录里确实存在的文件。
//
// 查的是仓库源（skills/ 是分发源，安装态的一致性由体检 F 面比对）。
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const SKILLS_DIR = join(ROOT, "skills");
const MANIFEST = join(ROOT, "docs", "upstream", "mattpocock-skills", "VENDORED.sha256");
const posix = (p) => p.split("\\").join("/");

const SKILLS = [
  "code-review", "codebase-design", "diagnosing-bugs", "domain-modeling", "grilling", "pr",
  "prototype", "research", "tdd", "wizard", "writing-for-agents",
];
const NOT_VENDORED = [
  "ask-matt", "grill-with-docs", "triage", "improve-codebase-architecture", "setup-matt-pocock-skills",
  "to-spec", "to-tickets", "implement", "implement-spec", "wayfinder", "retro",
  "grill-me", "handoff", "teach", "to-questionnaire", "wait-what",
];
/** 已知且有意保留的悬空引用：上游正文不改，代价记在 docs/upstream/mattpocock-skills/README.md 的「已知悬空引用」里。 */
const KNOWN_REFERENCES = { "code-review/SKILL.md": ["setup-matt-pocock-skills:slash"] };

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function sha256Lf(file) {
  return createHash("sha256").update(readFileSync(file, "utf8").replace(/\r\n/g, "\n"), "utf8").digest("hex");
}

function manifestRows() {
  return readFileSync(MANIFEST, "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))
    .map((line) => {
      const m = /^([0-9a-f]{64})  (.+)$/.exec(line);
      assert.ok(m, `VENDORED.sha256 里有一行不是「<sha256>  <路径>」：${line}`);
      return { sha: m[1], rel: m[2] };
    });
}

test("文件集合与内容对 VENDORED.sha256（不含宿主专用件，一个字节都不差）", () => {
  const rows = manifestRows();
  const listed = rows.map((r) => r.rel).sort();
  const actual = SKILLS.flatMap((name) => walk(join(SKILLS_DIR, name))).map((f) => posix(relative(ROOT, f)))
    .concat(posix(relative(ROOT, join(dirname(MANIFEST), "LICENSE")))).sort();
  assert.deepEqual(actual, listed, "磁盘上的文件与清单不一致 —— 多出来的要删，少掉的要从上游取回");
  assert.ok(!listed.some((r) => /(^|\/)agents\//.test(r) || /\.(yaml|toml)$/.test(r)), "夹带了宿主专用件");
  const broken = rows.filter((r) => sha256Lf(join(ROOT, r.rel)) !== r.sha).map((r) => r.rel);
  assert.deepEqual(broken, [], "这些文件与上游不一致 —— vendored 的 skill 零改动；确属有意的改动请改来源说明而不是正文");
});

test("恰好 11 个 skill，目录名与 SKILL.md 前言的 name 一致", () => {
  for (const name of SKILLS) {
    assert.ok(existsSync(join(SKILLS_DIR, name, "SKILL.md")), `skills/${name}/SKILL.md 不存在`);
    const m = /^---\r?\n[\s\S]*?^name:\s*(.+?)\s*$/m.exec(readFileSync(join(SKILLS_DIR, name, "SKILL.md"), "utf8"));
    assert.equal(m?.[1], name);
  }
});

test("对没搬的 16 条的引用恰是已知清单", () => {
  const hits = {};
  for (const name of SKILLS) {
    for (const file of walk(join(SKILLS_DIR, name))) {
      const rel = posix(relative(SKILLS_DIR, file));
      for (const line of readFileSync(file, "utf8").split("\n")) {
        for (const other of NOT_VENDORED) {
          const forms = [
            ["slash", new RegExp(`/${other}(?![\\w-])`)],
            ["backtick", new RegExp("`" + other + "`")],
            ["skilltool", new RegExp(`Skill tool with ["'\`]${other}["'\`]`)],
            ["skillword", new RegExp(`\\b${other}\\b skill\\b`)],
          ];
          for (const [kind, re] of forms) {
            if (!re.test(line)) continue;
            (hits[rel] ||= []).includes(`${other}:${kind}`) || hits[rel].push(`${other}:${kind}`);
          }
        }
      }
    }
  }
  for (const list of Object.values(hits)) list.sort();
  assert.deepEqual(hits, KNOWN_REFERENCES, "上游新增了对没搬 skill 的依赖：决定搬不搬，并同步来源说明与这里");
});

test("拍平分桶后没有断掉的相对链接（只能指向同一个 skill 目录里的文件）", () => {
  const broken = [];
  for (const name of SKILLS) {
    const skillDir = join(SKILLS_DIR, name);
    for (const file of walk(skillDir)) {
      // 围栏代码块里是给用户仓库举的例子（如 GLOSSARY-MAP.md 的样例链接），不是本仓库里的链接
      let fence = false;
      const prose = readFileSync(file, "utf8").split("\n").filter((line) => {
        if (/^\s*(```|~~~)/.test(line)) { fence = !fence; return false; }
        return !fence;
      }).join("\n");
      for (const m of prose.matchAll(/\]\((\.\.?\/[^)#\s]+)\)/g)) {
        const target = resolve(dirname(file), m[1]);
        const sameSkill = !relative(skillDir, target).startsWith("..");
        if (!sameSkill || !existsSync(target)) broken.push(`${posix(relative(ROOT, file))} -> ${m[1]}`);
      }
    }
  }
  assert.deepEqual(broken, [], "相对链接指到了别的 skill 目录或并不存在的文件");
});

const ARCH_MANIFEST = join(ROOT, "docs", "upstream", "architecture-diagram-generator", "VENDORED.sha256");

test("architecture-diagram 文件集合与内容对 VENDORED.sha256（零改动）", () => {
  const rows = readFileSync(ARCH_MANIFEST, "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))
    .map((line) => {
      const m = /^([0-9a-f]{64})  (.+)$/.exec(line);
      assert.ok(m, `architecture-diagram VENDORED.sha256 格式非法：${line}`);
      return { sha: m[1], rel: m[2] };
    });
  const listed = rows.map((r) => r.rel).sort();
  const actual = walk(join(SKILLS_DIR, "architecture-diagram")).map((f) => posix(relative(ROOT, f)))
    .concat(posix(relative(ROOT, join(dirname(ARCH_MANIFEST), "LICENSE")))).sort();
  assert.deepEqual(actual, listed, "architecture-diagram 磁盘文件与清单不一致");
  const broken = rows.filter((r) => sha256Lf(join(ROOT, r.rel)) !== r.sha).map((r) => r.rel);
  assert.deepEqual(broken, [], "architecture-diagram 与上游不一致 —— vendored skill 零改动");
});
