# Task 3 Report

## Status

Complete.

## Changes

- Added 11 behavior-oriented declarative boardroom contract tests to `tests/workflow-contract.test.ts`.
- Covered exact thin-command delegation, invocation extraction, topic byte preservation, persona precedence and validation, the single strict room batch, shared persona envelopes, runtime identity binding, exact IRC envelopes and correlation, six ordered barriers, deadlines and grace handling, deterministic final rendering, failure evidence preservation, and the SKILL.md-only directory boundary.
- Kept every pre-existing test unchanged.

## Verification

Command:

```text
bun test tests/workflow-contract.test.ts
```

Observed result:

```text
34 pass
11 fail
Ran 45 tests across 1 file.
```

All 11 new failures are `ENOENT` for exactly the intentionally absent boardroom artifacts:

- `commands/boardroom.md`
- `skills/model-boardroom/SKILL.md` (including the expected absent skill directory)

All 34 pre-existing workflow tests pass. There are no syntax failures or unrelated regressions. `git diff --check` passed.

## Review fix evidence

- Replaced every incorrect member agent ID in the room batch and `model_role` mapping with the registered package IDs: `omp-fusion-board-member-fable`, `omp-fusion-board-member-sol`, and `omp-fusion-board-member-opus`.
- Removed the source-wide negative regex for the literal broadcast form. Exact runtime addressing remains observable through the required `Address \`hub send\` only to the bound exact runtime agent ID` and `Never broadcast` assertions, while documentation may quote the forbidden form.
- Re-ran `bun test tests/workflow-contract.test.ts`: 34 tests passed and the same 11 boardroom tests failed only with `ENOENT` for the intentionally absent command or skill artifacts.

## Self-review

- Confirmed every requirement in `task-3-brief.md` is represented by an observable assertion.
- Confirmed the primary room batch is YAML-parsed and structurally compared, rather than source-text matched.
- Confirmed barriers, exact addressing, native `replyTo`, protocol violations, deadline/grace behavior, and failure preservation are independently pinned.
- Confirmed the commit contains only `tests/workflow-contract.test.ts`.

## Commit

`ec77761 test: define boardroom workflow contract`
- Fix commit: `fix: align boardroom workflow contract`
