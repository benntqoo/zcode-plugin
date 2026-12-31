// installer/core/doctor.mjs — 跨 harness 診斷（D1–D6，支援 user/project scope 與 ownedFiles 包含性檢查）。唯讀。
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { isLink, resolveInsideBase, resolveLinkTarget } from "./fs-ops.mjs";
import { hashDirectory } from "./hash.mjs";
import { readLockfile } from "./lockfile.mjs";

const samePath = (a, b) =>
  process.platform === "win32" ? resolve(a).toLowerCase() === resolve(b).toLowerCase() : resolve(a) === resolve(b);

export function runDoctor({ adapters, lockPath, repoRoot, harness = null, envOpts = {}, fixDryRun = false }) {
  const checks = [];
  const fixSuggestions = [];
  const push = (code, severity, subject, message) => checks.push({ code, severity, subject, message });

  // D1：鎖檔完整性
  const loaded = readLockfile(lockPath, repoRoot);
  if (!loaded.exists) {
    push("D1", "WARN", lockPath, "尚未建立鎖檔（尚未執行過 install）");
    return {
      ok: true,
      hardFails: 0,
      warnings: 1,
      checks,
      ...(fixDryRun ? { fixSuggestions: [`node scripts/harness.mjs install --harness ${harness ?? "antigravity"}`] } : {}),
    };
  }
  if (loaded.error) {
    push("D1", "FAIL", lockPath, loaded.error);
    return { ok: false, hardFails: 1, warnings: 0, checks, ...(fixDryRun ? { fixSuggestions } : {}) };
  }
  push("D1", "PASS", lockPath, `鎖檔合法（schema v${loaded.data.schemaVersion}，${loaded.data.entries.length} 條登記）`);

  const entries = loaded.data.entries.filter((e) => !harness || harness === "all" || e.harness === harness);

  // R7：依每筆條目的 (harness, scope) 產生當前源計畫，確保 project scope 也能檢查 D2
  const actionsById = new Map();
  const seenPairs = new Set(entries.map((e) => `${e.harness}::${e.scope ?? "user"}`));
  const seenHarnesses = new Set(entries.map((e) => e.harness));
  for (const pair of seenPairs) {
    const [h, sc] = pair.split("::");
    const adapter = adapters.get(h);
    if (!adapter) {
      push("D1", "FAIL", h, `鎖檔內有未知 harness：${h}`);
      continue;
    }
    const plan = adapter.plan({ repoRoot, scope: sc, ...envOpts });
    for (const act of plan) {
      actionsById.set(`${act.harness}:${act.scope}:${act.kind}:${act.name}`, act);
    }
  }

  for (const e of entries) {
    // R3：檢查鎖檔內 ownedFiles 是否有越界路徑
    if (e.mode === "copy" && Array.isArray(e.ownedFiles)) {
      const bad = e.ownedFiles.filter((rel) => !resolveInsideBase(e.targetPath, rel));
      if (bad.length > 0) {
        push("D1", "FAIL", e.id, `鎖檔含越界 ownedFiles 路徑：${bad.join(", ")}`);
      }
    }

    // D2：源漂移
    const current = actionsById.get(e.id);
    if (current && current.sourceSha256 !== e.sourceSha256) {
      push("D2", "WARN", e.id, `倉內真源已更新（建議執行 node scripts/harness.mjs update --harness ${e.harness}）`);
      fixSuggestions.push(`node scripts/harness.mjs update --harness ${e.harness} --only ${e.name}`);
    } else if (current) {
      push("D2", "PASS", e.id, "倉內真源雜湊一致");
    }

    // D3 & D4：裝態篡改與連結健康
    if (e.mode === "junction") {
      if (!isLink(e.targetPath)) {
        push("D4", "FAIL", e.id, `預期為目錄連結但缺失或非連結：${e.targetPath}（可執行 update 修復）`);
        fixSuggestions.push(`node scripts/harness.mjs update --harness ${e.harness} --only ${e.name}`);
      } else {
        const resolved = resolveLinkTarget(e.targetPath);
        if (!resolved) {
          push("D4", "FAIL", e.id, `懸空連結（目標不存在）：${e.targetPath}`);
        } else if (e.linkTarget && !samePath(resolved, e.linkTarget)) {
          push("D4", "FAIL", e.id, `連結目標漂移：預期 ${e.linkTarget}，實際 ${resolved}（可執行 update 修復）`);
          fixSuggestions.push(`node scripts/harness.mjs update --harness ${e.harness} --only ${e.name}`);
        } else {
          push("D4", "PASS", e.id, `目錄連結健康 → ${resolved}`);
        }
      }
    } else {
      if (!existsSync(e.targetPath)) {
        push("D3", "FAIL", e.id, `安裝目標目錄不存在：${e.targetPath}（可執行 update 修復）`);
        fixSuggestions.push(`node scripts/harness.mjs update --harness ${e.harness} --only ${e.name}`);
      } else {
        const actual = hashDirectory(e.targetPath, e.ownedFiles);
        if (actual !== e.renderedSha256) {
          push(
            "D3",
            "FAIL",
            e.id,
            `安裝態已漂移或被改動（ownedFiles 雜湊不符）：${e.targetPath}（可執行 node scripts/harness.mjs update --harness ${e.harness} 修復）`,
          );
          fixSuggestions.push(`node scripts/harness.mjs update --harness ${e.harness} --only ${e.name}`);
        } else {
          push("D3", "PASS", e.id, `安裝態逐檔雜湊一致（${e.ownedFiles.length} 檔）`);
        }
      }
    }

    // D6：降級清單可視化
    if (Array.isArray(e.degraded) && e.degraded.length > 0) {
      push("D6", "INFO", e.id, `顯式降級：${e.degraded.join("；")}`);
    }
  }

  // D5：宿主契約檢查
  for (const h of seenHarnesses) {
    const adapter = adapters.get(h);
    if (!adapter || typeof adapter.checkContract !== "function") continue;
    const hEntries = entries.filter((e) => e.harness === h);
    for (const c of adapter.checkContract({ repoRoot, ...envOpts }, hEntries)) {
      push("D5", c.severity, c.subject, c.message);
    }
  }

  const hardFails = checks.filter((c) => c.severity === "FAIL").length;
  const warnings = checks.filter((c) => c.severity === "WARN").length;
  return {
    ok: hardFails === 0,
    hardFails,
    warnings,
    checks,
    ...(fixDryRun ? { fixSuggestions: [...new Set(fixSuggestions)] } : {}),
  };
}
