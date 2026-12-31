// installer/core/planner.mjs — 執行 install / update / uninstall / diff 計畫。
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createDirLink, isLink, removeLinkOnly, removeOwnedFiles, resolveLinkTarget } from "./fs-ops.mjs";
import { hashDirectory, hashFileMap } from "./hash.mjs";
import { entryId, readLockfile, removeEntry, upsertEntry, writeLockfile } from "./lockfile.mjs";

export class ConflictError extends Error {
  constructor(message) {
    super(message);
    this.code = "CONFLICT";
    this.exitCode = 3;
  }
}

/** 執行單一或多個計畫動作（install / update 共用）。 */
export function executeActions(actions, { lockPath, sourceRepo, dryRun = false, force = false, updateOnly = false }) {
  const loaded = readLockfile(lockPath, sourceRepo);
  if (loaded.error) throw new Error(loaded.error);
  let lock = loaded.data;
  const results = [];

  for (const act of actions) {
    const id = entryId(act);
    const prev = lock.entries.find((e) => e.id === id) ?? null;

    if (updateOnly) {
      if (!prev) {
        results.push({ id, status: "skipped", reason: "尚未安裝（update 只更新已裝項目）" });
        continue;
      }
      if (!force && prev.sourceSha256 === act.sourceSha256 && prev.renderedSha256 === act.renderedSha256) {
        results.push({ id, status: "unchanged", reason: "源與渲染雜湊皆已對齊" });
        continue;
      }
    }

    // 衝突保護：目標已存在且不屬於鎖檔登記項目（未給 --force 則 exit 3 拒覆蓋）
    const targetExists = existsSync(act.targetPath) || isLink(act.targetPath);
    if (targetExists && !prev && !force) {
      throw new ConflictError(`目標位置已存在且未登記於鎖檔（請確認或加 --force）：${act.targetPath}`);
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
      if (isLink(act.targetPath)) removeLinkOnly(act.targetPath);
      else if (existsSync(act.targetPath) && force) rmSync(act.targetPath, { recursive: true, force: true });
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

    // render + copy 模式：先清掉上一次登記的 ownedFiles（保留使用者未登記檔案），再寫入新檔
    if (prev && prev.mode === "copy" && Array.isArray(prev.ownedFiles)) {
      const nextSet = new Set(Object.keys(act.files ?? {}));
      const stale = prev.ownedFiles.filter((f) => !nextSet.has(f));
      if (stale.length) removeOwnedFiles(act.targetPath, stale);
    } else if (isLink(act.targetPath)) {
      removeLinkOnly(act.targetPath);
    }

    const ownedFiles = Object.keys(act.files ?? {}).sort();
    for (const rel of ownedFiles) {
      const abs = join(act.targetPath, ...rel.split("/"));
      mkdirSync(dirname(abs), { recursive: true });
      const data = act.files[rel];
      writeFileSync(abs, data, typeof data === "string" ? "utf-8" : undefined);
    }
    const renderedSha256 = hashFileMap(act.files ?? {});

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

  if (!dryRun) {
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
    let installDrifted = false;
    if (prev.mode === "junction") {
      const resolved = resolveLinkTarget(prev.targetPath);
      installDrifted = !resolved || resolve(resolved).toLowerCase() !== resolve(prev.linkTarget).toLowerCase();
    } else {
      const actualHash = hashDirectory(prev.targetPath, prev.ownedFiles);
      installDrifted = actualHash !== prev.renderedSha256;
    }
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
