> [!WARNING]
> **This repository is retired and no longer maintained. All ongoing development has moved to [`siltloop`](https://github.com/benntqoo/siltloop).**
>
> - **New GitHub repository**: https://github.com/benntqoo/siltloop
> - **npm package**: https://www.npmjs.com/package/siltloop (`npm install -g siltloop` or `npx siltloop list`)
> - **Migration guide**: See [Migrating from Legacy `zcode-plugin`](https://github.com/benntqoo/siltloop#migrating-from-legacy-zcode-plugin)

<p align="center">
  <img src="docs/images/banner.png" alt="zcode-plugin — Open plugin marketplace &amp; skill library for ZCode" width="100%" />
</p>

<h1 align="center">zcode-plugin</h1>

<p align="center">
  <strong>An open plugin marketplace and skill library for ZCode</strong> — closing three mechanism gaps (memory loop, project guardrails, experience distillation) and bringing in upstream design capability and engineering-discipline skills.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-f59e0b.svg" alt="License: MIT" /></a>
  <img src="https://img.shields.io/badge/platform-ZCode-2563eb" alt="Platform: ZCode" />
  <img src="https://img.shields.io/badge/marketplace-local%20directory-7c3aed" alt="Marketplace: local directory" />
  <img src="https://img.shields.io/badge/hooks-node%20process-d97706" alt="Hooks: node process" />
</p>

<p align="center">
  <strong>English</strong> · <a href="README.md">简体中文</a>
</p>

The repository root **is itself a ZCode local plugin marketplace**: add this directory as a marketplace source and install any plugin below.

---

## Highlights

- **Ready-to-use local marketplace**: the repo root is the marketplace source, bundling four plugins for memory loop, project guardrails, experience distillation, and design capability.
- **Bypass the workspace hooks trust gate**: `project-guardrails` runs as a user-level plugin that reads project declarations on their behalf — zero-config ledger index injection at session start, optional tool rules.
- **Auditable memory and distillation**: `memory-loop` replaces noisy auto-capture with explicit close-out fact candidates distilled into `MEMORY.md`; `skill-forge` turns multi-step lessons into project-level skills or commands.
- **Upstream design & engineering discipline**: vendors `pbakaus/impeccable` (24 design verbs + 62 deterministic AI-slop rules) and skills from `mattpocock/skills` and `Cocoon-AI/architecture-diagram-generator` (see `docs/upstream/`), plus 4 copy-and-use subagent definitions.
- **Self-checks and local-only telemetry**: ships a nine-surface healthcheck, unit tests, hook regression suite, and scheduled GitHub Actions; hooks write lightweight telemetry locally with nothing leaving the machine.

---

## Quick install

1. ZCode → **Settings → Plugins** → **Create → Add marketplace** → pick this repository directory (clone it locally)
2. Click **Install** on the plugins you want (enabled by default)
3. **Send another message in your session, or start a new one** — hook configuration loads when a session starts or resumes; a running turn does not hot-reload. After an update, sending a message in the existing session reloads it too (verified 2026-11-30)
4. **Only `skill-forge` has a mandatory step**: append the three iron rules to `~/.zcode/AGENTS.md` (copy-paste text in [`plugins/skill-forge/README.md`](plugins/skill-forge/README.md), install step 4). The other three plugins work out of the box — context injection, tool rules and design scanning all come from hooks, so **do not** copy them into `AGENTS.md` (a duplicated rule is a second source of truth; drift is worse than absence). The one optional extra is `memory-loop`: to make the agent write facts at close-out more reliably, add a line to the repo's `AGENTS.md` ("write fact candidates with `/memory-add` at close-out") — the hook already puts up a reminder every session, so it works without it

Requirements: ZCode desktop; hook processes need `node` resolvable on `PATH` — every hook script is an `.mjs` file (explicit ESM, no reliance on Node's module-syntax detection; before 2026-11-30 `skill-forge`'s two hooks were `.js` files written as ES modules and needed Node ≥ 22.7). Development and CI run on Node 22; older versions have not been verified. On Windows `impeccable`'s design hook tries `sh` first and falls back to `cmd.exe` — the hook process inherits the desktop app's `PATH`, not the Bash tool's Git Bash `PATH`, so on this machine `sh` is absent and the fallback (`cmd /c impeccable.cmd`) is what actually runs.

---

## Plugins

| Plugin | Version | Kind | One-liner |
|---|---|---|---|
| [`skill-forge`](plugins/skill-forge/README.md) | 1.2.3 | mechanism · distillation | After multi-step tasks, automatically distill reusable practices into project-level skills — and fix existing skills in passing |
| [`memory-loop`](plugins/memory-loop/README.md) | 1.2.0 | mechanism · memory | Portable git-tracked memory truth layer across IDEs: close-out candidates → threshold alerts & two-stage distillation into `MEMORY.md`/`topics/` → relevance-ranked injection, zero-dep search, and single-file HTML viewer |
| [`project-guardrails`](plugins/project-guardrails/README.md) | 1.1.15 | mechanism · guardrails | Per-project conventions and tool rules + automatic handoff-ledger index injection at session start (zero config) |
| [`impeccable`](plugins/impeccable/README.md) | 4.12.5 | capability · design | ZCode adaptation of upstream [pbakaus/impeccable](https://github.com/pbakaus/impeccable): a design vocabulary + AI-slop detector |

---

## Plugin details

### skill-forge — automatic experience distillation

When a task took 5+ steps, bypassed a non-obvious pitfall, or settled a convention you will reuse, the agent writes it into a project-level skill (under `<repo>/.zcode/skills/` — versioned, reviewable). A multi-step procedure that should only run when you explicitly ask for it becomes a command instead (`.zcode/commands/`), which costs no skill-listing budget.

- **Commands**: `/skill-forge` (manual distillation: a skill or a command) · `/skill-audit` (measure skill-listing usage; check shadowing and spec compliance)
- **Hooks**: `Stop` (distillation nudge) + `SessionStart` (re-inject rules after compact/clear)
- **Usage**: hooks work out of the box; the three iron rules must be appended to `~/.zcode/AGENTS.md` to stay resident (primary channel — the hook only re-injects after compact/clear). Copy-paste text in its README, install step 4

### memory-loop — closing the memory loop

A **portable, git-tracked memory truth layer** across agents and IDEs (plain text, zero database, **complementary to IDE-native local memory** rather than mutually exclusive): at close-out the agent writes durable facts into `<repo>/.agents/memory/inbox/` (one file per fact, duplicate-collapsing, supporting `--supersedes` and `--confidence`), `SessionStart` alerts when inbox hits threshold, `/memory-loop --dry-run` previews diffs before atomic write into `MEMORY.md` (with `topics/` for large projects and `archive/` soft-delete for auditability), and new sessions inject a relevance-ranked slice. **No automatic capture** — the old "first 400 characters of the reply" approach is retired (of 511 candidates across three repos, over 90% were truncated report openings; the first batch of 274 yielded 3 facts).

- **Commands**: `/memory-add` (write fact candidate with optional `--supersedes`/`--confidence`) · `/memory-loop [--dry-run | status | audit | search <query> | view]` (two-stage distillation, truncation/broken-path audit, zero-dep cross-layer search, offline single-file HTML viewer `.viewer.html`)
- **Hooks**: `SessionStart` (inject relevance-ranked `MEMORY.md` + `topics/` hint + threshold alert summary ≤800 chars + close-out reminder)
- **Location**: `<repo>/.agents/memory/` by default (`MEMORY.md`, `topics/`, `archive/`, `inbox/`, `.viewer.html`); override with `memory.dir` in `.agents/guardrails.json` (repo-relative paths only)
- **In git**: commit `MEMORY.md`, `topics/`, and `archive/`; `inbox/` may be committed in private repos and **should be ignored in public repos**; derived `.viewer.html` and `.MEMORY.md.bak` are gitignored

### project-guardrails — per-project guardrails

Workspace-level hooks are trust-gated by default, making project-owned constraints hard. This **user-level** plugin reads project declarations on their behalf, bypassing the trust gate:

- **Zero config**: if the project root (the nearest ancestor of cwd containing `.git` / `.zcode` / `.agents`) has a handoff-ledger carrier — `.agents/HANDOFF.md` by default; its location follows the handoff document (`documents` → `handoff`) in `doc-budget.json` — `SessionStart` injects the ledger index + doc-size budget automatically
- **Optional config**: declare `context[]` (session-start conventions), `rules[]` (`PreToolUse` tool rules whose `action` is `deny`/`ask`), and `entrypoints[]` (rewrite or switch off the session-start index; `[]` turns it off) in `<repo>/.agents/guardrails.json` (fallback `.zcode/`)

```jsonc
// <repo>/.agents/guardrails.json example
{
  "context": ["This repo uses pnpm; never npm install"],
  "rules": [{ "tool": "Bash", "pattern": "git push --force", "action": "deny", "reason": "no force push" }]
}
```

> The rule field is `action`. Any other key (say, `decision`) raises no error — that rule is silently ignored.

- **Commands**: `/guardrails init` (draft `context` from existing conventions) · `/guardrails check` (validate only) · `/guardrails <a description>` (turn it into a rule; writes after confirmation)
- **Hooks**: `SessionStart` ×2 (rules + ledger index, independent failure domains) + `PreToolUse` (tool rules)

### impeccable — design capability (vendored adaptation)

The upstream's 24 design verbs (`polish` / `critique` / `audit` / `bolder`…), a 62-rule deterministic AI-slop detector (Rust engine, no LLM needed), and an automatic design hook. Upstream files are vendored untouched; the adaptation layer is a hook wrapper, a command router, and hook wiring.

- **Commands**: `/impeccable <verb> [target]`
- **Hooks**: `PostToolUse` (scans edited UI files after every Edit/Write; file types the engine skips by default do not wake it — unless the project declares them in `detector.extensions`)
- **Usage**:

```bash
# In a session: say "polish this page", or
/impeccable polish src/app.html

# Detection only (CI-ready: --json / --github)
npx impeccable detect src/
```

> The engine binary downloads on first run (checksum-verified). When upstream releases a new version, follow the re-vendor runbook in the plugin README.
>
> Design-system selection for app-style UI (SaaS backends, mobile) is out of scope for this plugin — **explicitly call** an external selection skill (e.g. `ui-ux-pro-max`) when needed; such a skill does not need auto-triggering, so a manual entry is enough.

### Skills (manual install — 14 total: 2 first-party + 12 upstream)

| Skill | What it does |
|---|---|
| [`doc-protocol`](skills/doc-protocol/SKILL.md) | Document responsibility routing and progress-truth protocol: one authoritative carrier per fact class, a single todo ledger, hot/warm/cold layering with size budgets, session open/close checklists. Self-contained (general principles + landing layer + a worked example + a budget-gate script) |
| [`jtstudio-code-review`](skills/jtstudio-code-review/SKILL.md) | Independent cross-review lead skill: verifies diffs, implementer claims, test reruns, and measured artifacts to produce an evidence-based review report (blocking / should-fix / suggestion / observation) and merge verdict (review-only, never edits or commits) |

```bash
cp -r skills/doc-protocol ~/.agents/skills/doc-protocol                 # or symlink
cp -r skills/jtstudio-code-review ~/.agents/skills/jtstudio-code-review
```

Two sets of upstream skills are vendored untouched (both MIT):

- **[mattpocock/skills](https://github.com/mattpocock/skills) (11 engineering-discipline skills)**: `grilling` (interrogate a plan), `tdd`, `diagnosing-bugs` (a red-capable feedback loop before any hypothesis), `codebase-design` (deep-module vocabulary), `domain-modeling` (`GLOSSARY.md` and ADRs), `code-review` (Standards and Spec as two separate axes), `research` (primary sources only), `prototype` (a throwaway prototype), `pr` (the shape of a PR body), `wizard` (a bash wizard for human-only steps), `writing-for-agents` (documents written for agents). Install the same way, picking what you need: `cp -r skills/tdd ~/.agents/skills/tdd` (`code-review` and `pr` are mutually exclusive with `jtstudio-code-review`; the JTStudio workflow omits those two). Notes and trade-offs: [docs/upstream/mattpocock-skills/README.md](docs/upstream/mattpocock-skills/README.md) (Chinese).
- **[Cocoon-AI/architecture-diagram-generator](https://github.com/Cocoon-AI/architecture-diagram-generator) (1 skill)**: `architecture-diagram` (dark-themed self-contained HTML+SVG architecture diagrams with template). Provenance and hashes: [docs/upstream/architecture-diagram-generator/README.md](docs/upstream/architecture-diagram-generator/README.md) (Chinese).

Full catalog and install conventions: [skills/README.md](skills/README.md) (Chinese).

### Subagents (manual install)

Parallel to `skills/`: one file per subagent. The finished definitions live in [`subagents/`](subagents/README.md) — copy them into place; no need to go through the settings page.

| Subagent | What it does | Tools |
|---|---|---|
| [`standards-reviewer`](subagents/standards-reviewer.md) | The Standards axis of a review: checks the diff against the repo's documented standards and a code-smell baseline | `Read`, `Bash` |
| [`spec-reviewer`](subagents/spec-reviewer.md) | The Spec axis of a review: checks the diff against the originating requirement — missing, extra, wrong | `Read`, `Bash` |
| [`researcher`](subagents/researcher.md) | Researches primary sources and writes the cited findings into one file | `Read`, `Write`, `WebFetch`, `WebSearch`, `Bash` |
| [`implementer`](subagents/implementer.md) | Implements one self-contained ticket as a vertical slice in its own worktree | `Read`, `Edit`, `Write`, `Bash`, `Skill` |

```bash
cp subagents/{standards-reviewer,spec-reviewer,researcher,implementer}.md ~/.zcode/agents/   # the only user-level directory for agents; start a new session afterwards (avoid `*.md`: it copies README.md too)
```

The `Skill` tool that `implementer` needs is not in the settings page's tool checklist — it can only be given through the file, which is why these ship as files. How to write one, how to verify and how to troubleshoot: [subagents/README.md](subagents/README.md) (Chinese).

---

## Architecture & directory

### Why these plugins

ZCode's system-prompt pipeline is solid; what it lacks is **programmability and portability**. Every plugin here fills one mechanism gap:

| ZCode native | Consequence | Filled by |
|---|---|---|
| Durable facts have no home (rules, progress and details each have a carrier; environment quirks and external-system behavior do not) | Re-learned in every session | `memory-loop` |
| Project-owned constraints are hard to gate in (workspace hooks trust gate) | Constraints can't reach tool calls | `project-guardrails` |
| Experience never distills; skill library unobserved | Same pitfalls re-hit; budget overflow kills auto-trigger | `skill-forge` |

Full analysis — field-level contracts of all 7 hook events and a `runnable` / `diagnosticOnly` / `unsupported` compatibility matrix — lives in [`docs/analysis/zcode-capability-gaps.md`](docs/analysis/zcode-capability-gaps.md) (Chinese).

### Repository layout

```text
zcode-plugin/
├── marketplace.json        # Local plugin marketplace manifest
├── plugins/                # Four plugin packages (skill-forge / memory-loop / project-guardrails / impeccable)
├── skills/                 # Manual-install skills (14 total: 2 first-party + 12 upstream vendored skills)
├── subagents/              # Four copy-and-use subagent definitions
├── scripts/                # Healthcheck, plugin-update acceptance, and Markdown link checker
├── tests/                  # Unit and regression tests
├── docs/                   # Capability-gap analysis, upstream notes, and banner assets
├── .agents/                # Shared cross-agent doc face (HANDOFF.md / history.md / archive/ / memory/)
├── AGENTS.md               # Project rules
└── CONTRIBUTING.md         # Contributing guide and release rules
```

**Agent doc-face convention (2026-11-28)**: project rules in the root `AGENTS.md`; handoff at `.agents/HANDOFF.md` (todo ledger + dated log segments); milestones at `.agents/history.md` (a single file — no `history/` directory); cold archive at `.agents/archive/`; memory at `.agents/memory/` (`memory-loop`: the distilled `MEMORY.md` is committed so memory syncs with the repo across machines; the candidate inbox `inbox/` may be committed in private repos and should be ignored in public ones) — `.agents/` is the cross-agent shared directory, and config (`guardrails.json`) lives there too. If an older repo keeps its handoff elsewhere, change only the handoff entry under `documents` in `doc-budget.json` (e.g. `{"id": "handoff", "path": "docs/HANDOFF.md"}` — thresholds you leave out are filled in from the defaults); the `path` of the `ledger` / `addenda` / `segmentHeader` sections follows the handoff document by default (since 2026-11-30), so don't "fill them in" with strings — an explicit path is a second copy that stays behind when only one place changes.

---

## Self-check & tests

```bash
node --test tests/*.test.mjs       # unit + regression: dead-row parity, python/hook defaults field-by-field, project-root markers across three plugins, memory dir & inbox, telemetry naming and error summaries, hook scripts are all .mjs, fail-open parsing and per-field matching of tool rules, the impeccable hook's pre-scan decisions (including wake-up for extensions the project declares), fail-open guards on hook entry scripts and the telemetry row they leave, documents in doc-budget.json merging by id, the plugin-update acceptance script's log reconciliation and installed-state redirect, the accounting formula (paired quotes included), discovery scope and spec lint of the skill-listing budget estimate, the Stop hook passing on a command-file landing, and the file hashes and dangling-reference inventory of vendored skills, and the spec and drift comparison of the subagent source files
node scripts/healthcheck.mjs       # nine-surface check: versions / cache bytes / spec audit / doc budget / memory audit / telemetry / skill & subagent install drift / regression / doc links
node scripts/healthcheck.mjs --ci  # CI mode (skips surfaces that depend on local install state)
node scripts/accept-plugin-update.mjs   # acceptance after updating plugins in the GUI: activated manifest / log reconciliation / behavior on the installed cache / impeccable launcher branches (`--workspace <dir>` also prints a repo's opening context)
bash plugins/project-guardrails/test/entrypoints.test.sh   # hook regression (zero-config injection / threshold parity / negative mutations)
node scripts/check-md-links.mjs . # Markdown relative links (run after moving any doc; pass an absolute repo path for other repos)
```

Single-user plugins get no bug reports from the outside, so hooks ship **lightweight telemetry**: every emit/pass appends one line to `~/.zcode/hooks/plugin-telemetry.jsonl` (auto-rotated at 512KB / 2000 lines, local file only, nothing leaves the machine; `PLUGIN_TELEMETRY=off` disables). An entry script's top-level fallback pass is logged as `fail_open` with an error summary — the hook hit an unexpected error and that run's output was lost; it leaves no trace in the ZCode log, and the healthcheck's telemetry surface lists it separately. GitHub Actions runs the same set on every push / PR and weekly (unit tests + hook regression suite + CI-mode healthcheck — see [`.github/workflows/health.yml`](.github/workflows/health.yml), Chinese) alongside a local scheduled check.

---

## Documentation

| Looking for | Go to |
|---|---|
| Per-plugin install / verify / rollback | `plugins/<name>/README.md` |
| Contributing: adding plugins/skills, hooks development rules, troubleshooting | [CONTRIBUTING.md](CONTRIBUTING.md) |
| Component linkage map: triggers, shared state, dependencies, and verification tiers | [docs/linkage-map.md](docs/linkage-map.md) |
| ZCode capability-gap analysis | [docs/analysis/zcode-capability-gaps.md](docs/analysis/zcode-capability-gaps.md) |
| Subagents: definition files (copy and use), how to write one, verification and troubleshooting | [subagents/README.md](subagents/README.md) |
| The 11 upstream engineering-discipline skills: source, license and trade-offs | [docs/upstream/mattpocock-skills/README.md](docs/upstream/mattpocock-skills/README.md) |
| Project rules — read before touching plugin code | [AGENTS.md](AGENTS.md) |
| Handoff: todo ledger + dated log segments | [HANDOFF.md](.agents/HANDOFF.md) |
| Milestones: distilled long-term conclusions | [history.md](.agents/history.md) |
| Skill directory conventions | [skills/README.md](skills/README.md) |

Deep-dive documents are mostly written in Chinese; the structure and code comments should get you through.

---

## Contributing

PRs welcome. The full walkthrough for adding plugins/skills, the hook output protocol, and a field-tested gotcha list live in [CONTRIBUTING.md](CONTRIBUTING.md). Two hard rules:

1. Plugin `name` must match `^[a-z0-9][a-z0-9._-]{0,127}$`;
2. On release, **bump the version in four places together** — the plugin's `plugin.json`, the root `marketplace.json`, and the plugin tables in this file and `README.md` (the update check depends on it; missing one leaves something out of sync).

---

## License

**MIT** — see [LICENSE](LICENSE).

The `impeccable` plugin is vendored from [pbakaus/impeccable](https://github.com/pbakaus/impeccable) (**Apache-2.0**, copyright Paul Bakaus and contributors — see [plugins/impeccable/LICENSE](plugins/impeccable/LICENSE) and [NOTICE.md](plugins/impeccable/NOTICE.md)). The adaptation layer on top is MIT, same as this repository.

The 11 skills under `skills/` from [mattpocock/skills](https://github.com/mattpocock/skills) are vendored from upstream (**MIT**, copyright Matt Pocock — see [docs/upstream/mattpocock-skills/LICENSE](docs/upstream/mattpocock-skills/LICENSE)); `architecture-diagram` is vendored from [Cocoon-AI/architecture-diagram-generator](https://github.com/Cocoon-AI/architecture-diagram-generator) (**MIT**, copyright Cocoon AI — see [docs/upstream/architecture-diagram-generator/LICENSE](docs/upstream/architecture-diagram-generator/LICENSE)); carry the license along when copying them elsewhere.

---

<p align="center">
  Made by <a href="https://jtstudiotw.com"><strong>JTStudioTW</strong></a> ·
  Downstream port: <a href="https://github.com/benntqoo/minimax-code-plugin"><strong>minimax-code-plugin</strong></a> (ports <code>skill-forge</code>, <code>memory-loop</code>, <code>project-guardrails</code>, and review subagents to MiniMax Code)
</p>
