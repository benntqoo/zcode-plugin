// memory-loop P0+P1 单元测试（含审查 D1/D2/D3、S7 与复审 R1/R2 补强）：
// 蒸馏门槛预警 / 截断告警 / audit 断径过滤 / supersedes & confidence /
// 注入相关性排序（具鉴别力）与回退 / search / archive 多行软删原子性与 replaced_by /
// writeMemoryAtomic / view 单档 HTML 与 XSS 转义 / R1 出货页面脚本在 Bash 与 PowerShell 真跑防注入 /
// R2 findGitBash 多来源探测 + t.skip + pluginFile + healthcheck --ci 含 M 面接线守卫
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { pluginFile } from "./support/plugin-file.mjs";
import { addFact, listInbox, normalizeFact } from "../plugins/memory-loop/hooks/lib/store.mjs";
import {
  DISTILL_SUMMARY_MAX_CHARS,
  archiveEntry,
  auditMemory,
  formatInboxHint,
  isRepoPathCandidate,
  rankAndSelectMemory,
  searchMemory,
  writeMemoryAtomic,
} from "../plugins/memory-loop/hooks/lib/memory-ops.mjs";
import { generateViewerHtml, safeEmbedJson } from "../plugins/memory-loop/hooks/lib/viewer.mjs";
import { main, resolveProject } from "../plugins/memory-loop/hooks/lib/project.mjs";
import { checkMemoryAudit } from "../scripts/healthcheck.mjs";

const REPO_ROOT = fileURLToPath(new URL("../", import.meta.url));
const PROJECT_CLI = pluginFile(import.meta.url, "../plugins/memory-loop/hooks/lib/project.mjs");
const SKILL_BUDGET_CLI = pluginFile(import.meta.url, "../plugins/skill-forge/scripts/skill-budget.mjs");

