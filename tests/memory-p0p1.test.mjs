// memory-loop P0+P1 单元测试（含审查 D1/D2/D3 与 S7 补强）：
// 蒸馏门槛预警 / 截断告警 / audit 断径过滤 / supersedes & confidence /
// 注入相关性排序（具鉴别力）与回退 / search / archive 多行软删原子性 /
// writeMemoryAtomic / view 单档 HTML 与 XSS 转义 / D1 Bash+PowerShell 安全复制指令 /
// D3 checkMemoryAudit 独立运行 / parseArgs 全子命令接线
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
import {
  buildAddCliCommand,
  buildArchiveCliCommand,
  generateViewerHtml,
  safeEmbedJson,
} from "../plugins/memory-loop/hooks/lib/viewer.mjs";
import { main, resolveProject } from "../plugins/memory-loop/hooks/lib/project.mjs";
import { checkMemoryAudit } from "../scripts/healthcheck.mjs";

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

function findGitBash() {
  if (process.platform !== "win32") return "bash";
  for (const p of ["C:/Program Files/Git/bin/bash.exe", "C:/Program Files/Git/usr/bin/bash.exe"]) {
    if (existsSync(p)) return p;
  }
  return null;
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
  // 鉴别力：带 changedPaths 选入 viewer.mjs，不带时换选 pitfall
  assert.match(withPath.text, /viewer\.mjs/);
  assert.doesNotMatch(withoutPath.text, /viewer\.mjs/);
  assert.match(withoutPath.text, /pitfall/);
  assert.notEqual(withPath.text, withoutPath.text);
  // [pin]（在杂项下）与 ## 核心条目各自独立入选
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

test("D2 多行条目：archive 整段移出整段归档（0 孤儿延续行），检视器完整展示所有延续行", () => {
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
    // 检视器解析应包含全部 3 行延续内容
    const v = generateViewerHtml(ctx);
    const html = readFileSync(v.file, "utf-8");
    const m = /<script id="memory-data" type="application\/json">([\s\S]*?)<\/script>/.exec(html);
    const data = JSON.parse(m[1]);
    assert.equal(data.items.length, 2);
    assert.match(data.items[0].text, /第二行缩进延续/);
    assert.match(data.items[0].text, /缩进子项/);
    assert.equal(data.items[0].line, 4);
    assert.equal(data.items[0].endLine, 6);

    // archive 整段移出并整段归档
    const res = archiveEntry(ctx, {
      match: "重要根因细节",
      reason: "测试多行整段归档",
      now: Date.parse("2026-12-30T00:00:00Z"),
    });
    assert.equal(res.archived, true);
    assert.equal(res.removedLines, 3);

    const active = readFileSync(join(ctx.memoryDir, "MEMORY.md"), "utf-8");
    assert.doesNotMatch(active, /多行条目一|第二行缩进延续|缩进子项/);
    assert.match(active, /保留条目二/);

    const arch = readFileSync(join(ctx.memoryDir, "archive", "2026-12.md"), "utf-8");
    assert.match(arch, /\[superseded 2026-12-30 \| from: MEMORY\.md \| reason: 测试多行整段归档\]/);
    assert.match(arch, /第二行缩进延续/);
    assert.match(arch, /缩进子项/);
    assert.doesNotMatch(readdirSync(ctx.memoryDir).join("\n"), /\.tmp$/);
    assert.doesNotMatch(readdirSync(join(ctx.memoryDir, "archive")).join("\n"), /\.tmp$/);
  });
});

test("D1 复制指令安全验证：含反引号/$()/$HOME/双引号/单引号在 Bash 与 PowerShell 原样写入不执行", () => {
  withRepo(
    {
      ".agents/memory/MEMORY.md":
        "<!-- memory-loop -->\n## 坑\n- **含反引号 `touch PWNED_ARCH` 与 $(touch PWNED_ARCH2)**：详情（2026-12-30）\n",
    },
    (root, ctx) => {
      const dangerousFact = `规则 $(touch PWNED_ADD) 与 \`touch PWNED_BT\` 与 $HOME "双引号" '单引号' 结尾`;

      // 1. Bash 实跑 add 与 archive
      const bash = findGitBash();
      if (bash) {
        const addCmd = buildAddCliCommand({ cwd: root, type: "pitfall", fact: dangerousFact, shell: "bash" });
        assert.doesNotMatch(addCmd, /\$ML/);
        const r1 = spawnSync(bash, ["-c", addCmd], { cwd: root, encoding: "utf-8" });
        assert.equal(r1.status, 0, `bash add failed: ${r1.stderr}`);
        assert.equal(existsSync(join(root, "PWNED_ADD")), false, "命令替换被执行！");
        assert.equal(existsSync(join(root, "PWNED_BT")), false, "反引号被执行！");
        const recs = listInbox(ctx);
        assert.equal(recs.length, 1);
        assert.equal(recs[0].fact, dangerousFact);

        const archCmd = buildArchiveCliCommand({
          cwd: root,
          from: "MEMORY.md",
          match: "**含反引号 `touch PWNED_ARCH` 与 $(touch PWNED_ARCH2)**",
          reason: "测试安全归档",
          shell: "bash",
        });
        const r2 = spawnSync(bash, ["-c", archCmd], { cwd: root, encoding: "utf-8" });
        assert.equal(r2.status, 0, `bash archive failed: ${r2.stderr}`);
        assert.equal(existsSync(join(root, "PWNED_ARCH")), false, "archive 反引号被执行！");
        assert.equal(existsSync(join(root, "PWNED_ARCH2")), false, "archive $() 被执行！");
      }

      // 2. PowerShell 实跑 add（Windows）
      if (process.platform === "win32") {
        const pwshFact = `PWSH $(New-Item PWNED_PS) \`tick\` $env:USERNAME "dq" 'sq'`;
        const psCmd = buildAddCliCommand({ cwd: root, type: "fact", fact: pwshFact, shell: "pwsh" });
        const r3 = spawnSync("powershell.exe", ["-NoProfile", "-Command", psCmd], { cwd: root, encoding: "utf-8" });
        assert.equal(r3.status, 0, `pwsh add failed: ${r3.stderr}`);
        assert.equal(existsSync(join(root, "PWNED_PS")), false, "PowerShell 子表达式被执行！");
        const recs = listInbox(ctx);
        assert.ok(recs.some((r) => r.fact === pwshFact), "PowerShell 写入的正文未原样保留");
      }
    },
  );
});

