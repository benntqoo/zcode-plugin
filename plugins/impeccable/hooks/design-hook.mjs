// Bridge between ZCode's PostToolUse hook and the vendored impeccable engine.
// ZCode delivers a Claude-style snake_case envelope (hook_event_name /
// tool_name / tool_input), which the engine's harness detection treats as its
// "claude" fallback — so no IMPECCABLE_HOOK_HARNESS is needed here. The
// envelope itself is relayed on stdin: the engine's `hook` verb reads the
// touched file from it.
//
// Launcher order on win32: `sh` first (the bash launcher is upstream's tested
// path), then `cmd /c impeccable.cmd` (upstream ships it but notes it is not
// yet exercised on a real Windows machine). The hook process inherits the
// desktop app's PATH, not Git Bash's: where that PATH has no sh.exe the first
// attempt is ENOENT and the cmd fallback is the branch that actually runs.
// Any failure exits non-zero like upstream's own hooks — the engine's message is
// self-explanatory (e.g. first-run engine download).
//
// File types the engine skips — and no project config declares — end here without
// waking it (lib/hook-core.mjs): the launcher chain costs about 0.17 s a call, and
// a session edits far more notes, configs and scripts than markup or styles. A
// project may declare any of them under `detector.extensions`; those still reach
// the engine, as every doubt does.
//
// Gotchas baked in (both reproduced on win32 + Git Bash, 2026-11-14):
// - MSYS sh must receive a forward-slash path: a backslash path makes the
//   bash launcher mis-resolve its own dir and hunt for the engine in the
//   repo root (exit 127, wrong bin search, empty VERSION).
// - Child stdout/stderr use `inherit`, not manual piping: manual 'data' relay
//   can lose output when process.exit() races pending async writes.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runDesignHook } from './lib/hook-core.mjs';

const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const scriptDir = path.join(pluginRoot, 'skills', 'impeccable', 'scripts');
const posix = (p) => p.split(path.sep).join('/');

// Each attempt: [command, argv, launcherPath] — launcherPath is checked for
// existence up front. Keep it explicit: the launcher sits at different argv
// indexes per command (argv[0] for sh, argv[1] after /c for cmd.exe).
const shLauncher = posix(path.join(scriptDir, 'impeccable'));
const cmdLauncher = path.join(scriptDir, 'impeccable.cmd');
const attempts =
  process.platform === 'win32'
    ? [
        ['sh', [shLauncher, 'hook'], shLauncher],
        ['cmd.exe', ['/c', cmdLauncher, 'hook'], cmdLauncher],
      ]
    : [['sh', [shLauncher, 'hook'], shLauncher]];

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const stdinBytes = Buffer.concat(chunks);

process.exit(await runDesignHook(stdinBytes, attempts));
