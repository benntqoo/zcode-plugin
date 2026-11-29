// memory-loop 收件箱（store.mjs）直调测试。
// 形态：一条事实一个文件，文件名 = 类型 + 事实正文的指纹（同文自动去重）。
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FACT_MAX_CHARS, addFact, clearInbox, factId, listInbox, normalizeFact } from "../plugins/memory-loop/hooks/lib/store.mjs";

/** 临时记忆目录；files = 预先放进 inbox/ 的文件（名字 → 内容）。 */
function tmpCtx(files = {}) {
  const root = mkdtempSync(join(tmpdir(), "memloop-store-"));
  const memoryDir = join(root, ".agents", "memory");
  const inbox = join(memoryDir, "inbox");
  if (Object.keys(files).length) {
    mkdirSync(inbox, { recursive: true });
    for (const [name, content] of Object.entries(files)) writeFileSync(join(inbox, name), content);
  }
  return { ctx: { root, memoryDir, isHome: false }, root, inbox };
}

const withTmp = (files, fn) => {
  const t = tmpCtx(files);
  try {
    return fn(t);
  } finally {
    rmSync(t.root, { recursive: true, force: true });
  }
};

test("factId：类型与正文相同则相同；类型或正文不同则不同；首尾空白不计", () => {
  assert.equal(factId("pitfall", "A 是 B 的根因"), factId("pitfall", "  A 是 B 的根因 \n"));
  assert.notEqual(factId("pitfall", "A 是 B 的根因"), factId("fact", "A 是 B 的根因"));
  assert.notEqual(factId("pitfall", "A 是 B 的根因"), factId("pitfall", "A 是 C 的根因"));
  assert.match(factId("pitfall", "x"), /^[0-9a-f]{16}$/);
});

test("normalizeFact：类型、正文、来源说明的各项上限与非法输入都返回 error", () => {
  const bad = [
    { type: "note", fact: "x" }, // 类型不在白名单
    { type: "pitfall" }, // 没有正文
    { type: "pitfall", fact: "   \n  " }, // 只有空白
    { type: "pitfall", fact: "x".repeat(FACT_MAX_CHARS + 1) }, // 正文超长
    { type: "pitfall", fact: "x", evidence: "e".repeat(301) }, // 来源说明超长
  ];
  for (const input of bad) {
    const r = normalizeFact(input);
    assert.ok(r.error, JSON.stringify(input).slice(0, 40));
    assert.equal(r.record, undefined);
  }
});

test("normalizeFact：逐行去首尾空白；files 反斜杠归一、去重、丢弃超长项；空的来源与 files 不写入", () => {
  const { record } = normalizeFact({
    type: "fact",
    fact: "  第一行  \n   第二行\n",
    evidence: "  abc1234  ",
    files: ["src\\a\\b.py", "src/a/b.py", "   ", "x".repeat(201)],
  });
  assert.equal(record.fact, "第一行\n第二行");
  assert.equal(record.evidence, "abc1234");
  assert.deepEqual(record.files, ["src/a/b.py"]);
  const bare = normalizeFact({ type: "fact", fact: "x", evidence: "", files: [] }).record;
  assert.deepEqual(Object.keys(bare), ["type", "fact"]);
});

test("addFact + listInbox：落盘为 <指纹>.json；同文再写不增条并标 duplicate；不留临时文件", () => {
  withTmp({}, ({ ctx, inbox }) => {
    const first = addFact(ctx, { type: "pitfall", fact: "坑 A", evidence: "abc1234" });
    assert.equal(first.error, undefined);
    assert.deepEqual(first, { added: true, id: factId("pitfall", "坑 A"), duplicate: false, pending: 1 });

    const again = addFact(ctx, { type: "pitfall", fact: " 坑 A " }); // 首尾空白不同，同一条
    assert.deepEqual(again, { added: false, id: first.id, duplicate: true, pending: 1 });

    addFact(ctx, { type: "fact", fact: "事实 B" });
    assert.equal(addFact(ctx, { type: "fact", fact: "事实 B" }).pending, 2);
    assert.deepEqual(readdirSync(inbox).sort(), [`${factId("fact", "事实 B")}.json`, `${factId("pitfall", "坑 A")}.json`].sort());

    const saved = JSON.parse(readFileSync(join(inbox, `${first.id}.json`), "utf-8"));
    assert.deepEqual(Object.keys(saved), ["id", "ts", "type", "fact", "evidence"]);
    assert.equal(saved.fact, "坑 A");
    assert.equal(saved.id, first.id);
    assert.doesNotMatch(readdirSync(inbox).join("\n"), /\.tmp$/); // 原子落盘：没有半截文件残留
  });
});

