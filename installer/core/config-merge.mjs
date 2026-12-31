// installer/core/config-merge.mjs — 宿主 JSON 設定安全合併四道閘（R8 鍵路徑級白名單）：
//   1. 寫前強制備份並驗證大小（<file>.bak-YYYYMMDD-HHMMSS）；
//   2. 白名單鍵路徑合併（支援點分路徑如 "hooks.memory-loop-session"、"plugins.memory-loop.enabled"，
//      移除白名單鍵路徑後所有其餘鍵與兄弟條目必須與備份 deepStrictEqual）；
//   3. 寫入 .tmp 後重讀 JSON.parse + 未改區塊 deepStrictEqual + 自訂 validate；
//   4. 通過才原子 rename；任一步失敗自動從備份回滾並拋錯。
import assert from "node:assert/strict";
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { backupFile } from "./fs-ops.mjs";

function deletePath(obj, dotPath) {
  const parts = String(dotPath).split(".").filter(Boolean);
  if (parts.length === 0 || !obj || typeof obj !== "object") return;
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const k = parts[i];
    if (!cur[k] || typeof cur[k] !== "object") return;
    cur = cur[k];
  }
  delete cur[parts[parts.length - 1]];
}

function omitPaths(obj, paths) {
  const clone = structuredClone(obj ?? {});
  for (const p of paths) deletePath(clone, p);
  return clone;
}

/**
 * 安全合併 JSON 設定檔。
 * @param {object} opts
 * @param {string} opts.filePath
 * @param {string[]} [opts.allowedPaths]    允許修改的點分鍵路徑白名單（如 ["skills.metadataBudget"]）
 * @param {string[]} [opts.allowedTopKeys]  相容舊參數名（等同單段 allowedPaths）
 * @param {(current: object) => object} opts.apply
 * @param {(next: object) => void} [opts.validate]
 * @param {boolean} [opts.dryRun]
 */
export function mergeJsonConfigSafe({ filePath, allowedPaths, allowedTopKeys, apply, validate, dryRun = false }) {
  const paths = Array.isArray(allowedPaths) && allowedPaths.length ? allowedPaths : allowedTopKeys;
  if (!Array.isArray(paths) || paths.length === 0) {
    throw new Error("mergeJsonConfigSafe 需要非空的 allowedPaths 白名單");
  }

  const existed = existsSync(filePath);
  let before = {};
  if (existed) {
    try {
      before = JSON.parse(readFileSync(filePath, "utf-8"));
    } catch (err) {
      throw new Error(`目標設定檔既有 JSON 無法解析，拒絕合併：${filePath}（${err.message}）`);
    }
    if (!before || typeof before !== "object" || Array.isArray(before)) {
      throw new Error(`目標設定檔頂層必須是 JSON 物件：${filePath}`);
    }
  }

  const next = apply(structuredClone(before));
  if (!next || typeof next !== "object" || Array.isArray(next)) {
    throw new Error("合併結果必須是 JSON 物件");
  }

  // 閘 2：檢查白名單鍵路徑以外的所有鍵與兄弟條目未被觸動
  assert.deepStrictEqual(
    omitPaths(next, paths),
    omitPaths(before, paths),
    `設定合併越界：改動了白名單路徑（${paths.join(", ")}）以外的設定`,
  );

  // 閘 3a：寫前語義驗證
  if (typeof validate === "function") validate(next);

  const serialized = `${JSON.stringify(next, null, 2)}\n`;
  if (dryRun) {
    return { changed: JSON.stringify(before) !== JSON.stringify(next), backupPath: null, dryRun: true };
  }

  // 閘 1：寫前強制備份並驗證備份大小
  mkdirSync(dirname(filePath), { recursive: true });
  const backupPath = existed ? backupFile(filePath) : null;
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;

  try {
    writeFileSync(tmpPath, serialized, "utf-8");
    // 閘 3b：重讀暫存檔做 JSON.parse + 未改區塊 deepStrictEqual + 自訂 validate
    const reparsed = JSON.parse(readFileSync(tmpPath, "utf-8"));
    assert.deepStrictEqual(
      omitPaths(reparsed, paths),
      omitPaths(before, paths),
      "重讀暫存檔後發現非白名單區塊漂移",
    );
    if (typeof validate === "function") validate(reparsed);
    // 閘 4：原子替換
    renameSync(tmpPath, filePath);
    return { changed: JSON.stringify(before) !== JSON.stringify(reparsed), backupPath, dryRun: false };
  } catch (err) {
    try {
      if (existsSync(tmpPath)) rmSync(tmpPath, { force: true });
      if (backupPath && existsSync(backupPath)) copyFileSync(backupPath, filePath);
    } catch {
      // 盡力回滾
    }
    throw err;
  }
}
