// installer/shims/antigravity-hook.mjs — Antigravity camelCase protojson ↔ ZCode hook 薄轉譯器。
//
// 設計原則：不複製任何業務邏輯，直接執行同包內 ../hooks/<name>.mjs，
// 只負責 stdin/stdout 協議轉譯（SessionStart → injectSteps；PreToolUse → decision/reason；Stop → continue）。
// 任何異常一律 fail-open 輸出 {} 並 exit 0，絕不阻斷宿主。
import { spawnSync } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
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
  try {
    const hookName = process.argv[2];
    const shimDir = dirname(fileURLToPath(import.meta.url));
    const pluginRoot = process.env.PLUGIN_ROOT ? resolve(process.env.PLUGIN_ROOT) : resolve(shimDir, "..");
    const targetHook = hookName ? join(pluginRoot, "hooks", `${hookName}.mjs`) : null;
    if (!targetHook || !existsSync(targetHook)) {
      process.stdout.write("{}\n");
      process.exit(0);
    }

    const agyPayload = await readStdin();
    const zcodePayload = buildZcodePayload(agyPayload);
    const r = spawnSync(process.execPath, [targetHook], {
      input: JSON.stringify(zcodePayload),
      encoding: "utf-8",
      timeout: 8000,
      env: process.env,
    });
    const out = r.status === 0 ? translateOutput(zcodePayload.hook_event_name, r.stdout) : {};
    process.stdout.write(`${JSON.stringify(out)}\n`);
  } catch {
    process.stdout.write("{}\n");
  }
  process.exit(0);
}
