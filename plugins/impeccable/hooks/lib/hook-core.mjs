// Decision core of the PostToolUse bridge to the vendored impeccable engine.
// Split out of the entry (design-hook.mjs) so every branch can be tested
// without spawning the engine: the entry only wires real I/O into it.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

// File types the engine's hook never scans. crates/hook/src/hook_lib.rs keeps
// ALLOWED_EXTS (markup, style and component files, plus .js/.ts) and skips every
// other extension unless a project config lists it, so only types no UI config
// would add are listed here: documents, data, non-UI source, binaries. Anything
// unlisted — an unknown or missing extension included — still reaches the
// engine: this filter may cost a needless launch, never a missed scan.
// tests/impeccable-hook.test.mjs holds the copy of ALLOWED_EXTS that has to be
// re-checked at every re-vendor.
export const NEVER_SCANNED = new Set(
  (
    // documents and data
    'md markdown txt text rst adoc json jsonc json5 yaml yml toml ini cfg conf properties lock csv tsv log ' +
      // non-UI source
      'py pyi rb go rs java kt kts swift m mm c h cc cpp hpp hh cs vb fs fsx fsi scala clj cljs hs erl ex exs ' +
      'sh bash zsh fish ps1 psm1 bat cmd sql lua vim el r jl dart ' +
      // binaries and media
      'png jpg jpeg jpe gif webp avif bmp ico tiff tif svgz pdf zip gz tgz bz2 xz 7z rar tar jar wasm ' +
      'ttf otf woff woff2 eot mp3 mp4 webm ogg wav flac mov avi mkv'
  ).split(' '),
);

const isRecord = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * The paths the engine takes from this event, in its order: tool_input.file_path,
 * then tool_input.path, then a top-level file_path (resolveTargetFiles in hook_lib.rs).
 * An `apply_patch` event keeps its paths inside the patch text, which this bridge
 * does not parse: it answers [] and the caller lets the engine decide.
 */
export function editedPaths(event) {
  if (!isRecord(event) || event.tool_name === 'apply_patch') return [];
  const input = isRecord(event.tool_input) ? event.tool_input : {};
  const out = [];
  for (const p of [input.file_path, input.path, event.file_path]) {
    if (typeof p === 'string' && p && !out.includes(p)) out.push(p);
  }
  return out;
}

/** False only for an extension in NEVER_SCANNED. Case-insensitive; no extension means true. */
export function engineCanScan(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return ext === '' || !NEVER_SCANNED.has(ext.slice(1));
}

/**
 * Whether to wake the engine for this envelope. Every doubt launches it:
 * unparsable or non-object JSON, no path found (a camelCase envelope, apply_patch),
 * or one scannable path beside skipped ones.
 */
export function shouldLaunchEngine(stdinBytes) {
  let event;
  try {
    event = JSON.parse(stdinBytes.toString('utf8').replace(/^\uFEFF/, ''));
  } catch {
    return true;
  }
  const paths = editedPaths(event);
  return paths.length === 0 || paths.some(engineCanScan);
}

// Runs one launcher attempt; resolves null when it could not be spawned at all.
function run(spawnFn, cmd, args, stdinBytes) {
  return new Promise((resolve) => {
    const child = spawnFn(cmd, args, { stdio: ['pipe', 'inherit', 'inherit'] });
    child.on('error', () => resolve(null));
    child.on('close', (code) => resolve(code ?? 0));
    child.stdin.end(stdinBytes);
  });
}

/**
 * The whole hook, with the launcher attempts and the spawner passed in.
 * attempts: [command, argv, launcherPath][] in priority order; launcherPath is
 * checked before the command runs. Returns the exit code to end the process
 * with — the engine's own code is relayed as is, so its errors stay visible.
 */
export async function runDesignHook(stdinBytes, attempts, { spawnFn = spawn, exists = fs.existsSync } = {}) {
  if (!shouldLaunchEngine(stdinBytes)) return 0;
  for (const [cmd, args, launcherPath] of attempts) {
    if (!exists(launcherPath)) continue; // launcher missing: nothing to run
    const code = await run(spawnFn, cmd, args, stdinBytes);
    if (code !== null) return code;
    // spawn failed (e.g. sh not on PATH in the hook's environment): try the next one
  }
  return 0;
}
