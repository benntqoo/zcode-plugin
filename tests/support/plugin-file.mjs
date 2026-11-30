// 测试里按相对路径取插件文件 —— 默认是仓库源；带着 ACCEPT_INSTALLED=1 时改指激活清单里该插件的 installPath。
//
// 为什么要这个开关：体检的 B 面绿了，仓库测试跑的就等于安装态；B 面红（安装缓存是旧快照）时就不是 ——
// 那时要把同一份夹具原样跑在安装态上，红的才是行为（2026-11-30：pg 1.1.12 装进去的是旧快照，HANDOFF 第 38 段）。
// scripts/accept-plugin-update.mjs 的 C 面会带着这个变量，把用到本文件的测试再跑一遍。
//
// 只管「按路径取、再 spawn」的入口：测试里直接 import 的纯函数仍取仓库源 —— 那部分由 B 面的逐字节比对担保。
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const rowsByManifest = new Map();

function manifestRows(manifest) {
  if (!rowsByManifest.has(manifest)) {
    rowsByManifest.set(manifest, JSON.parse(readFileSync(manifest, "utf-8")).plugins);
  }
  return rowsByManifest.get(manifest);
}

/** 市场名取自 marketplace.json —— 激活清单里就是按它区分插件来源的。 */
function marketplaceName() {
  return JSON.parse(readFileSync(join(ROOT, "marketplace.json"), "utf-8")).name;
}

/**
 * `rel` 是相对测试文件的路径，形如 ../plugins/<插件>/…。
 * 不带 ACCEPT_INSTALLED：返回仓库源路径。带着：返回激活清单里该插件 installPath 下的同一相对位置。
 * 清单默认取 ~/.zcode/cli/plugins/installed_plugins.json；带 ACCEPT_INSTALLED_MANIFEST 时改用那份
 * （scripts/accept-plugin-update.mjs --manifest 传下来的 —— 给脚本自己做反向检验用）。
 * 清单里没有这个插件、或路径不在 plugins/<插件>/ 下，都直接抛错 —— 静默退回仓库源就等于没验安装态。
 */
export function pluginFile(metaUrl, rel, { manifest } = {}) {
  const repoPath = fileURLToPath(new URL(rel, metaUrl));
  if (!process.env.ACCEPT_INSTALLED) return repoPath;
  const m = /^plugins[\\/]([^\\/]+)[\\/](.*)$/.exec(relative(ROOT, repoPath));
  if (!m) throw new Error(`ACCEPT_INSTALLED：${rel} 不在 plugins/<插件>/ 下，改指不了安装态`);
  const market = marketplaceName();
  const file = manifest ?? process.env.ACCEPT_INSTALLED_MANIFEST ?? join(homedir(), ".zcode", "cli", "plugins", "installed_plugins.json");
  const row = manifestRows(file).find((p) => p.name === m[1] && p.marketplace === market);
  if (!row?.installPath) throw new Error(`ACCEPT_INSTALLED：激活清单里没有 ${market} 的 ${m[1]}`);
  return join(row.installPath, m[2]);
}