function withRepo(files, fn) {
  const root = mkdtempSync(join(tmpdir(), "memloop-p0p1-"));
  mkdirSync(join(root, ".git"), { recursive: true });
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(root, rel);
    mkdirSync(join(abs, ".."), { recursive: true });
    writeFileSync(abs, content, "utf-8");
  }
  try {
    return fn(root, resolveProject(root));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

/** 多来源探测 Git Bash，不再写死单一 C 盘路径。找不到返回 null（调用方必须 t.skip）。 */
function findGitBash() {
  if (process.platform !== "win32") return "bash";
  const candidates = [];
  if (process.env.EXEPATH) {
    candidates.push(join(process.env.EXEPATH, "bin", "bash.exe"), join(process.env.EXEPATH, "usr", "bin", "bash.exe"));
  }
  if (process.env.SHELL && /bash(\.exe)?$/i.test(process.env.SHELL)) candidates.push(process.env.SHELL);
  try {
    const ge = spawnSync("git", ["--exec-path"], { encoding: "utf-8", timeout: 2000 });
    if (ge.status === 0 && ge.stdout.trim()) {
      const gitRoot = dirname(dirname(dirname(ge.stdout.trim())));
      candidates.push(join(gitRoot, "bin", "bash.exe"), join(gitRoot, "usr", "bin", "bash.exe"));
    }
  } catch {}
  try {
    const wh = spawnSync("where.exe", ["bash"], { encoding: "utf-8", timeout: 2000 });
    if (wh.status === 0 && wh.stdout) {
      for (const line of wh.stdout.split(/\r?\n/)) {
        const p = line.trim();
        if (p && !/System32\\bash\.exe$/i.test(p)) candidates.push(p);
      }
    }
  } catch {}
  candidates.push("C:/Program Files/Git/bin/bash.exe", "C:/Program Files/Git/usr/bin/bash.exe", "D:/Env/Git/bin/bash.exe");
  return candidates.find((p) => p && existsSync(p)) ?? null;
}

/** 抽出生成的 HTML 内联脚本并在替身 DOM 中运行，直接读取页面按钮实际产生的复制指令（守住出货路径）。 */
function evalViewerInDom(html) {
  const dataM = /<script id="memory-data" type="application\/json">([\s\S]*?)<\/script>/.exec(html);
  const codeM = /<script>([\s\S]*?)<\/script>\s*<\/body>/.exec(html);
  assert.ok(dataM && codeM, "viewer HTML 缺少内嵌数据或脚本");
  const els = new Map();
  const makeEl = (id, val = "") => {
    const handlers = {};
    const el = {
      id,
      value: val,
      textContent: "",
      innerHTML: "",
      dataset: {},
      addEventListener(ev, fn) { (handlers[ev] ||= []).push(fn); },
      dispatch(ev) { for (const fn of handlers[ev] ?? []) fn(); },
      querySelectorAll() { return []; },
    };
    els.set(id, el);
    return el;
  };
  makeEl("memory-data").textContent = dataM[1];
  makeEl("subtitle");
  makeEl("dashboard");
  makeEl("q", "");
  makeEl("layer", "all");
  makeEl("type", "all");
  makeEl("health", "all");
  makeEl("cmd-shell", "bash");
  makeEl("cmd-type", "pitfall");
  makeEl("cmd-conf", "");
  makeEl("cmd-ev", "");
  makeEl("cmd-sup", "");
  makeEl("cmd-fact", "");
  makeEl("copy-add");
  makeEl("cmd-preview");
  const listEl = makeEl("list");
  let archButtons = [];
  listEl.querySelectorAll = (sel) => {
    if (sel !== ".copy-arch") return [];
    archButtons = [];
    for (const m of listEl.innerHTML.matchAll(/data-id="([^"]+)"/g)) {
      const btn = makeEl(`arch-${archButtons.length}`);
      btn.dataset = { id: m[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">") };
      archButtons.push(btn);
    }
    return archButtons;
  };
  const ctx = {
    document: { getElementById: (id) => els.get(id) ?? makeEl(id) },
    navigator: {},
  };
  vm.runInNewContext(codeM[1], ctx);
  return {
    els,
    getArchButtons: () => archButtons,
    getAddCmd(shell, { type = "pitfall", fact, evidence = "", supersedes = "", confidence = "" }) {
      els.get("cmd-shell").value = shell;
      els.get("cmd-type").value = type;
      els.get("cmd-fact").value = fact;
      els.get("cmd-ev").value = evidence;
      els.get("cmd-sup").value = supersedes;
      els.get("cmd-conf").value = confidence;
      els.get("copy-add").dispatch("click");
      return els.get("cmd-preview").textContent;
    },
    getArchiveCmd(shell, btnIndex = 0) {
      els.get("cmd-shell").value = shell;
      archButtons[btnIndex].dispatch("click");
      return els.get("cmd-preview").textContent;
    },
  };
}

/** 用 UTF-16LE -EncodedCommand 交给 PowerShell 5.1 执行多行 here-string 指令（等价于粘贴进终端）。 */
function runPwsh(script, cwd) {
  const b64 = Buffer.from(script, "utf16le").toString("base64");
  return spawnSync("powershell.exe", ["-NoProfile", "-EncodedCommand", b64], { cwd, encoding: "utf-8" });
}

test("store：supersedes 与 confidence 可选字段校验及重复写入补齐", () => {
  assert.match(normalizeFact({ type: "fact", fact: "x", confidence: "ultra" }).error, /未知信心等级/);
  assert.match(normalizeFact({ type: "fact", fact: "x", supersedes: "s".repeat(301) }).error, /supersedes 超过上限/);
  const ok = normalizeFact({ type: "pitfall", fact: "新结论", confidence: "Medium", supersedes: "旧结论" });
  assert.equal(ok.error, undefined);
  assert.equal(ok.record.confidence, "medium");
  assert.equal(ok.record.supersedes, "旧结论");

  withRepo({}, (_root, ctx) => {
    addFact(ctx, { type: "pitfall", fact: "坑 X" });
    const filled = addFact(ctx, { type: "pitfall", fact: "坑 X", confidence: "low", supersedes: "旧坑" });
    assert.equal(filled.duplicate, true);
    assert.equal(filled.added, true);
    const rec = listInbox(ctx)[0];
    assert.equal(rec.confidence, "low");
    assert.equal(rec.supersedes, "旧坑");
  });
});

