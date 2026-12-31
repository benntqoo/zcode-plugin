// installer/core/config-merge.mjs — 宿主 JSON 設定安全合併四道閘：
//   1. 寫前強制備份（<file>.bak-<ts>）；
//   2. 白名單鍵路徑合併（只動 allowedTopKeys，絕不碰其餘頂層段）；
//   3. 寫入 .tmp 後立刻 JSON.parse + 自訂 validate + 驗證「移除白名單鍵後與備份 deepStrictEqual」；
//   4. 通過才原子 rename；任一步失敗自動回滾備份並拋錯。
import assert from "node:assert/strict";
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { backupFile } from "./fs-ops.mjs";

function omitKeys(obj, keys) {
  const out = {};
  const skip = new Set(keys);
  for (const [k, v] of Object.entries(obj ?? {})) {
    if (!skip.has(k)) out[k] = v;
  }
  return out;
}

/**
 * 安全合併 JSON 設定檔。
 * @param {object} opts
 * @param {string} opts.filePath
 * @param {string[]} opts.allowedTopKeys  允許修改的頂層鍵白名單
 * @param {(current: object) => object} opts.apply  回傳修改後的完整物件（僅可變動 allowedTopKeys）
 * @param {(next: object) => void} [opts.validate]  額外型別/語義斷言（例如 skills.metadataBudget 為裸正數）
 * @param {boolean} [opts.dryRun]
 */
export function mergeJsonConfigSafe({ filePath, allowedTopKeys, apply, validate, dryRun = false }) {
  if (!Array.isArray(allowedTopKeys) || allowedTopKeys.length === 0) {
    throw new Error("mergeJsonConfigSafe 需要非空的 allowedTopKeys 白名單");
  }

  const existed = existsSync(filePath);
  let before = {};
  if (existed) {
    try {
      before = JSON.parse(readFileSync(filePath, "utf-8"));
    } catch (err) {
      throw new Error(`目標設定檔既有 JSON 已損毀，拒絕合併：${filePath}（${err.message}）`);
    }
    if (!before || typeof before !== "object" || Array.isArray(before)) {
      throw new Error(`目標設定檔頂層必須是 JSON 物件：${filePath}`);
    }
  }

  const next = apply(structuredClone(before));
  if (!next || typeof next !== "object" || Array.isArray(next)) {
    throw new Error("合併結果必須是 JSON 物件");
  }

  // 閘 2：檢查未列入白名單的所有頂層鍵未被觸動
  assert.deepStrictEqual(
    omitKeys(next, allowedTopKeys),
    omitKeys(before, allowedTopKeys),
    `設定合併越界：改動了白名單（${allowedTopKeys.join(", ")}）以外的頂層鍵`,
  );

  // 閘 3a：自訂語義檢查（寫前先查一次）
  if (typeof validate === "function") validate(next);

  const serialized = `${JSON.stringify(next, null, 2)}\n`;
  if (dryRun) {
    return { changed: JSON.stringify(before) !== JSON.stringify(next), backupPath: null, dryRun: true };
  }

  // 閘 1：寫前強制備份
  mkdirSync(dirname(filePath), { recursive: true });
  const backupPath = existed ? backupFile(filePath) : null;
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;

  try {
    writeFileSync(tmpPath, serialized, "utf-8");
    // 閘 3b：重讀暫存檔並做 JSON.parse + 未改區塊 deepStrictEqual + 自訂 validate
    const reparsed = JSON.parse(readFileSync(tmpPath, "utf-8"));
    assert.deepStrictEqual(
      omitKeys(reparsed, allowedTopKeys),
      omitKeys(before, allowedTopKeys),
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
