// installer/adapters/index.mjs — Adapter 註冊表（Phase 1：antigravity 先行）。
import { antigravityAdapter } from "./antigravity.mjs";

export const ADAPTERS = new Map([[antigravityAdapter.id, antigravityAdapter]]);

export function getAdapters(harnessArg) {
  if (!harnessArg || harnessArg === "all") return [...ADAPTERS.values()];
  const ids = harnessArg.split(",").map((s) => s.trim()).filter(Boolean);
  const out = [];
  for (const id of ids) {
    const a = ADAPTERS.get(id);
    if (!a) return { error: `未知 harness「${id}」—— Phase 1 目前支援：${[...ADAPTERS.keys()].join(", ")}` };
    out.push(a);
  }
  return out;
}
