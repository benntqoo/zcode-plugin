// installer/core/fs-ops.mjs — 原子寫入、寫前備份與大小校驗、安全 junction/symlink、含包含性校驗的 owned-only 清理。
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readlinkSync,
  realpathSync,
  renameSync,
  rmdirSync,
  rmSync,
  statSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve, sep } from "node:path";

/** 原子寫檔：先寫 .tmp.<pid> 再 rename，避免半截檔。 */
export function atomicWriteFile(filePath, content) {
  mkdirSync(dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  writeFileSync(tmp, content, typeof content === "string" ? "utf-8" : undefined);
  renameSync(tmp, filePath);
}

/** 格式化備份時間戳（YYYYMMDD-HHMMSS，UTC）。 */
export function formatBackupStamp(date = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return (
    `${date.getUTCFullYear()}${p(date.getUTCMonth() + 1)}${p(date.getUTCDate())}-` +
    `${p(date.getUTCHours())}${p(date.getUTCMinutes())}${p(date.getUTCSeconds())}`
  );
}

/** 建立時間戳備份並驗證備份存在且大小與來源一致（非空來源必大於 0）；原檔不存在時回傳 null。 */
export function backupFile(filePath, stamp = null) {
  if (!existsSync(filePath)) return null;
  const srcSize = statSync(filePath).size;
  const ts = stamp ?? formatBackupStamp();
  const backupPath = `${filePath}.bak-${ts}`;
  copyFileSync(filePath, backupPath);
  if (!existsSync(backupPath)) {
    throw new Error(`備份驗證失敗：備份檔未產生（${backupPath}）`);
  }
  const bakSize = statSync(backupPath).size;
  if (bakSize !== srcSize || (srcSize > 0 && bakSize === 0)) {
    throw new Error(`備份驗證失敗：大小不符（來源 ${srcSize} B，備份 ${bakSize} B）`);
  }
  return backupPath;
}

/** 建立目錄連結：Windows 用 Junction（免管理員權限），POSIX 用 dir symlink。 */
export function createDirLink(targetDir, linkPath) {
  mkdirSync(dirname(linkPath), { recursive: true });
  const type = process.platform === "win32" ? "junction" : "dir";
  symlinkSync(resolve(targetDir), linkPath, type);
}

/** 安全判定路徑是否為符號連結／Junction（不跟隨目標）。 */
export function isLink(p) {
  try {
    return lstatSync(p).isSymbolicLink();
  } catch {
    return false;
  }
}

/** 安全移除單一連結本體（絕不遞迴進入連結目標）。 */
export function removeLinkOnly(linkPath) {
  if (!isLink(linkPath)) return false;
  try {
    unlinkSync(linkPath);
    return true;
  } catch {
    rmdirSync(linkPath);
    return true;
  }
}

/** 解析連結指向的真實絕對路徑；若斷鏈回傳 null。 */
export function resolveLinkTarget(linkPath) {
  if (!isLink(linkPath)) return null;
  try {
    return realpathSync(linkPath);
  } catch {
    return null;
  }
}

/** 讀取連結原始宣告目標（即便斷鏈也可讀）。 */
export function rawLinkTarget(linkPath) {
  if (!isLink(linkPath)) return null;
  try {
    return readlinkSync(linkPath);
  } catch {
    return null;
  }
}

/**
 * R3 包含性校驗：驗證相對路徑 rel 解析後嚴格落在 baseDir 之內（含分隔符邊界，杜絕 .. 穿越與同前綴兄弟目錄）。
 * 不合法時回傳 null。
 */
export function resolveInsideBase(baseDir, rel) {
  if (typeof rel !== "string" || !rel.trim()) return null;
  const norm = rel.replace(/\\/g, "/");
  if (norm.startsWith("/") || /^[a-zA-Z]:/.test(norm)) return null;
  const parts = norm.split("/");
  if (parts.some((seg) => seg === "" || seg === "." || seg === "..")) return null;
  const base = resolve(baseDir);
  const abs = resolve(base, ...parts);
  const prefix = base.endsWith(sep) ? base : base + sep;
  if (!abs.startsWith(prefix)) return null;
  return abs;
}

/**
 * 嚴格 owned-only 清理：
 *   1. 拒絕 baseDir 本身為符號連結／junction（避免透過連結誤刪連結目標）；
 *   2. 預先對全部 ownedFiles 做包含性校驗（任一越界即拋錯、一檔不刪）；
 *   3. 只刪除 ownedFiles 列表內檔案，並由深到淺移除 baseDir 境內的已清空目錄。
 */
export function removeOwnedFiles(baseDir, ownedFiles) {
  if (isLink(baseDir)) {
    throw new Error(`拒絕清理：目標根目錄本身是符號連結／junction（${baseDir}）`);
  }
  const base = resolve(baseDir);
  const prefix = base.endsWith(sep) ? base : base + sep;

  // 先全量校驗再動手，確保越界條目零副作用
  const targets = [];
  for (const rel of ownedFiles) {
    const abs = resolveInsideBase(base, rel);
    if (!abs) {
      throw new Error(`拒絕清理：ownedFiles 條目越界或非法（${rel} ∉ ${base}）`);
    }
    targets.push(abs);
  }

  let removed = 0;
  const dirs = new Set();
  for (const abs of targets) {
    if (existsSync(abs) || isLink(abs)) {
      if (isLink(abs)) removeLinkOnly(abs);
      else rmSync(abs, { force: true });
      removed += 1;
    }
    let d = dirname(abs);
    while (d === base || d.startsWith(prefix)) {
      dirs.add(d);
      if (d === base) break;
      const parent = dirname(d);
      if (parent === d) break;
      d = parent;
    }
  }
  const sortedDirs = [...dirs].sort((a, b) => b.length - a.length);
  for (const d of sortedDirs) {
    try {
      if (existsSync(d) && !isLink(d) && readdirSync(d).length === 0) rmdirSync(d);
    } catch {
      // 非空或無權限則保留
    }
  }
  return removed;
}
