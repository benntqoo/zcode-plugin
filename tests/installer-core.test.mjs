// T1：installer/core 單元測試（R1 碼點排序 / R3 包含性與兄弟前綴 / R8 鍵路徑白名單與回滾 / R10 反向用例）。
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { mergeJsonConfigSafe } from "../installer/core/config-merge.mjs";
import {
  atomicWriteFile,
  backupFile,
  createDirLink,
  isLink,
  removeLinkOnly,
  removeOwnedFiles,
  resolveInsideBase,
  resolveLinkTarget,
} from "../installer/core/fs-ops.mjs";
import { hashDirectory, hashFileMap } from "../installer/core/hash.mjs";
import { readLockfile, removeEntry, upsertEntry, writeLockfile } from "../installer/core/lockfile.mjs";

const MADE = [];
const LINKS = [];
function tmp(prefix) {
  const d = mkdtempSync(join(tmpdir(), prefix));
  MADE.push(d);
  return d;
}
process.on("exit", () => {
  for (const l of LINKS) {
    try {
      removeLinkOnly(l);
    } catch {}
  }
  for (const d of MADE) {
    try {
      rmSync(d, { recursive: true, force: true });
    } catch {}
  }
});

test("hash：目錄樹與 fileMap 同碼點序（R1 大小寫混合）；CRLF/LF 歸一；跳過 .git/.mimosa；缺檔或目錄改變雜湊", () => {
  const d = tmp("inst-hash-");
  mkdirSync(join(d, ".git"), { recursive: true });
  mkdirSync(join(d, ".mimosa"), { recursive: true });
  mkdirSync(join(d, "references"), { recursive: true });
  writeFileSync(join(d, ".git", "HEAD"), "ref: refs/heads/main\n");
  writeFileSync(join(d, ".mimosa", "cache.json"), "{}\n");
  // R1 最小回歸對：SKILL.md 與 references/report-template.md 在預設 sort 與 localeCompare 下順序相反
  writeFileSync(join(d, "SKILL.md"), "line1\r\nline2\r\n");
  writeFileSync(join(d, "references", "report-template.md"), "# template\r\n");

  const hDisk = hashDirectory(d);
  const hDiskOwned = hashDirectory(d, ["references/report-template.md", "SKILL.md"]);
  const hMem = hashFileMap({
    "references/report-template.md": "# template\n",
    "SKILL.md": "line1\nline2\n",
  });
  assert.equal(hDisk, hMem);
  assert.equal(hDiskOwned, hMem);

  const hWithMissing = hashDirectory(d, ["SKILL.md", "references/report-template.md", "missing.md"]);
  assert.notEqual(hWithMissing, hDisk);

  // 路徑變成目錄時不應拋 EISDIR，而是回傳不同雜湊
  mkdirSync(join(d, "as-dir"), { recursive: true });
  assert.notEqual(hashDirectory(d, ["SKILL.md", "as-dir"]), hashDirectory(d, ["SKILL.md", "missing"]));
});

test("lockfile：空鎖檔、讀寫、upsert 排序、removeEntry、schemaVersion 與壞 JSON 報錯", () => {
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

  const afterRm = removeEntry(loaded.data, "a:user:plugin:p1");
  assert.deepEqual(afterRm.entries.map((e) => e.id), ["b:user:skill:s2"]);

  // 不受支援的 schemaVersion 必報錯（M27）
  writeFileSync(lp, JSON.stringify({ schemaVersion: 99, entries: [] }), "utf-8");
  assert.match(readLockfile(lp).error, /schemaVersion/);

  writeFileSync(lp, "{broken", "utf-8");
  assert.match(readLockfile(lp).error, /JSON 解析失敗/);
});

