// T1：installer/core 單元測試（hash / lockfile / config-merge 四道閘 / fs-ops owned-only 與 junction 安全清理）。
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { mergeJsonConfigSafe } from "../installer/core/config-merge.mjs";
import { createDirLink, isLink, removeLinkOnly, removeOwnedFiles, resolveLinkTarget } from "../installer/core/fs-ops.mjs";
import { hashDirectory, hashFileMap } from "../installer/core/hash.mjs";
import { readLockfile, upsertEntry, writeLockfile } from "../installer/core/lockfile.mjs";

const MADE = [];
function tmp(prefix) {
  const d = mkdtempSync(join(tmpdir(), prefix));
  MADE.push(d);
  return d;
}
process.on("exit", () => {
  for (const d of MADE) {
    try {
      rmSync(d, { recursive: true, force: true });
    } catch {}
  }
});

test("hash：目錄樹與記憶體 fileMap 同口徑；CRLF/LF 歸一；跳過 .git/.mimosa；缺檔改變雜湊", () => {
  const d = tmp("inst-hash-");
  mkdirSync(join(d, ".git"), { recursive: true });
  mkdirSync(join(d, "sub"), { recursive: true });
  writeFileSync(join(d, ".git", "HEAD"), "ref: refs/heads/main\n");
  writeFileSync(join(d, "a.md"), "line1\r\nline2\r\n");
  writeFileSync(join(d, "sub", "b.mjs"), "export const x = 1;\n");

  const hDisk = hashDirectory(d);
  const hMem = hashFileMap({ "a.md": "line1\nline2\n", "sub/b.mjs": "export const x = 1;\n" });
  assert.equal(hDisk, hMem);

  const hWithMissing = hashDirectory(d, ["a.md", "sub/b.mjs", "missing.md"]);
  assert.notEqual(hWithMissing, hDisk);
});

test("lockfile：空鎖檔、讀寫、upsert 排序與壞 JSON 報錯", () => {
  const d = tmp("inst-lock-");
  const lp = join(d, ".zcode-harness-lock.json");
  assert.equal(readLockfile(lp).exists, false);

  let data = readLockfile(lp, "/repo").data;
  data = upsertEntry(data, { id: "b:user:skill:s2", name: "s2" });
  data = upsertEntry(data, { id: "a:user:plugin:p1", name: "p1" });
  writeLockfile(lp, data);

  const loaded = readLockfile(lp);
  assert.equal(loaded.exists, true);
  assert.equal(loaded.error, null);
  assert.deepEqual(loaded.data.entries.map((e) => e.id), ["a:user:plugin:p1", "b:user:skill:s2"]);

  writeFileSync(lp, "{broken", "utf-8");
  assert.match(readLockfile(lp).error, /JSON 解析失敗/);
});

test("config-merge 四道閘：備份＋白名單合併＋未改區塊 deepStrictEqual＋越界或驗證失敗自動回滾", () => {
  const d = tmp("inst-cfg-");
  const cfg = join(d, "config.json");
  const initial = {
    plugins: { enabledPlugins: { "a@mkt": true } },
    mcp: { servers: { codegraph: { enabled: true } } },
  };
  writeFileSync(cfg, `${JSON.stringify(initial, null, 2)}\n`, "utf-8");

  // 正向：只改白名單 skills，且 skills.metadataBudget 為裸正數
  const ok = mergeJsonConfigSafe({
    filePath: cfg,
    allowedTopKeys: ["skills"],
    apply: (cur) => ({ ...cur, skills: { metadataBudget: 30000 } }),
    validate: (next) => {
      assert.equal(typeof next.skills?.metadataBudget, "number");
      assert.ok(next.skills.metadataBudget > 0);
    },
  });
  assert.equal(ok.changed, true);
  assert.ok(ok.backupPath && existsSync(ok.backupPath));
  const after = JSON.parse(readFileSync(cfg, "utf-8"));
  assert.equal(after.skills.metadataBudget, 30000);
  assert.deepStrictEqual(after.plugins, initial.plugins);
  assert.deepStrictEqual(after.mcp, initial.mcp);

  // 反向 1：偷改白名單以外的 plugins → 拒絕且原檔不動
  assert.throws(
    () =>
      mergeJsonConfigSafe({
        filePath: cfg,
        allowedTopKeys: ["skills"],
        apply: (cur) => ({ ...cur, plugins: {}, skills: { metadataBudget: 40000 } }),
      }),
    /越界/,
  );
  assert.equal(JSON.parse(readFileSync(cfg, "utf-8")).skills.metadataBudget, 30000);

  // 反向 2：把 metadataBudget 寫成字串 → validate 失敗，原檔保持 30000
  assert.throws(() =>
    mergeJsonConfigSafe({
      filePath: cfg,
      allowedTopKeys: ["skills"],
      apply: (cur) => ({ ...cur, skills: { metadataBudget: "30000" } }),
      validate: (next) => {
        if (typeof next.skills?.metadataBudget !== "number") throw new Error("必須是裸正數");
      },
    }),
  );
  assert.equal(JSON.parse(readFileSync(cfg, "utf-8")).skills.metadataBudget, 30000);

  // 反向 3：目標檔本身已損毀 → 拒絕合併
  const broken = join(d, "broken.json");
  writeFileSync(broken, "{not json", "utf-8");
  assert.throws(
    () => mergeJsonConfigSafe({ filePath: broken, allowedTopKeys: ["skills"], apply: (c) => c }),
    /已損毀/,
  );
});

test("fs-ops：removeOwnedFiles 嚴格 owned-only 不刪使用者自建檔；junction 移除不傷目標源", () => {
  const d = tmp("inst-fs-");
  const target = join(d, "installed");
  mkdirSync(join(target, "references"), { recursive: true });
  writeFileSync(join(target, "SKILL.md"), "owned");
  writeFileSync(join(target, "references", "report-template.md"), "owned");
  writeFileSync(join(target, "references", "kotlin-android.md"), "user-private-checklist");

  const removed = removeOwnedFiles(target, ["SKILL.md", "references/report-template.md"]);
  assert.equal(removed, 2);
  assert.equal(existsSync(join(target, "SKILL.md")), false);
  assert.equal(existsSync(join(target, "references", "kotlin-android.md")), true, "未登記的使用者語言清單必須完好保留");

  // junction 建與安全移除
  const src = join(d, "source-skill");
  mkdirSync(src, { recursive: true });
  writeFileSync(join(src, "SKILL.md"), "source-truth");
  const linkPath = join(d, "links", "my-skill");
  createDirLink(src, linkPath);
  assert.equal(isLink(linkPath), true);
  assert.ok(resolveLinkTarget(linkPath));
  assert.equal(removeLinkOnly(linkPath), true);
  assert.equal(isLink(linkPath), false);
  assert.equal(existsSync(join(src, "SKILL.md")), true, "移除連結絕不可傷及源目錄");
});