test("蒸馏门槛预警：未达门槛温和提示；达条数或天数门槛升级预警、摘要 ≤800 且不含 $ML 占位", () => {
  const now = Date.parse("2026-12-30T12:00:00Z");
  const few = [{ id: "1", ts: "2026-12-29T00:00:00Z", type: "fact", fact: "普通事实" }];
  const mild = formatInboxHint(few, { memoryDir: "/tmp/m", threshold: 5, maxAgeDays: 14, now });
  assert.match(mild, /收件箱有 1 条待蒸馏/);
  assert.doesNotMatch(mild, /预警/);

  const old = [{ id: "1", ts: "2026-12-01T00:00:00Z", type: "pitfall", fact: "很久以前", supersedes: "旧说法" }];
  const ageWarn = formatInboxHint(old, { memoryDir: "/tmp/m", threshold: 5, maxAgeDays: 14, now });
  assert.match(ageWarn, /收件箱有 1 条待蒸馏预警/);
  assert.match(ageWarn, /--dry-run/);
  assert.match(ageWarn, /supersedes: 旧说法/);

  const many = Array.from({ length: 20 }, (_, i) => ({
    id: String(i),
    ts: "2026-12-30T00:00:00Z",
    type: "fact",
    fact: `第 ${i} 条很长的事实内容 ${"A".repeat(90)}`,
  }));
  const countWarn = formatInboxHint(many, { memoryDir: "/tmp/m", threshold: 5, maxAgeDays: 14, now });
  assert.match(countWarn, /已达 20\/5 条门槛/);
  assert.match(countWarn, /另有 \d+ 条候选/);
  assert.doesNotMatch(countWarn, /\$ML/);
  const body = countWarn.slice(countWarn.indexOf("\n") + 1).replace(/\n…另有[\s\S]*$/, "");
  assert.ok(body.length <= DISTILL_SUMMARY_MAX_CHARS + 5, `摘要超长：${body.length}`);
});

test("status 截断告警与 audit 断径过滤（过滤示例路径、检出真实断径与超期条目）", () => {
  const mem = [
    "<!-- memory-loop -->",
    "# 项目记忆",
    "## 本机环境",
    "- **真实存在路径**（2026-12-20）：见 `src/real.mjs`。",
    "- **真实断径**（2026-12-20）：见 `src/deleted.mjs`。",
    "- **示例占位符不误报**（2026-12-20）：`<repo>/foo/bar.ts`、`~/local/path`、`https://example.com/a/b`、`foo/bar.js`。",
    "- **超期旧条目**（2025-01-01）：很久以前的环境事实。",
    "```bash",
    "cat src/in-code-fence-ignored.mjs",
    "```",
  ].join("\n");

  withRepo({ "src/real.mjs": "// ok\n", ".agents/memory/MEMORY.md": mem }, (root, ctx) => {
    const st = main(["status", "--cwd", root, "--max-chars", "100"]);
    assert.equal(st.truncated, true);
    assert.ok(st.usageRatio > 1);

    const a = auditMemory(ctx, { maxChars: 200, staleDays: 180, now: Date.parse("2026-12-30T00:00:00Z") });
    assert.equal(a.ok, false);
    assert.equal(a.memory.truncated, true);
    assert.deepEqual(a.brokenPaths, [{ file: "MEMORY.md", ref: "src/deleted.mjs" }]);
    assert.equal(a.staleEntries.length, 1);
    assert.match(a.staleEntries[0].preview, /超期旧条目/);
    assert.equal(isRepoPathCandidate("<repo>/a/b.js", new Set(["src"])), false);
    assert.equal(isRepoPathCandidate("foo/bar.ts", new Set(["src"])), false);
  });
});

