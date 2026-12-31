// installer/core/lockfile.mjs — 獨立鎖檔讀寫（P2：預設 ~/.agents/.zcode-harness-lock.json，與 npx skills 隔離）。
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { atomicWriteFile } from "./fs-ops.mjs";

export const LOCK_SCHEMA_VERSION = 1;

export function defaultLockPath({ scope = "user", homeDir = homedir(), projectRoot = process.cwd() } = {}) {
  return scope === "project"
    ? join(projectRoot, ".agents", ".harness-lock.json")
    : join(homeDir, ".agents", ".zcode-harness-lock.json");
}

export function emptyLock(sourceRepo = "") {
  return {
    schemaVersion: LOCK_SCHEMA_VERSION,
    sourceRepo,
    updatedAt: new Date().toISOString(),
    entries: [],
  };
}

/** 讀取鎖檔；不存在回傳 { exists: false, data: emptyLock() }，格式錯誤回傳 { exists: true, error }。 */
export function readLockfile(lockPath, sourceRepo = "") {
  if (!existsSync(lockPath)) {
    return { exists: false, data: emptyLock(sourceRepo), error: null };
  }
  try {
    const raw = readFileSync(lockPath, "utf-8");
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object" || data.schemaVersion !== LOCK_SCHEMA_VERSION || !Array.isArray(data.entries)) {
      return { exists: true, data: null, error: `鎖檔格式不符或 schemaVersion 不受支援：${lockPath}` };
    }
    return { exists: true, data, error: null };
  } catch (err) {
    return { exists: true, data: null, error: `鎖檔 JSON 解析失敗：${String(err?.message ?? err)}` };
  }
}

export function writeLockfile(lockPath, lockData) {
  const out = {
    schemaVersion: LOCK_SCHEMA_VERSION,
    sourceRepo: lockData.sourceRepo ?? "",
    updatedAt: new Date().toISOString(),
    entries: [...(lockData.entries ?? [])].sort((a, b) => String(a.id).localeCompare(String(b.id))),
  };
  atomicWriteFile(lockPath, `${JSON.stringify(out, null, 2)}\n`);
  return out;
}

export function entryId({ harness, scope, kind, name }) {
  return `${harness}:${scope}:${kind}:${name}`;
}

export function upsertEntry(lockData, entry) {
  const entries = (lockData.entries ?? []).filter((e) => e.id !== entry.id);
  entries.push(entry);
  return { ...lockData, entries };
}

export function removeEntry(lockData, id) {
  return { ...lockData, entries: (lockData.entries ?? []).filter((e) => e.id !== id) };
}