test("重复写入不丢信息：不带来源的再写不覆盖先写的那份；后到的来源能补上先前的空缺", () => {
  withTmp({}, ({ ctx }) => {
    const id = factId("pitfall", "坑 A");
    addFact(ctx, { type: "pitfall", fact: "坑 A", evidence: "abc1234", files: ["src/a.py"] });
    addFact(ctx, { type: "pitfall", fact: "坑 A" }); // 什么都没带
    let rec = listInbox(ctx)[0];
    assert.equal(rec.evidence, "abc1234"); // 先写的来源还在
    assert.deepEqual(rec.files, ["src/a.py"]);

    const id2 = factId("pitfall", "坑 B");
    addFact(ctx, { type: "pitfall", fact: "坑 B" }); // 先写时没带来源
    const ts = listInbox(ctx).find((r) => r.id === id2).ts;
    const filled = addFact(ctx, { type: "pitfall", fact: "坑 B", evidence: "def5678" });
    assert.deepEqual(filled, { added: true, id: id2, duplicate: true, pending: 2 });
    rec = listInbox(ctx).find((r) => r.id === id2);
    assert.equal(rec.evidence, "def5678"); // 空缺被补上
    assert.equal(rec.ts, ts); // 原时间戳不变
    assert.equal(id, factId("pitfall", "坑 A"));
  });
});

test("addFact：同指纹的文件已存在但内容是坏的 → 用新的有效记录覆盖它（坏文件不算已有候选）", () => {
  const id = factId("fact", "事实 X");
  withTmp({ [`${id}.json`]: "{broken" }, ({ ctx, inbox }) => {
    assert.deepEqual(listInbox(ctx), []); // 坏文件读不出候选
    const r = addFact(ctx, { type: "fact", fact: "事实 X" });
    assert.deepEqual(r, { added: true, id, duplicate: false, pending: 1 });
    assert.equal(JSON.parse(readFileSync(join(inbox, `${id}.json`), "utf-8")).fact, "事实 X");
  });
});

test("listInbox：按写入时间排序；坏文件与非 .json 文件跳过，永不抛错", () => {
  withTmp(
    {
      "c.json": JSON.stringify({ id: "c", ts: "2026-11-30T00:00:00.000Z", type: "fact", fact: "晚" }),
      "a.json": "{broken",
      "b.json": JSON.stringify({ id: "b", ts: "2026-10-01T00:00:00.000Z", type: "fact", fact: "早" }),
      "d.json": JSON.stringify({ id: "d", ts: "2026-10-15T00:00:00.000Z", type: "fact" }), // 缺 fact 字段
      "notes.txt": "不是候选",
    },
    ({ ctx }) => {
      assert.deepEqual(listInbox(ctx).map((r) => r.id), ["b", "c"]);
    },
  );
});

test("clearInbox：只清有效候选；坏文件与其它文件原样保留，目录因此留着的也不报错", () => {
  withTmp(
    {
      "a.json": JSON.stringify({ id: "a", ts: "2026-10-01T00:00:00.000Z", type: "fact", fact: "x" }),
      "b.json": "{broken",
      "keep.txt": "留着",
    },
    ({ ctx, inbox }) => {
      assert.deepEqual(clearInbox(ctx), { cleared: 1, pending: 0 });
      assert.deepEqual(readdirSync(inbox).sort(), ["b.json", "keep.txt"]);
      assert.deepEqual(clearInbox(ctx), { cleared: 0, pending: 0 }); // 幂等
    },
  );
});

test("clearInbox：目录清空后一并删除；收件箱不存在时直接返回 0", () => {
  withTmp({}, ({ ctx, inbox }) => {
    assert.deepEqual(clearInbox(ctx), { cleared: 0, pending: 0 }); // 还没有 inbox 目录
    addFact(ctx, { type: "fact", fact: "x" });
    assert.equal(clearInbox(ctx).cleared, 1);
    assert.equal(existsSync(inbox), false);
  });
});