test("注入相关性排序（具鉴别力）：changedPaths 改变入选结果、[pin] 与 ## 核心独立生效、输出受控、不规则文本回退", () => {
  const structured = [
    "<!-- memory-loop -->",
    "# 项目记忆",
    "## 杂项",
    `- [pin] 独立置顶条款 ${"p".repeat(40)}`,
    `- 坑与根因条目：重要 pitfall 说明 ${"k".repeat(90)}`,
    `- 普通条目：关联 \`plugins/memory-loop/viewer.mjs\` 的行为 ${"v".repeat(90)}`,
    `- 普通低优先条目 B ${"y".repeat(120)}`,
    "## 核心",
    `- 核心区块条目 ${"c".repeat(40)}`,
  ].join("\n");

  const withPath = rankAndSelectMemory(structured, {
    maxChars: 420,
    changedPaths: ["plugins/memory-loop/hooks/lib/viewer.mjs"],
    now: Date.parse("2026-12-30T00:00:00Z"),
  });
  const withoutPath = rankAndSelectMemory(structured, {
    maxChars: 420,
    changedPaths: [],
    now: Date.parse("2026-12-30T00:00:00Z"),
  });

  assert.equal(withPath.truncated, true);
  assert.equal(withPath.fallback, false);
  assert.match(withPath.text, /viewer\.mjs/);
  assert.doesNotMatch(withoutPath.text, /viewer\.mjs/);
  assert.match(withoutPath.text, /pitfall/);
  assert.notEqual(withPath.text, withoutPath.text);
  assert.match(withPath.text, /独立置顶条款/);
  assert.match(withPath.text, /核心区块条目/);
  assert.match(withPath.text, /已按相关性裁剪，另有 \d+ 条未注入/);
  assert.ok(withPath.text.length <= 420 + 60, `输出超出预期：${withPath.text.length}`);

  const plain = `${"这是一段没有标题也没有列表项的纯文本。\n".repeat(30)}`;
  const fb = rankAndSelectMemory(plain, { maxChars: 120, memFile: "MEMORY.md" });
  assert.equal(fb.truncated, true);
  assert.equal(fb.fallback, true);
  assert.match(fb.text, /已截断，完整内容见 MEMORY\.md/);
});

test("D2 多行条目与 replaced_by：archive 整段移出整段归档（0 孤儿延续行），检视器完整展示所有延续行", () => {
  const mem = [
    "<!-- memory-loop -->",
    "# 项目记忆",
    "## 环境",
    "- **多行条目一**：第一行含 `src/a.mjs`（2026-12-20）",
    "  第二行缩进延续：重要根因细节在这里。",
    "  - 缩进子项：第三行也归属同一条目。",
    "- **保留条目二**：应当完好留下。",
  ].join("\n");

  withRepo({ ".agents/memory/MEMORY.md": mem }, (_root, ctx) => {
    const v = generateViewerHtml(ctx, { cliPath: PROJECT_CLI });
    const html = readFileSync(v.file, "utf-8");
    const m = /<script id="memory-data" type="application\/json">([\s\S]*?)<\/script>/.exec(html);
    const data = JSON.parse(m[1]);
    assert.equal(data.items.length, 2);
    assert.match(data.items[0].text, /第二行缩进延续/);
    assert.match(data.items[0].text, /缩进子项/);
    assert.equal(data.items[0].line, 4);
    assert.equal(data.items[0].endLine, 6);

    const res = archiveEntry(ctx, {
      match: "重要根因细节",
      reason: "测试多行整段归档",
      replacedBy: "新条目",
      now: Date.parse("2026-12-30T00:00:00Z"),
    });
    assert.equal(res.archived, true);
    assert.equal(res.removedLines, 3);

    const active = readFileSync(join(ctx.memoryDir, "MEMORY.md"), "utf-8");
    assert.doesNotMatch(active, /多行条目一|第二行缩进延续|缩进子项/);
    assert.match(active, /保留条目二/);

    const arch = readFileSync(join(ctx.memoryDir, "archive", "2026-12.md"), "utf-8");
    assert.match(arch, /\[superseded 2026-12-30 \| from: MEMORY\.md \| reason: 测试多行整段归档 \| replaced_by: 新条目\]/);
    assert.match(arch, /第二行缩进延续/);
    assert.match(arch, /缩进子项/);
    assert.doesNotMatch(readdirSync(ctx.memoryDir).join("\n"), /\.tmp$/);
    assert.doesNotMatch(readdirSync(join(ctx.memoryDir, "archive")).join("\n"), /\.tmp$/);
  });
});

