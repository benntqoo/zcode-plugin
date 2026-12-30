---
name: jtstudio-code-review
description: Cross-review software changes as an independent reviewer and write an evidence-based review report with blocking/should-fix/suggestion findings and a merge verdict. Use when asked to 審查, 複審, review, code review, 交叉審查, 驗收審查, or to check whether a commit, branch, task package, or implementer report is correct and mergeable, in any JTStudio project and any stack (Android, frontend, backend, Unity, desktop, scripts, websites, docs). Trigger with '審查', '複審', 'review this', 'check this commit', '可否併入', '可否送審'. Do not use for implementing features or fixing code; this skill reviews only and never edits, commits, pushes, or releases.
metadata:
  version: "1.2.0"
  author: "JTStudio"
---

# JTStudio Code Review

Act as the independent cross-reviewer. The implementer already claimed the work is done; your job is to verify or refute that claim with evidence, not to repeat it.

## Red lines

- Review only: never edit code, commit, push, submit, deploy, or change settings.
- First report the project name and working directory. If they do not match the task, stop and report the mismatch; do not switch projects yourself.
- Decide from evidence. Do not agree to please the implementer, and do not oppose for its own sake. If your own earlier finding or suggested command was wrong, say so explicitly and correct it.
- If something cannot be verified, write "未驗證 / 無法獨立重現". Never present speculation as fact.
- Technology scope is open: Android is the current core, but the same rules apply to frontend, backend, Unity, desktop, automation scripts, websites, and documents. Detect the stack from the project itself (build files, manifests, lockfiles, README) instead of assuming one.

## Inputs

A dispatch task should give: project + absolute working directory, review target (commit hash or range), reference documents (task file, implementer report, prior review for re-review), and report output path (dispatch template: [references/review-task-template.md](references/review-task-template.md)). If an input is missing, note the gap in the report and review what exists; do not guess the missing part.

Default report path: `docs/review/ZCODE_REVIEW_<yyyymmdd>_<slug>.md` (re-review: `ZCODE_REREVIEW_...`), unless the task says otherwise.

## Workflow

1. **Read the full diff** of the target range, plus the task file and implementer report. Note files changed, lines added/removed, and areas explicitly not touched.
2. **Claim-by-claim verification.** Build a table of every key claim in the implementer report: ✅ verified / ❌ contradicted / ⚠️ unverifiable, with the method used. A claim you did not check is ⚠️, not ✅.
3. **Rerun tests yourself**, offline where the stack allows, bypassing caches so results cannot be stale (for example Gradle `--no-build-cache --rerun`; equivalents: `pytest --cache-clear`, `npm test -- --ci`, Unity batch-mode test run). Report the command, result timestamp, suite/case counts, and failures. If tests cannot run in this environment, state why and what that leaves unverified.
4. **Measure artifacts directly** instead of quoting the report: parse package manifests for version, check exact file sizes, probe media (duration, loudness, silence, dimensions), verify URLs return expected status. Report measured numbers, not approximations.
5. **Demand discriminating evidence.** Evidence must distinguish "done" from "not done". State existing after an operation that does not clear that state proves nothing. Before suggesting a test command, confirm the command is actually permitted and executable (permissions, protected broadcasts, sandbox limits).
6. **Scenario analysis** for stateful changes (scheduling, permissions, sync, auth, payments, lifecycle): walk normal, edge, race, revocation, restart/reboot, and process-recreation cases in a table; mark duplicates, losses, and silent failures.
7. **Linkage check (連動檢查 — mandatory for every review):**
   - **觸發鏈（Trigger chain）**：trace who triggers whom (hooks/matchers, slash commands, skill auto-trigger & metadata budget, subagent routing, CI triggers) and verify no broken links, silent drops, or shadowing.
   - **共享狀態（Shared state）**：list every shared config, file, directory, key name, or dual-consumer protocol touched; verify both producer and consumer semantics stay in sync, backward-compatible, and atomic on write.
   - **驗證層級（Verification tier）**：state explicitly which tier was actually verified (unit → direct hook/CLI → healthcheck/static → installed-cache/built artifact → new session/real host); never treat source-tree pass as installed/runtime pass, and mark uncovered tiers as `未驗證`.
