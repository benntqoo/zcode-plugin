// Decision core of the PostToolUse bridge to the vendored impeccable engine.
// Split out of the entry (design-hook.mjs) so every branch can be tested
// without spawning the engine: the entry only wires real I/O into it.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

// File types the engine skips by default. crates/hook/src/hook_lib.rs keeps
// ALLOWED_EXTS (markup, style and component files, plus .js/.ts) and skips every
// other extension — unless the project root's .impeccable/config.json or
// config.local.json declares it under `detector.extensions`, and then the hook verb
// scans it like any built-in type (engine 0.1.32, read from source and its audit log,
// 2026-11-30: the first version of this filter assumed no config would, and a project
// declaring `.md` silently lost its scans). So the list only says what needs the
// config check; declaredByProject() makes that check. Documents, data, non-UI source
// and binaries are listed because a UI config rarely declares them. Anything
// unlisted — an unknown or missing extension included — reaches the engine
// without a config check: this filter may cost a needless launch, never a
// missed scan.
// tests/impeccable-hook.test.mjs holds the copy of ALLOWED_EXTS that has to be
// re-checked at every re-vendor.
export const SKIPPED_BY_DEFAULT = new Set(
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

const CONFIG_FILES = ['config.json', 'config.local.json'];

/** True only for an extension in SKIPPED_BY_DEFAULT. Case-insensitive; no extension means false. */
export function skippedByDefault(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return ext !== '' && SKIPPED_BY_DEFAULT.has(ext.slice(1));
}

function readTextFile(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return null; // missing or unreadable: the engine cannot read it either
  }
}

/**
 * The `detector.extensions[].ext` strings of one config file's text. [] when the file
 * is missing or malformed or declares nothing — the engine drops the empty and
 * non-string entries the same way.
 */
export function declaredExtensionsOf(text) {
  if (typeof text !== 'string') return [];
  let cfg;
  try {
    cfg = JSON.parse(text);
  } catch {
    return [];
  }
  if (!isRecord(cfg) || !isRecord(cfg.detector) || !Array.isArray(cfg.detector.extensions)) return [];
  const out = [];
  for (const entry of cfg.detector.extensions) {
    if (isRecord(entry) && typeof entry.ext === 'string' && entry.ext !== '') out.push(entry.ext);
  }
  return out;
}

/**
 * Whether a project config may declare this file's extension.
 *
 * How the engine picks the config (engine 0.1.32: resolve_cache_cwd and read_config
 * in crates/hook): the project root is the envelope's cwd when that folder holds
 * `.git`, `package.json` or `.impeccable`; otherwise the nearest such folder above
 * the file; otherwise the cwd. Only that root's .impeccable/config.json and
 * config.local.json are read, and each declared ext is matched against the end of
 * the file name (either case, with or without the leading dot). A file outside the
 * root is skipped outright. So with ZCode's envelope (cwd = workspace root) only a
 * declaration in the workspace root counts; one in a sub-folder does not.
 *
 * This walks every ancestor of the file instead. That still covers whichever root
 * the engine can settle on — the cwd only counts when the file is below it, and any
 * other root is one of the file's ancestors — so the worst case is one extra launch
 * that the engine then skips, never a missed scan.
 * readFile is injected for the tests; it answers null for a file that is not there.
 */
export function declaredByProject(filePath, readFile = readTextFile) {
  const name = path.basename(filePath).toLowerCase();
  let dir = path.dirname(filePath);
  for (;;) {
    for (const file of CONFIG_FILES) {
      for (const ext of declaredExtensionsOf(readFile(path.join(dir, '.impeccable', file)))) {
        if (name.endsWith(ext.toLowerCase())) return true;
      }
    }
    const parent = path.dirname(dir);
    if (parent === dir) return false;
    dir = parent;
  }
}

/**
 * Whether to wake the engine for this envelope. Every doubt launches it:
 * unparsable or non-object JSON, no path found (a camelCase envelope, apply_patch),
 * or one scannable path beside skipped ones. A path whose extension is skipped by
 * default is checked against the project's `detector.extensions` first.
 */
export function shouldLaunchEngine(stdinBytes, io = {}) {
  let event;
  try {
    event = JSON.parse(stdinBytes.toString('utf8').replace(/^\uFEFF/, ''));
  } catch {
    return true;
  }
  const paths = editedPaths(event);
  const cwd = isRecord(event) && typeof event.cwd === 'string' && event.cwd ? event.cwd : process.cwd();
  const { readFile = readTextFile } = io;
  // A relative path is resolved against the envelope's cwd, as the engine resolves it.
  return paths.length === 0 || paths.some((p) => {
    if (!skippedByDefault(p)) return true;
    return declaredByProject(path.resolve(cwd, p), readFile);
  });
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
 * checked before the command runs. readFile feeds the project-config check (see
 * declaredByProject). Returns the exit code to end the process with — the engine's
 * own code is relayed as is, so its errors stay visible.
 */
export async function runDesignHook(
  stdinBytes,
  attempts,
  { spawnFn = spawn, exists = fs.existsSync, readFile = readTextFile } = {},
) {
  if (!shouldLaunchEngine(stdinBytes, { readFile })) return 0;
  for (const [cmd, args, launcherPath] of attempts) {
    if (!exists(launcherPath)) continue; // launcher missing: nothing to run
    const code = await run(spawnFn, cmd, args, stdinBytes);
    if (code !== null) return code;
    // spawn failed (e.g. sh not on PATH in the hook's environment): try the next one
  }
  return 0;
}
