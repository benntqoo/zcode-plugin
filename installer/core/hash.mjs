// installer/core/hash.mjs — 確定性目錄樹與記憶體檔案集 SHA-256。
// 忽略 .git / .mimosa / __pycache__，統一以碼點序排序，文本檔 CRLF 正規化為 LF 以跨平台一致。
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

export const SKIP_DIRS = new Set([".git", ".mimosa", "__pycache__", "node_modules"]);

const TEXT_EXT_RE = /\.(?:md|mjs|js|cjs|json|jsonc|txt|sh|ps1|yaml|yml|toml|css|html|svg)$/i;

/** 跨 locale 確定性碼點比較器（hashDirectory 與 hashFileMap 共用，杜絕排序口徑漂移）。 */
export const codePointSort = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function normalizeBytes(rel, buf) {
  if (!TEXT_EXT_RE.test(rel)) return buf;
  const text = buf.toString("utf-8").replace(/\r\n/g, "\n");
  return Buffer.from(text, "utf-8");
}

/** 列出目錄下全部相對檔案路徑（POSIX 正斜線、碼點排序）。 */
export function walkRelativeFiles(dir, base = dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir).sort(codePointSort)) {
    if (SKIP_DIRS.has(name)) continue;
    const abs = join(dir, name);
    const st = statSync(abs);
    if (st.isDirectory()) out.push(...walkRelativeFiles(abs, base));
    else out.push(relative(base, abs).split(sep).join("/"));
  }
  return out.sort(codePointSort);
}

/** 計算磁碟目錄樹的 SHA-256；若指定 ownedFiles 則只計該白名單檔案（缺檔或路徑變成目錄會納入標記）。 */
export function hashDirectory(dir, ownedFiles = null) {
  const h = createHash("sha256");
  const files = ownedFiles ? [...ownedFiles].sort(codePointSort) : walkRelativeFiles(dir);
  for (const rel of files) {
    const abs = join(dir, ...rel.split("/"));
    h.update(`FILE:${rel}\n`);
    if (!existsSync(abs)) {
      h.update("MISSING\n");
      continue;
    }
    let st;
    try {
      st = statSync(abs);
    } catch {
      h.update("MISSING\n");
      continue;
    }
    if (!st.isFile()) {
      h.update("NOT_A_FILE\n");
      continue;
    }
    const raw = readFileSync(abs);
    const norm = normalizeBytes(rel, raw);
    h.update(`LEN:${norm.length}\n`);
    h.update(norm);
    h.update("\n");
  }
  return h.digest("hex");
}

/** 計算記憶體渲染檔案映射（Map<rel, string|Buffer> 或 Object）的 SHA-256，與 hashDirectory 同口徑。 */
export function hashFileMap(fileMap) {
  const entries = fileMap instanceof Map ? [...fileMap.entries()] : Object.entries(fileMap);
  entries.sort((a, b) => codePointSort(a[0], b[0]));
  const h = createHash("sha256");
  for (const [rel, content] of entries) {
    const raw = Buffer.isBuffer(content) ? content : Buffer.from(String(content), "utf-8");
    const norm = normalizeBytes(rel, raw);
    h.update(`FILE:${rel}\n`);
    h.update(`LEN:${norm.length}\n`);
    h.update(norm);
    h.update("\n");
  }
  return h.digest("hex");
}