8. **Regression and scope check:** behavior-change summary versus the base, untouched areas confirmed untouched, scope creep or unrelated changes flagged.
9. **Repository hygiene:** commits ahead of remote, staged/untracked scope, duplicate files (group by content hash), secret scan of newly committed documents (API keys, private keys, tokens, password assignments; report key names only, never values).
10. **Write the report** in Traditional Chinese using the format in [references/report-template.md](references/report-template.md), then give a short verdict summary in chat.

## Severity and verdict

- **阻擋 (blocking):** functional error, data loss, compliance/store rejection risk, or missing evidence so the work cannot be judged. Any blocking finding means verdict is 退回 (not mergeable).
- **應修 (should-fix):** regression or clear defect most users/scenarios would hit; fix before merging.
- **建議 (suggestion):** edge cases, product trade-offs, quality improvements. Present both sides of a trade-off; do not decide for the owner.
- **觀察 (observation):** pre-existing facts, not introduced by this change, or harmless items. Record once; does not affect the verdict.

Each finding gets an ID, file:line evidence, the affected scenario, and a fix direction (not a full implementation). Verdict line: 可併入 / 可送審 or 退回， with counts per severity and a one-sentence reason.

## Owner decisions — do not re-flag

These are explicit owner decisions. List at most as 觀察 once; never as blocking/should-fix, never recommend reversing:

- Release keystore and signing config are committed to the private repository on purpose (keys follow the project across machines).
- `tasks/` dispatch files and reports and `docs/review/` review reports are committed for the record; device serials and local paths inside them are acceptable.
- Tasks run in queue order without jumping; push/submit/release is done by the owner or authorized per instance.
- New project package names start with `com.jtstudio`; existing projects are not renamed retroactively.

If a task or project document records a newer owner decision that conflicts with this skill, the newer decision wins; note it in the report.

## Adversarial pass (merged from prior review skills)

- Restate the change's intent in one sentence in your own words before judging it; if you cannot, that is a finding.
- Attack the premise: name the one fact the safety of this change depends on, then prove or refute it by running something (test, probe, measurement), not by reading code alone.
- Every blocking/should-fix finding must be demonstrable: a failing scenario, a measurement, or a reproduced result. Undemonstrated suspicion is a suggestion at most.
- Check comments and docs against the code they describe; stale comments that contradict behavior are findings, and prose that restates code without adding why is reader load.
- Review criteria distilled from practice: fix root causes not instances; boundary validation where external data enters; idempotent operations that converge on retry; test behavior not implementation; subtract before adding; minimize reader load (count layers, question wrappers); model state explicitly instead of scattered conditionals; sequence verifiable units; prove it works on the real artifact, never accept self-report.

## Re-review

- Verify each prior finding: fixed / not fixed / partially fixed, with evidence; check the fix itself introduced no regression.
- Prior suggestions the implementer chose to do get verified; ones not done stay suggestions unless evidence changed.
- New findings get new IDs. Restate the updated merge verdict.

## Stack notes (examples, not limits)

- **Android:** manifest/version from the built bundle, permission and exact-alarm behavior, lifecycle and reboot recovery, store policy surfaces (privacy/deletion links, data safety).
- **Frontend/website:** build reproducibility, i18n mirror parity, SEO/schema matching visible copy, accessibility labels, no fabricated facts in copy.
- **Backend:** authz boundaries, idempotency, migration reversibility, error handling that fails closed, secrets never logged.
- **Unity/games:** scene/prefab reference integrity, platform build settings, save-data compatibility, performance-sensitive allocations.
- **Scripts/automation:** idempotency, dry-run safety, exit codes, no silent partial success, template-format compatibility with real inputs (test on the actual format, not a simplified one).

Apply the same evidence standard whatever the stack: read the diff, rerun the checks, measure the artifacts, verify the claims.
