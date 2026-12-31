// installer/shims/antigravity-hook.mjs — Antigravity camelCase protojson ↔ ZCode hook 薄轉譯器。
//
// R9：失敗路徑維持 stdout {} + exit 0（fail-open），但向 stderr 輸出單行失敗摘要
// （若設 HARNESS_SHIM_DEBUG=1 亦附加 JSONL 至 <pluginRoot>/.shim-debug.log），避免失敗與真放行不可區分。
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** 將 Antigravity camelCase stdin 轉成 ZCode 鉤子可讀格式（保留原欄位並補齊 snake_case 別名）。 */
export function buildZcodePayload(agyPayload, fallbackEvent = "SessionStart") {
  const p = agyPayload && typeof agyPayload === "object" ? agyPayload : {};
  const eventName = p.hookEventName ?? p.hook_event_name ?? fallbackEvent;
  const cwd = p.cwd ?? (Array.isArray(p.workspacePaths) ? p.workspacePaths[0] : undefined) ?? process.cwd();
  const out = {
    ...p,
    hook_event_name: eventName,
    hookEventName: eventName,
    cwd,
  };
  if (p.conversationId && !out.session_id) out.session_id = p.conversationId;
  if (p.toolCall && typeof p.toolCall === "object") {
    out.tool_name = p.toolCall.name;
    out.tool_input = p.toolCall.args ?? {};
  }
  return out;
}

/** 將 ZCode 鉤子 stdout JSON 轉譯為 Antigravity 嚴格 camelCase protojson（只輸出合法鍵）。 */
export function translateOutput(eventName, zcodeStdout) {
  const trimmed = String(zcodeStdout ?? "").trim();
  if (!trimmed) return {};
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return {};
  }
  if (!parsed || typeof parsed !== "object") return {};

  if (eventName === "SessionStart") {
    const ctx = parsed.hookSpecificOutput?.additionalContext;
    if (typeof ctx === "string" && ctx.trim()) {
      return {
        injectSteps: [
          {
            systemMessage: {
              systemMessage: ctx,
            },
          },
        ],
      };
    }
    return {};
  }

  if (eventName === "PreToolUse") {
    const dec = parsed.hookSpecificOutput?.permissionDecision;
    const reason = parsed.hookSpecificOutput?.permissionDecisionReason;
    if (dec === "deny" || dec === "ask" || dec === "allow" || dec === "force_ask") {
      return reason ? { decision: dec, reason: String(reason) } : { decision: dec };
    }
    return {};
  }

  if (eventName === "Stop") {
    if (parsed.decision === "block") {
      return parsed.reason ? { decision: "continue", reason: String(parsed.reason) } : { decision: "continue" };
    }
    return {};
  }

  return {};
}

function recordFailure(pluginRoot, info) {
  const line = `[antigravity-hook fail_open] hook=${info.hook ?? "?"} reason=${info.reason}${info.detail ? ` detail=${String(info.detail).replace(/\s+/g, " ").slice(0, 200)}` : ""}`;
  try {
    process.stderr.write(`${line}\n`);
  } catch {}
  if (process.env.HARNESS_SHIM_DEBUG === "1" || process.env.HARNESS_SHIM_LOG) {
    try {
      const logFile = process.env.HARNESS_SHIM_LOG || join(pluginRoot, ".shim-debug.log");
      appendFileSync(logFile, `${JSON.stringify({ ts: new Date().toISOString(), ...info })}\n`, "utf-8");
    } catch {}
  }
}

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf-8").trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function isDirectEntry(argv1, metaUrl) {
  if (!argv1) return false;
  try {
    return realpathSync(argv1) === realpathSync(fileURLToPath(metaUrl));
  } catch {
    return resolve(argv1) === resolve(fileURLToPath(metaUrl));
  }
}

if (isDirectEntry(process.argv[1], import.meta.url)) {
  const hookName = process.argv[2];
  const shimDir = dirname(fileURLToPath(import.meta.url));
  const pluginRoot = process.env.PLUGIN_ROOT ? resolve(process.env.PLUGIN_ROOT) : resolve(shimDir, "..");
  try {
    const targetHook = hookName ? join(pluginRoot, "hooks", `${hookName}.mjs`) : null;
    if (!targetHook || !existsSync(targetHook)) {
      recordFailure(pluginRoot, { hook: hookName, reason: "hook_not_found", detail: targetHook ?? "missing arg" });
      process.stdout.write("{}\n");
      process.exit(0);
    }

    const agyPayload = await readStdin();
    const zcodePayload = buildZcodePayload(agyPayload);
    const timeoutMs = Number(process.env.HARNESS_SHIM_TIMEOUT_MS) || 8000;
    const r = spawnSync(process.execPath, [targetHook], {
      input: JSON.stringify(zcodePayload),
      encoding: "utf-8",
      timeout: timeoutMs,
      env: process.env,
    });
    if (r.error || r.status !== 0) {
      recordFailure(pluginRoot, {
        hook: hookName,
        reason: r.error?.code === "ETIMEDOUT" ? "timeout" : "child_failed",
        status: r.status,
        signal: r.signal,
        detail: r.error?.message || r.stderr || "",
      });
      process.stdout.write("{}\n");
      process.exit(0);
    }
    const out = translateOutput(zcodePayload.hook_event_name, r.stdout);
    process.stdout.write(`${JSON.stringify(out)}\n`);
  } catch (err) {
    recordFailure(pluginRoot, { hook: hookName, reason: "exception", detail: err?.message ?? String(err) });
    process.stdout.write("{}\n");
  }
  process.exit(0);
}