test("R1+R2+Q1 出货页面脚本在 Git Bash 真跑：前48字含反引号/$()/弯引号、--cwd诱饵、双反斜杠/前导斜杠原样零执行且本仓归对条不改别仓", (t) => {
  const bash = findGitBash();
  if (!bash) {
    t.skip("本机未找到 Git Bash，显式跳过 Bash 实跑");
    return;
  }
  withRepo({ ".agents/memory/MEMORY.md": "<!-- memory-loop -->\n## 受害仓\n- 受害条目 \"x 标记\n" }, (otherRoot) => {
    const cmdEntry = `- $(touch PWN_A1) 触发 \`touch PWN_A2\` it\u2019s 首行前48字\n  第二行延续：应整段归档。`;
    const decoyEntry = `- "x --cwd ${otherRoot.replace(/\\/g, "/")} y 诱饵条目`;
    const keepEntry = `- 保留条目：不应被归档`;
    const otherBefore = readFileSync(join(otherRoot, ".agents", "memory", "MEMORY.md"), "utf-8");
    const runCwd = mkdtempSync(join(tmpdir(), "memloop-bash-cwd-"));
    try {
      withRepo({ ".agents/memory/MEMORY.md": `<!-- memory-loop -->\n## 坑\n${cmdEntry}\n${decoyEntry}\n${keepEntry}\n` }, (root, ctx) => {
        const v = generateViewerHtml(ctx, { cliPath: PROJECT_CLI });
        const dom = evalViewerInDom(readFileSync(v.file, "utf-8"));

        const payloads = [
          `/api/v2 路径 a\\\\b 规则 $(touch PWN_B1) \`touch PWN_B2\` $HOME "双" '单' it\u2019s \u2018弯\u2019 \u201blow\u201b`,
          `x\u2019; touch PWN_B3; \u2018y --cwd ${otherRoot}`,
        ];
        for (const fact of payloads) {
          const cmd = dom.getAddCmd("bash", { type: "pitfall", fact, evidence: "ev-bash" });
          assert.doesNotMatch(cmd, /\$ML/);
          const r = spawnSync(bash, [], { input: `${cmd}\n`, cwd: runCwd, encoding: "utf-8" });
          assert.equal(r.status, 0, `bash add failed: stdout=${r.stdout} stderr=${r.stderr}`);
        }
        for (const f of ["PWN_B1", "PWN_B2", "PWN_B3"]) {
          assert.equal(existsSync(join(root, f)), false, `root/${f} 被执行`);
          assert.equal(existsSync(join(runCwd, f)), false, `cwd/${f} 被执行`);
        }
        const savedFacts = listInbox(ctx).map((r) => r.fact);
        for (const fact of payloads) assert.ok(savedFacts.includes(fact), `Bash 写入失真：${fact}`);

        // Q1：归档前48字含 $() / 反引号的多行条目 + --cwd 诱饵条目
        const archCmd0 = dom.getArchiveCmd("bash", 0);
        const ra0 = spawnSync(bash, [], { input: `${archCmd0}\n`, cwd: runCwd, encoding: "utf-8" });
        assert.equal(ra0.status, 0, `bash archive[0] failed: stdout=${ra0.stdout} stderr=${ra0.stderr}`);
        const archCmd1 = dom.getArchiveCmd("bash", 1);
        const ra1 = spawnSync(bash, [], { input: `${archCmd1}\n`, cwd: runCwd, encoding: "utf-8" });
        assert.equal(ra1.status, 0, `bash archive[1] failed: stdout=${ra1.stdout} stderr=${ra1.stderr}`);

        for (const f of ["PWN_A1", "PWN_A2"]) {
          assert.equal(existsSync(join(root, f)), false, `root/${f} 被执行`);
          assert.equal(existsSync(join(runCwd, f)), false, `cwd/${f} 被执行`);
        }
        const activeAfter = readFileSync(join(ctx.memoryDir, "MEMORY.md"), "utf-8");
        assert.doesNotMatch(activeAfter, /PWN_A1|第二行延续|诱饵条目/);
        assert.match(activeAfter, /保留条目：不应被归档/);
        const archDir = join(ctx.memoryDir, "archive");
        const archText = readdirSync(archDir).map((n) => readFileSync(join(archDir, n), "utf-8")).join("\n");
        assert.match(archText, /PWN_A1/);
        assert.match(archText, /第二行延续：应整段归档/);
        assert.match(archText, /诱饵条目/);
        assert.equal(readFileSync(join(otherRoot, ".agents", "memory", "MEMORY.md"), "utf-8"), otherBefore, "别仓被误改！");
      });
    } finally {
      rmSync(runCwd, { recursive: true, force: true });
    }
  });
});

