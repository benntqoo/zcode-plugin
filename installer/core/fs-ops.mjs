// installer/core/fs-ops.mjs — 原子寫入、寫前備份、安全 junction/symlink 建立與 owned-only 清理。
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
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";

/** 原子寫檔：先寫 .tmp.<pid> 再 rename，避免半截檔。 */
export function atomicWriteFile(filePath, content) {
  mkdirSync(dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  writeFileSync(tmp, content, typeof content === "string" ? "utf-8" : undefined);
  renameSync(tmp, filePath);
}

/** 建立時間戳備份，並確認備份存在；原檔不存在時回傳 null。 */
export function backupFile(filePath, stamp = null) {
  if (!existsSync(filePath)) return null;
  const ts =
    stamp ??
    new Date()
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d+Z$/, "Z");
  const backupPath = `${filePath}.bak-${ts}`;
  copyFileSync(filePath, backupPath);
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
    // 某些舊版 Windows Junction 需 rmdirSync 移除重解析點本體（不會動目標內容）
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
 * 嚴格 owned-only 清理：只刪除 ownedFiles 列表內檔案，並由下而上嘗試刪除已清空的空目錄。
 * 絕不刪除任何未登記於 ownedFiles 的使用者檔案。
 */
export function removeOwnedFiles(baseDir, ownedFiles) {
  let removed = 0;
  const dirs = new Set();
  for (const rel of ownedFiles) {
    const abs = join(baseDir, ...rel.split("/"));
    if (existsSync(abs) || isLink(abs)) {
      if (isLink(abs)) removeLinkOnly(abs);
      else rmSync(abs, { force: true });
      removed += 1;
    }
    let d = dirname(abs);
    while (d.length >= resolve(baseDir).length && d.startsWith(resolve(baseDir))) {
      dirs.add(d);
      const parent = dirname(d);
      if (parent === d) break;
      d = parent;
    }
  }
  // 由深到淺移除空目錄（若內含未登記檔案，readdirSync 非空則保留）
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