test("config-merge 四道閘（R8+R10）：鍵路徑白名單、備份格式、重讀驗證與實際回滾分支", () => {
  const d = tmp("inst-cfg-");
  const cfg = join(d, "config.json");
  const initial = {
    plugins: { enabledPlugins: { "a@mkt": true } },
    hooks: { PreToolUse: [{ matcher: "Bash" }], mine: { SessionStart: [] } },
    mcp: { servers: { codegraph: { enabled: true } } },
  };
  const initialRaw = `${JSON.stringify(initial, null, 2)}\n`;
  writeFileSync(cfg, initialRaw, "utf-8");

  // 正向：只允許改鍵路徑 hooks.mine，保留兄弟 hooks.PreToolUse
  const ok = mergeJsonConfigSafe({
    filePath: cfg,
    allowedPaths: ["hooks.mine"],
    apply: (cur) => ({ ...cur, hooks: { ...cur.hooks, mine: { SessionStart: [{ type: "command", command: "node x.mjs" }] } } }),
    validate: (next) => {
      assert.equal(next.hooks.mine.SessionStart.length, 1);
    },
  });
  assert.equal(ok.changed, true);
  assert.ok(ok.backupPath && /\.bak-\d{8}-\d{6}$/.test(ok.backupPath));
  assert.equal(existsSync(ok.backupPath), true);
  const after = JSON.parse(readFileSync(cfg, "utf-8"));
  assert.deepStrictEqual(after.hooks.PreToolUse, initial.hooks.PreToolUse);
  assert.deepStrictEqual(after.plugins, initial.plugins);

  // R8 反向：allowedPaths 僅限 hooks.mine，若偷改兄弟 hooks.PreToolUse 必拒絕且原檔不動
  const beforeBad = readFileSync(cfg, "utf-8");
  assert.throws(
    () =>
      mergeJsonConfigSafe({
        filePath: cfg,
        allowedPaths: ["hooks.mine"],
        apply: (cur) => ({ ...cur, hooks: { PreToolUse: [], mine: { SessionStart: [] } } }),
      }),
    /越界/,
  );
  assert.equal(readFileSync(cfg, "utf-8"), beforeBad);

  // R10 回滾分支實測（M16/M17/M18）：第一次寫前 validate 放行，第二次重讀 .tmp 後 validate 失敗 → 觸發 catch 回滾並清 .tmp
  let validateCalls = 0;
  assert.throws(
    () =>
      mergeJsonConfigSafe({
        filePath: cfg,
        allowedPaths: ["hooks.mine"],
        apply: (cur) => ({ ...cur, hooks: { ...cur.hooks, mine: { SessionStart: [{ type: "command", command: "node rollback.mjs" }] } } }),
        validate: () => {
          validateCalls += 1;
          if (validateCalls === 2) throw new Error("模擬寫後重讀驗證失敗");
        },
      }),
    /模擬寫後重讀驗證失敗/,
  );
  assert.equal(validateCalls, 2, "寫前與寫後重讀兩次驗證都應執行");
  assert.equal(readFileSync(cfg, "utf-8"), beforeBad, "失敗時必須還原原檔案位元組");
  assert.equal(readdirSync(d).some((n) => n.includes(".tmp.")), false, "失敗時必須清除 .tmp 暫存檔");

  // 目標檔本身已損毀 → 拒絕合併
  const broken = join(d, "broken.json");
  writeFileSync(broken, "{not json", "utf-8");
  assert.throws(
    () => mergeJsonConfigSafe({ filePath: broken, allowedPaths: ["skills.metadataBudget"], apply: (c) => c }),
    /無法解析/,
  );
});

test("fs-ops（R3+R10）：atomicWriteFile、backupFile、owned-only 與包含性校驗（拒 ..／兄弟前綴／連結根）", () => {
  const d = tmp("inst-fs-");
  const atomicTarget = join(d, "atomic.txt");
  atomicWriteFile(atomicTarget, "hello-atomic");
  assert.equal(readFileSync(atomicTarget, "utf-8"), "hello-atomic");
  assert.equal(readdirSync(d).some((n) => n.includes(".tmp.")), false);

  const bak = backupFile(atomicTarget);
  assert.ok(bak && /\.bak-\d{8}-\d{6}$/.test(bak));
  assert.equal(readFileSync(bak, "utf-8"), "hello-atomic");

  const target = join(d, "installed");
  const sibling = join(d, "installed2");
  mkdirSync(join(target, "references"), { recursive: true });
  mkdirSync(sibling, { recursive: true });
  writeFileSync(join(target, "SKILL.md"), "owned");
  writeFileSync(join(target, "references", "report-template.md"), "owned");
  writeFileSync(join(target, "references", "kotlin-android.md"), "user-private-checklist");
  writeFileSync(join(d, "outside.txt"), "precious");
  writeFileSync(join(sibling, "brother.txt"), "brother");

  // R3：含 .. 越界條目必整批拒絕，且不刪任何檔案
  assert.equal(resolveInsideBase(target, "../outside.txt"), null);
  assert.equal(resolveInsideBase(target, "../installed2/brother.txt"), null);
  assert.throws(() => removeOwnedFiles(target, ["SKILL.md", "../outside.txt"]), /越界/);
  assert.equal(existsSync(join(d, "outside.txt")), true, "目標外檔案絕不可被刪");
  assert.equal(existsSync(join(target, "SKILL.md")), true, "預檢失敗時不應部分刪除");
  assert.equal(existsSync(join(sibling, "brother.txt")), true, "同前綴兄弟目錄絕不可被刪");

  // 正常 owned-only 清理保留未登記檔案
  const removed = removeOwnedFiles(target, ["SKILL.md", "references/report-template.md"]);
  assert.equal(removed, 2);
  assert.equal(existsSync(join(target, "SKILL.md")), false);
  assert.equal(existsSync(join(target, "references", "kotlin-android.md")), true);

  // R3：目標根目錄本身是 junction 時拒絕 removeOwnedFiles
  const src = join(d, "source-skill");
  mkdirSync(src, { recursive: true });
  writeFileSync(join(src, "SKILL.md"), "source-truth");
  const linkPath = join(d, "links", "my-skill");
  createDirLink(src, linkPath);
  LINKS.push(linkPath);
  assert.throws(() => removeOwnedFiles(linkPath, ["SKILL.md"]), /符號連結/);
  assert.equal(existsSync(join(src, "SKILL.md")), true);
  assert.equal(isLink(linkPath), true);
  assert.ok(resolveLinkTarget(linkPath));
  assert.equal(removeLinkOnly(linkPath), true);
  assert.equal(isLink(linkPath), false);
  assert.equal(existsSync(join(src, "SKILL.md")), true);
});