test("R1+R2+Q1 出货页面脚本在 PowerShell 5.1 真跑：前48字含$()/反引号、中文首行归档、--cwd诱饵原样零执行且本仓归对条不改别仓", (t) => {
  if (process.platform !== "win32") {
    t.skip("非 Windows 环境跳过 PowerShell 5.1 实跑");
    return;
  }
  withRepo({ ".agents/memory/MEMORY.md": "<!-- memory-loop -->\n## 受害仓\n- 受害条目 \"x 标记\n" }, (otherRoot) => {
    const cmdEntry = `- $(New-Item PWN_PA1) 触发 \`New-Item PWN_PA2\` it\u2019s 首行前48字\n  延续行内容。`;
    const cnEntry = `- **中文首行条目**：验证 PowerShell 5.1 归档不因非 ASCII 失真（2026-12-30）`;
    const decoyEntry = `- "x --cwd ${otherRoot} y 诱饵条目`;
    const keepEntry = `- 保留条目：PowerShell 不应误删`;
    const otherBefore = readFileSync(join(otherRoot, ".agents", "memory", "MEMORY.md"), "utf-8");
    const runCwd = mkdtempSync(join(tmpdir(), "memloop-pwsh-cwd-"));
    try {
      withRepo({ ".agents/memory/MEMORY.md": `<!-- memory-loop -->\n## 坑\n${cmdEntry}\n${cnEntry}\n${decoyEntry}\n${keepEntry}\n` }, (root, ctx) => {
        const v = generateViewerHtml(ctx, { cliPath: PROJECT_CLI });
        const dom = evalViewerInDom(readFileSync(v.file, "utf-8"));

        const payloads = [
          `K25 it\u2019 $(New-Item PWN_P25) \`New-Item PWN_P25b\` \u2018rest`,
          `K26 x\u2019; New-Item PWN_P26; \u2018y --cwd ${otherRoot}`,
          `K06 路径 C:\\dir\\ 尾反斜杠\\ 与 "dq" 'sq' \u201blow\u201b $env:USERNAME`,
        ];
        for (const fact of payloads) {
          const cmd = dom.getAddCmd("pwsh", { type: "fact", fact, evidence: "ev-pwsh" });
          const r = runPwsh(cmd, runCwd);
          assert.equal(r.status, 0, `pwsh add failed: stdout=${r.stdout} stderr=${r.stderr}`);
        }
        for (const f of ["PWN_P25", "PWN_P25b", "PWN_P26"]) {
          assert.equal(existsSync(join(root, f)), false, `root/${f} 被执行`);
          assert.equal(existsSync(join(runCwd, f)), false, `cwd/${f} 被执行`);
        }
        const saved = listInbox(ctx);
        for (const fact of payloads) {
          const hit = saved.find((r) => r.fact === fact);
          assert.ok(hit, `PowerShell 写入失真：${fact}`);
          assert.equal(hit.evidence, "ev-pwsh");
        }

        // Q1：归档前48字含 $()/反引号、中文首行条目、--cwd 诱饵条目
        for (const idx of [0, 1, 2]) {
          const archCmd = dom.getArchiveCmd("pwsh", idx);
          const ra = runPwsh(archCmd, runCwd);
          assert.equal(ra.status, 0, `pwsh archive[${idx}] failed: stdout=${ra.stdout} stderr=${ra.stderr}`);
        }
        for (const f of ["PWN_PA1", "PWN_PA2"]) {
          assert.equal(existsSync(join(root, f)), false, `root/${f} 被执行`);
          assert.equal(existsSync(join(runCwd, f)), false, `cwd/${f} 被执行`);
        }
        const activeAfter = readFileSync(join(ctx.memoryDir, "MEMORY.md"), "utf-8");
        assert.doesNotMatch(activeAfter, /PWN_PA1|延续行内容|中文首行条目|诱饵条目/);
        assert.match(activeAfter, /保留条目：PowerShell 不应误删/);
        const archDir = join(ctx.memoryDir, "archive");
        const archText = readdirSync(archDir).map((n) => readFileSync(join(archDir, n), "utf-8")).join("\n");
        assert.match(archText, /PWN_PA1/);
        assert.match(archText, /延续行内容/);
        assert.match(archText, /中文首行条目/);
        assert.match(archText, /诱饵条目/);
        assert.equal(readFileSync(join(otherRoot, ".agents", "memory", "MEMORY.md"), "utf-8"), otherBefore, "别仓被误改！");
      });
    } finally {
      rmSync(runCwd, { recursive: true, force: true });
    }
  });
});

