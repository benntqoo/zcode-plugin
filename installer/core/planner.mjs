// installer/core/planner.mjs — 交易式預檢（R2）＋暫存原子切換（R4）＋裝態漂移修復（R5）＋owned-only 卸載。
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import {
  createDirLink,
  formatBackupStamp,
  isLink,
  removeLinkOnly,
  removeOwnedFiles,
  resolveInsideBase,
  resolveLinkTarget,
} from "./fs-ops.mjs";
import { codePointSort, hashDirectory, hashFileMap } from "./hash.mjs";
import { entryId, readLockfile, removeEntry, upsertEntry, writeLockfile } from "./lockfile.mjs";

export class ConflictError extends Error {
  constructor(message) {
    super(message);
    this.code = "CONFLICT";
    this.exitCode = 3;
  }
}

const samePath = (a, b) =>
  process.platform === "win32" ? resolve(a).toLowerCase() === resolve(b).toLowerCase() : resolve(a) === resolve(b);

function isInstallDrifted(prev) {
  if (!prev) return false;
  if (prev.mode === "junction") {
    if (!isLink(prev.targetPath)) return true;
    const resolved = resolveLinkTarget(prev.targetPath);
    return !resolved || !prev.linkTarget || !samePath(resolved, prev.linkTarget);
  }
  if (!existsSync(prev.targetPath) || isLink(prev.targetPath)) return true;
  return hashDirectory(prev.targetPath, prev.ownedFiles) !== prev.renderedSha256;
}

/** R4：把全部檔案先寫入同目錄暫存夾並驗證全部 JSON 可解析，再回傳暫存夾路徑與渲染雜湊。 */
function stageCopyFiles(act) {
  const stageDir = `${act.targetPath}.tmp-${act.name}-${process.pid}-${Date.now()}`;
  const ownedFiles = Object.keys(act.files ?? {}).sort(codePointSort);
  try {
    mkdirSync(stageDir, { recursive: true });
    for (const rel of ownedFiles) {
      const abs = resolveInsideBase(stageDir, rel);
      if (!abs) throw new Error(`非法目標檔案路徑：${rel}`);
      mkdirSync(dirname(abs), { recursive: true });
      const data = act.files[rel];
      writeFileSync(abs, data, typeof data === "string" ? "utf-8" : undefined);
      if (rel.endsWith(".json")) {
        JSON.parse(readFileSync(abs, "utf-8"));
      }
    }
    const renderedSha256 = hashFileMap(act.files ?? {});
    return { stageDir, ownedFiles, renderedSha256 };
  } catch (err) {
    try {
      rmSync(stageDir, { recursive: true, force: true });
    } catch {}
    throw err;
  }
}

/** N1：不帶任何跳過表（包含 .git / node_modules / .mimosa / __pycache__）列出目錄內全部非目錄條目；不穿透符號連結。 */
function walkAllEntriesNoSkip(dir, base = dir) {
  if (!existsSync(dir) || isLink(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir).sort(codePointSort)) {
    const abs = join(dir, name);
    const st = lstatSync(abs);
    if (st.isDirectory()) {
      out.push(...walkAllEntriesNoSkip(abs, base));
    } else {
      out.push(relative(base, abs).split(sep).join("/"));
    }
  }
  return out.sort(codePointSort);
}

/** 判斷目標目錄是否含有未登記於 prevOwned 的使用者檔案（不跳過任何子目錄）。 */
function hasUnownedFiles(targetPath, prevOwned) {
  if (!existsSync(targetPath) || isLink(targetPath)) return false;
  const ownedSet = new Set(prevOwned ?? []);
  const current = walkAllEntriesNoSkip(targetPath);
  return current.some((rel) => !ownedSet.has(rel));
}

/** 檢查 rel 是否與 nextSet 內的檔案路徑碰撞（同路徑、或以其為父路徑）。 */
function collidesWithPlannedFile(rel, nextSet) {
  if (nextSet.has(rel)) return true;
  for (const planned of nextSet) {
    if (rel.startsWith(`${planned}/`) || planned.startsWith(`${rel}/`)) return true;
  }
  return false;
}