test("search、parseArgs 全子命令接线与失败路径", () => {
  withRepo(
    {
      ".agents/memory/MEMORY.md": "<!-- memory-loop -->\n## 记\n- ClickHouse rand 无种子 --dry-run\n",
      ".agents/memory/topics/plans.md": "# 历史规划\n- 2026 Q4 迁移 plugins/memory-loop 分层设计\n",
      ".agents/memory/archive/2026-12.md": "# Archive\n- [superseded 2026-12-30] 旧 ClickHouse 方案\n",
    },
    (root, ctx) => {
      // main() 接线覆盖 audit / search / archive / view / write-memory
      const s1 = main(["search", "clickhouse", "--cwd", root]);
      assert.equal(s1.count, 1);
      const s2 = main(["search", "clickhouse", "--include-archive", "--cwd", root]);
      assert.equal(s2.count, 2);
      const s3 = main(["search", "分层", "迁移", "--topic", "plans", "--path", "plugins/memory-loop", "--cwd", root]);
      assert.equal(s3.count, 1);
      // `--` 分隔符允许搜索以 `--` 开头的词
      const sDash = main(["search", "--cwd", root, "--", "--dry-run"]);
      assert.equal(sDash.count, 1);

      const au = main(["audit", "--cwd", root, "--max-chars", "50"]);
      assert.equal(au.memory.truncated, true);

      const v = main(["view", "--cwd", root, "--out", join(ctx.memoryDir, "custom.html")]);
      assert.equal(v.generated, true);
      assert.ok(existsSync(join(ctx.memoryDir, "custom.html")));
      assert.doesNotMatch(readFileSync(v.file, "utf-8"), /\$ML/);

      // 失败路径
      assert.match(main(["archive", "--cwd", root, "--match", "不存在", "--reason", "r"]).error, /未匹配/);
      assert.match(main(["archive", "--cwd", root, "--from", "../escape.md", "--match", "x", "--reason", "r"]).error, /非法/);
      assert.match(main(["write-memory", "--cwd", root, "--content", "无标记"]).error, /<!-- memory-loop -->/);
      assert.match(main(["write-memory", "--cwd", root, "--content", "   "]).error, /为空/);

      // 正常 write-memory 接线
      const wm = main(["write-memory", "--cwd", root, "--content", "<!-- memory-loop -->\n## 新\n- 写入\n"]);
      assert.equal(wm.written, true);
      assert.ok(existsSync(join(ctx.memoryDir, ".MEMORY.md.bak")));
      assert.equal(searchMemory(ctx, { query: "写入" }).count, 1);
    },
  );
});

test("D3 checkMemoryAudit：不依赖 doc-protocol 即可独立运行", () => {
  withRepo({ ".agents/memory/MEMORY.md": "<!-- memory-loop -->\n- 正常条目（2026-12-30）\n" }, (root) => {
    const res = checkMemoryAudit(root);
    assert.equal(res.ok, true);
    assert.equal(res.memory.truncated, false);
  });
});

test("view 单档 HTML 生成：零 CDN、内嵌 JSON 可解析、转义 </script> 防 XSS", () => {
  const xssPayload = '恶意</script><img src=x onerror="alert(1)">条目';
  withRepo(
    {
      ".agents/memory/MEMORY.md": `<!-- memory-loop -->\n## 测试\n- ${xssPayload}（2026-12-30）\n`,
    },
    (_root, ctx) => {
      addFact(ctx, { type: "pitfall", fact: xssPayload, supersedes: "旧</script>项" });
      const r = generateViewerHtml(ctx);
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