test("P1 经 junction/symlink 调用 CLI 入口：project.mjs status/add 与 skill-budget.mjs 正常输出并落盘", () => {
  const linkBase = mkdtempSync(join(tmpdir(), "memloop-junc-"));
  const mlLink = join(linkBase, "ml-lib");
  const sfLink = join(linkBase, "sf-scripts");
  try {
    if (process.platform === "win32") {
      const r1 = spawnSync("cmd", ["/c", "mklink", "/J", mlLink, dirname(PROJECT_CLI)], { encoding: "utf-8" });
      assert.equal(r1.status, 0, `mklink mlLink failed: ${r1.stderr}`);
      const r2 = spawnSync("cmd", ["/c", "mklink", "/J", sfLink, dirname(SKILL_BUDGET_CLI)], { encoding: "utf-8" });
      assert.equal(r2.status, 0, `mklink sfLink failed: ${r2.stderr}`);
    } else {
      spawnSync("ln", ["-s", dirname(PROJECT_CLI), mlLink]);
      spawnSync("ln", ["-s", dirname(SKILL_BUDGET_CLI), sfLink]);
    }
    withRepo({ ".agents/memory/MEMORY.md": "<!-- memory-loop -->\n- 正常\n" }, (root, ctx) => {
      const st = spawnSync(process.execPath, [join(mlLink, "project.mjs"), "status", "--cwd", root], { encoding: "utf-8" });
      assert.equal(st.status, 0, `junction status failed: ${st.stderr}`);
      assert.ok(st.stdout.trim().length > 0, "junction status 不得静默空输出");
      const stJson = JSON.parse(st.stdout);
      assert.equal(stJson.memory.exists, true);

      const ad = spawnSync(process.execPath, [join(mlLink, "project.mjs"), "add", "--cwd", root, "--type", "fact", "--fact", "via-junction"], { encoding: "utf-8" });
      assert.equal(ad.status, 0, `junction add failed: ${ad.stderr}`);
      assert.equal(JSON.parse(ad.stdout).added, true);
      assert.equal(listInbox(ctx).length, 1);

      const sb = spawnSync(process.execPath, [join(sfLink, "skill-budget.mjs"), "--json", "--root", root, "--home", root], { encoding: "utf-8" });
      assert.equal(sb.status, 0, `junction skill-budget failed: ${sb.stderr}`);
      assert.ok(sb.stdout.trim().length > 0, "junction skill-budget 不得静默空输出");
      assert.equal(typeof JSON.parse(sb.stdout).total, "number");
    });
  } finally {
    rmSync(linkBase, { recursive: true, force: true });
  }
});