/** 執行單一或多個計畫動作（install / update 共用）。 */
export function executeActions(actions, { lockPath, sourceRepo, dryRun = false, force = false, updateOnly = false }) {
  const loaded = readLockfile(lockPath, sourceRepo);
  if (loaded.error) throw new Error(loaded.error);
  let lock = loaded.data;

  // R2：交易式唯讀預檢 —— 先掃完全部動作再動手寫任何檔案，確保 exit 3 零孤兒副作用
  const prepared = [];
  for (const act of actions) {
    const id = entryId(act);
    const prev = lock.entries.find((e) => e.id === id) ?? null;

    if (updateOnly) {
      if (!prev) {
        prepared.push({ act, id, prev, skipStatus: "skipped", skipReason: "尚未安裝（update 只更新已裝項目）" });
        continue;
      }
      const drifted = isInstallDrifted(prev);
      if (
        !force &&
        prev.mode === act.mode &&
        prev.sourceSha256 === act.sourceSha256 &&
        prev.renderedSha256 === act.renderedSha256 &&
        !drifted
      ) {
        prepared.push({ act, id, prev, skipStatus: "unchanged", skipReason: "源、渲染與安裝態雜湊皆已對齊" });
        continue;
      }
    }

    const targetExists = existsSync(act.targetPath) || isLink(act.targetPath);
    if (targetExists && !prev && !force) {
      throw new ConflictError(`目標位置已存在且未登記於鎖檔（請確認或加 --force）：${act.targetPath}`);
    }
    if (act.mode === "junction" && !existsSync(act.linkTarget)) {
      throw new Error(`連結目標源目錄不存在：${act.linkTarget}`);
    }
    if (act.mode === "junction" && prev && prev.mode === "copy" && hasUnownedFiles(act.targetPath, prev.ownedFiles) && !force) {
      throw new ConflictError(`目標目錄含未登記檔案，無法從 copy 切換為 junction（請先移走或加 --force）：${act.targetPath}`);
    }
    prepared.push({ act, id, prev, skipStatus: null });
  }

  const results = [];
  for (const item of prepared) {
    const { act, id, prev, skipStatus, skipReason } = item;
    if (skipStatus) {
      results.push({ id, status: skipStatus, reason: skipReason });
      continue;
    }

    if (dryRun) {
      results.push({
        id,
        status: prev ? "would-update" : "would-install",
        mode: act.mode,
        targetPath: act.targetPath,
        version: act.version,
        fileCount: act.mode === "copy" ? Object.keys(act.files ?? {}).length : 0,
        linkTarget: act.mode === "junction" ? act.linkTarget : null,
        degraded: act.degraded ?? [],
      });
      continue;
    }

    if (act.mode === "junction") {
      if (isLink(act.targetPath)) {
        removeLinkOnly(act.targetPath);
      } else if (existsSync(act.targetPath)) {
        if (prev && prev.mode === "copy") {
          removeOwnedFiles(act.targetPath, prev.ownedFiles ?? []);
        }
        if (existsSync(act.targetPath)) {
          if (force) rmSync(act.targetPath, { recursive: true, force: true });
          else throw new ConflictError(`目標位置仍有殘留檔案，無法建立連結：${act.targetPath}`);
        }
      }
      createDirLink(act.linkTarget, act.targetPath);

      const entry = {
        id,
        harness: act.harness,
        scope: act.scope,
        kind: act.kind,
        name: act.name,
        version: act.version,
        mode: "junction",
        targetPath: act.targetPath,
        linkTarget: resolve(act.linkTarget),
        sourceSha256: act.sourceSha256,
        renderedSha256: act.sourceSha256,
        ownedFiles: [],
        ownedLinks: [act.targetPath],
        configPatches: [],
        degraded: act.degraded ?? [],
        installedAt: prev?.installedAt ?? new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      lock = upsertEntry(lock, entry);
      results.push({ id, status: prev ? "updated" : "installed", mode: "junction", targetPath: act.targetPath, degraded: entry.degraded });
      continue;
    }

    // R4 + N1：copy 模式先暫存驗證，並把目標目錄內的未登記使用者檔（含 .git / node_modules 與未登記目錄 --force）
    // 複製進暫存夾，再統一做整目錄原子切換（失敗自動回滾），確保不刪未登記檔且無半新半舊狀態。
    const { stageDir, ownedFiles, renderedSha256 } = stageCopyFiles(act);
    const bakDir = `${act.targetPath}.bak-${formatBackupStamp()}-${process.pid}`;
    let movedOld = false;
    try {
      if (existsSync(act.targetPath) && !isLink(act.targetPath)) {
        const prevOwnedSet = new Set(prev?.mode === "copy" ? prev.ownedFiles ?? [] : []);
        const nextSet = new Set(ownedFiles);
        const unowned = walkAllEntriesNoSkip(act.targetPath).filter(
          (rel) => !prevOwnedSet.has(rel) && !collidesWithPlannedFile(rel, nextSet),
        );
        for (const rel of unowned) {
          const srcAbs = resolveInsideBase(act.targetPath, rel);
          const dstAbs = resolveInsideBase(stageDir, rel);
          if (!srcAbs || !dstAbs) continue;
          mkdirSync(dirname(dstAbs), { recursive: true });
          cpSync(srcAbs, dstAbs, { verbatimSymlinks: true });
        }
      }

      if (isLink(act.targetPath)) {
        removeLinkOnly(act.targetPath);
      } else if (existsSync(act.targetPath)) {
        renameSync(act.targetPath, bakDir);
        movedOld = true;
      }
      mkdirSync(dirname(act.targetPath), { recursive: true });
      renameSync(stageDir, act.targetPath);
      if (movedOld) rmSync(bakDir, { recursive: true, force: true });
    } catch (err) {
      try {
        if (existsSync(stageDir)) rmSync(stageDir, { recursive: true, force: true });
        if (movedOld && !existsSync(act.targetPath) && existsSync(bakDir)) renameSync(bakDir, act.targetPath);
      } catch {}
      throw err;
    }

    const entry = {
      id,
      harness: act.harness,
      scope: act.scope,
      kind: act.kind,
      name: act.name,
      version: act.version,
      mode: "copy",
      targetPath: act.targetPath,
      sourceSha256: act.sourceSha256,
      renderedSha256,
      ownedFiles,
      ownedLinks: [],
      configPatches: [],
      degraded: act.degraded ?? [],
      installedAt: prev?.installedAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    lock = upsertEntry(lock, entry);
    results.push({
      id,
      status: prev ? "updated" : "installed",
      mode: "copy",
      targetPath: act.targetPath,
      fileCount: ownedFiles.length,
      degraded: entry.degraded,
    });
  }

  const mutated = results.some((r) => r.status === "installed" || r.status === "updated");
  if (!dryRun && mutated) {
    lock.sourceRepo = sourceRepo;
    writeLockfile(lockPath, lock);
  }
  return { lockPath, dryRun, results };
}

/** 嚴格 owned-only 卸載：僅刪除鎖檔中登記的檔案與連結，絕不刪除未登記檔案。 */
export function executeUninstall({ lockPath, harness = null, scope = null, only = null, dryRun = false }) {
  const loaded = readLockfile(lockPath);
  if (loaded.error) throw new Error(loaded.error);
  let lock = loaded.data;

  const onlySet = only && only.length ? new Set(only) : null;
  const targets = lock.entries.filter((e) => {
    if (harness && harness !== "all" && e.harness !== harness) return false;
    if (scope && e.scope !== scope) return false;
    if (onlySet && !onlySet.has(e.name)) return false;
    return true;
  });

  const results = [];
  for (const e of targets) {
    if (dryRun) {
      results.push({
        id: e.id,
        status: "would-uninstall",
        mode: e.mode,
        targetPath: e.targetPath,
        ownedFiles: e.ownedFiles?.length ?? 0,
        ownedLinks: e.ownedLinks?.length ?? 0,
      });
      continue;
    }
    let removed = 0;
    if (e.mode === "junction") {
      for (const l of e.ownedLinks ?? [e.targetPath]) {
        if (removeLinkOnly(l)) removed += 1;
      }
    } else {
      removed = removeOwnedFiles(e.targetPath, e.ownedFiles ?? []);
    }
    lock = removeEntry(lock, e.id);
    results.push({ id: e.id, status: "uninstalled", mode: e.mode, targetPath: e.targetPath, removed });
  }

  if (!dryRun && targets.length > 0) writeLockfile(lockPath, lock);
  return { lockPath, dryRun, results };
}

/** 唯讀比對鎖檔與當前倉內源／安裝態差異。 */
export function computeDiff(actions, { lockPath }) {
  const loaded = readLockfile(lockPath);
  if (loaded.error) throw new Error(loaded.error);
  const lock = loaded.data;
  const diffs = [];

  for (const act of actions) {
    const id = entryId(act);
    const prev = lock.entries.find((e) => e.id === id);
    if (!prev) {
      diffs.push({ id, state: "not-installed", targetPath: act.targetPath });
      continue;
    }
    const sourceChanged = prev.sourceSha256 !== act.sourceSha256;
    const installDrifted = isInstallDrifted(prev);
    const state =
      !sourceChanged && !installDrifted
        ? "in-sync"
        : sourceChanged && installDrifted
          ? "source-and-install-drifted"
          : sourceChanged
            ? "source-updated"
            : "install-drifted";
    diffs.push({ id, state, targetPath: prev.targetPath, sourceChanged, installDrifted });
  }
  return diffs;
}
