// memory-loop P0+P1 单元测试：
// 蒸馏门槛预警 / 截断告警 / audit 断径过滤 / supersedes & confidence /
// 注入相关性排序与回退 / search / archive 软删原子性 / writeMemoryAtomic / view 单档 HTML 与 XSS 转义
import { test } from "node:test";
import assert from "node:assert/strict";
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
import { generateViewerHtml, safeEmbedJson } from "../plugins/memory-loop/hooks/lib/viewer.mjs";
import { main, resolveProject } from "../plugins/memory-loop/hooks/lib/project.mjs";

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

test("蒸馏门槛预警：未达门槛温和提示；达条数或天数门槛升级预警且摘要 ≤800 字符", () => {
  const now = Date.parse("2026-12-30T12:00:00Z");
  const few = [{ id: "1", ts: "2026-12-29T00:00:00Z", type: "fact", fact: "普通事实" }];
  const mild = formatInboxHint(few, { memoryDir: "/tmp/m", threshold: 5, maxAgeDays: 14, now });
  assert.match(mild, /收件箱有 1 条待蒸馏/);
  assert.doesNotMatch(mild, /预警/);

  const old = [{ id: "1", ts: "2026-12-01T00:00:00Z", type: "pitfall", fact: "很久以前", supersedes: "旧说法" }];
  const ageWarn = formatInboxHint(old, { memoryDir: "/tmp/m", threshold: 5, maxAgeDays: 14, now });
  assert.match(ageWarn, /预警/);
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

test("注入相关性排序：[pin] 与路径亲和优先保留并附索引提示；不规则文本回退按行截断", () => {
  const structured = [
    "<!-- memory-loop -->",
    "# 项目记忆",
    "## 杂项",
    `- 普通低优先条目 A ${"x".repeat(120)}`,
    `- 普通低优先条目 B ${"y".repeat(120)}`,
    `- 命中改动的条目：关于 \`plugins/memory-loop/viewer.mjs\` 的坑（2026-12-29）`,
    "## 核心",
    "- [pin] 永远不能裁掉的铁律",
  ].join("\n");

  const r = rankAndSelectMemory(structured, {
    maxChars: 340,
    changedPaths: ["plugins/memory-loop/hooks/lib/viewer.mjs"],
    now: Date.parse("2026-12-30T00:00:00Z"),
  });
  assert.equal(r.truncated, true);
  assert.equal(r.fallback, false);
  assert.match(r.text, /永远不能裁掉的铁律/);
  assert.match(r.text, /viewer\.mjs/);
  assert.match(r.text, /已按相关性裁剪，另有 \d+ 条未注入/);

  // 无标题/无列表的不规则文本 → 回退按行截断
  const plain = `${"这是一段没有标题也没有列表项的纯文本。\n".repeat(30)}`;
  const fb = rankAndSelectMemory(plain, { maxChars: 120, memFile: "MEMORY.md" });
  assert.equal(fb.truncated, true);
  assert.equal(fb.fallback, true);
  assert.match(fb.text, /已截断，完整内容见 MEMORY\.md/);
});

test("search：零依赖 AND 检索、topic/path 过滤与 archive 隔离", () => {
  withRepo(
    {
      ".agents/memory/MEMORY.md": "<!-- memory-loop -->\n- ClickHouse rand 无种子\n",
      ".agents/memory/topics/plans.md": "# 历史规划\n- 2026 Q4 迁移 plugins/memory-loop 分层设计\n",
      ".agents/memory/archive/2026-12.md": "# Archive\n- [superseded 2026-12-30] 旧 ClickHouse 方案\n",
    },
    (_root, ctx) => {
      const s1 = searchMemory(ctx, { query: "clickhouse" });
      assert.equal(s1.count, 1);
      assert.equal(s1.hits[0].layer, "memory");

      const s2 = searchMemory(ctx, { query: "clickhouse", includeArchive: true });
      assert.equal(s2.count, 2);

      const s3 = searchMemory(ctx, { query: "分层 迁移", topic: "plans", pathFilter: "plugins/memory-loop" });
      assert.equal(s3.count, 1);
      assert.equal(s3.hits[0].file, "topics/plans.md");
    },
  );
});

test("archive 软删与 writeMemoryAtomic：原子落盘、必填 reason、不留 .tmp", () => {
  withRepo(
    {
      ".agents/memory/MEMORY.md": "<!-- memory-loop -->\n## 环境\n- 旧技能路径在 ~/.zcode/skills\n- 保留条目\n",
    },
    (_root, ctx) => {
      assert.match(archiveEntry(ctx, { match: "旧技能", reason: "" }).error, /--reason/);
      const res = archiveEntry(ctx, {
        match: "旧技能路径",
        reason: "已改为 junction",
        replacedBy: "新条目",
        now: Date.parse("2026-12-30T00:00:00Z"),
      });
      assert.equal(res.archived, true);
      assert.equal(res.archiveFile, "archive/2026-12.md");

      const active = readFileSync(join(ctx.memoryDir, "MEMORY.md"), "utf-8");
      assert.doesNotMatch(active, /旧技能路径/);
      assert.match(active, /保留条目/);

      const arch = readFileSync(join(ctx.memoryDir, "archive", "2026-12.md"), "utf-8");
      assert.match(arch, /\[superseded 2026-12-30 \| from: MEMORY\.md \| reason: 已改为 junction \| replaced_by: 新条目\]/);
      assert.doesNotMatch(readdirSync(ctx.memoryDir).join("\n"), /\.tmp$/);

      // writeMemoryAtomic 校验与备份
      assert.match(writeMemoryAtomic(ctx, "没有标记").error, /<!-- memory-loop -->/);
      const w = writeMemoryAtomic(ctx, "<!-- memory-loop -->\n## 新\n- 写入成功\n");
      assert.equal(w.written, true);
      assert.ok(existsSync(join(ctx.memoryDir, ".MEMORY.md.bak")));
    },
  );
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
      // 零外部 CDN
      assert.doesNotMatch(html, /<script[^>]+src=/i);
      assert.doesNotMatch(html, /<link[^>]+href=["']https?:/i);

      // 安全嵌入 JSON：原始 JSON 块内不得出现裸 </script>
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