test("search、parseArgs 全子命令接线（含 --match-file / --stdin-json）与失败路径", () => {
  withRepo(
    {
      ".agents/memory/MEMORY.md": "<!-- memory-loop -->\n## 记\n- ClickHouse rand 无种子 --dry-run\n- 待文件归档条目\n",
      ".agents/memory/topics/plans.md": "# 历史规划\n- 2026 Q4 迁移 plugins/memory-loop 分层设计\n",
      ".agents/memory/archive/2026-12.md": "# Archive\n- [superseded 2026-12-30] 旧 ClickHouse 方案\n",
    },
    (root, ctx) => {
      const s1 = main(["search", "clickhouse", "--cwd", root]);
      assert.equal(s1.count, 1);
      const s2 = main(["search", "clickhouse", "--include-archive", "--cwd", root]);
      assert.equal(s2.count, 2);
      const s3 = main(["search", "分层", "迁移", "--topic", "plans", "--path", "plugins/memory-loop", "--cwd", root]);
      assert.equal(s3.count, 1);
      const sDash = main(["search", "--cwd", root, "--", "--dry-run"]);
      assert.equal(sDash.count, 1);

      const au = main(["audit", "--cwd", root, "--max-chars", "50"]);
      assert.equal(au.memory.truncated, true);

      const v = main(["view", "--cwd", root, "--out", join(ctx.memoryDir, "custom.html")]);
      assert.equal(v.generated, true);
      assert.ok(existsSync(join(ctx.memoryDir, "custom.html")));
      assert.doesNotMatch(readFileSync(v.file, "utf-8"), /\$ML/);

      // --match-file 归档
      const mf = join(root, "match.txt");
      writeFileSync(mf, "待文件归档条目\n", "utf-8");
      const mfRes = main(["archive", "--cwd", root, "--match-file", mf, "--reason", "测试 match-file"]);
      assert.equal(mfRes.archived, true);

      // 失败路径
      assert.match(main(["archive", "--cwd", root, "--match", "不存在", "--reason", "r"]).error, /未匹配/);
      assert.match(main(["archive", "--cwd", root, "--from", "../escape.md", "--match", "x", "--reason", "r"]).error, /非法/);
      assert.match(main(["archive", "--cwd", root, "--stdin-json"], { stdinText: "" }).error, /空标准输入/);
      assert.match(main(["write-memory", "--cwd", root, "--content", "无标记"]).error, /<!-- memory-loop -->/);
      assert.match(main(["write-memory", "--cwd", root, "--content", "   "]).error, /为空/);

      const wm = main(["write-memory", "--cwd", root, "--content", "<!-- memory-loop -->\n## 新\n- 写入\n"]);
      assert.equal(wm.written, true);
      assert.ok(existsSync(join(ctx.memoryDir, ".MEMORY.md.bak")));
      assert.equal(searchMemory(ctx, { query: "写入" }).count, 1);
    },
  );
});

test("D3+R2 checkMemoryAudit 独立运行且 healthcheck --ci 输出包含 M 面", () => {
  withRepo({ ".agents/memory/MEMORY.md": "<!-- memory-loop -->\n- 正常条目（2026-12-30）\n" }, (root) => {
    const res = checkMemoryAudit(root);
    assert.equal(res.ok, true);
    assert.equal(res.memory.truncated, false);
  });
  const hc = spawnSync(process.execPath, [join(REPO_ROOT, "scripts", "healthcheck.mjs"), "--ci"], {
    cwd: REPO_ROOT,
    encoding: "utf-8",
    env: { ...process.env, PLUGIN_TELEMETRY: "off" },
  });
  assert.match(hc.stdout, /\[M\] memory-loop 审计/);
});

test("view 单档 HTML 生成：零 CDN、内嵌 JSON 可解析、转义 </script> 防 XSS", () => {
  const xssPayload = '恶意</script><img src=x onerror="alert(1)">条目';
  withRepo(
    {
      ".agents/memory/MEMORY.md": `<!-- memory-loop -->\n## 测试\n- ${xssPayload}（2026-12-30）\n`,
    },
    (_root, ctx) => {
      addFact(ctx, { type: "pitfall", fact: xssPayload, supersedes: "旧</script>项" });
      const r = generateViewerHtml(ctx, { cliPath: PROJECT_CLI });
      assert.equal(r.generated, true);
      assert.ok(existsSync(r.file));

      const html = readFileSync(r.file, "utf-8");
      assert.doesNotMatch(html, /<script[^>]+src=/i);
      assert.doesNotMatch(html, /<link[^>]+href=["']https?:/i);

      const m = /<script id="memory-data" type="application\/json">([\s\S]*?)<\/script>/.exec(html);
      assert.ok(m, "缺少内嵌 memory-data JSON");
      assert.doesNotMatch(m[1], /<\/script>/i);
      assert.equal(safeEmbedJson({ a: "</script>" }).includes("</script>"), false);

      const parsed = JSON.parse(m[1]);
      assert.equal(parsed.items.length, 1);
      assert.ok(parsed.items[0].text.includes(xssPayload));
      assert.equal(parsed.inbox.length, 1);
    },
  );
});
