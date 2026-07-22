# Task 4 Report — OMP-native attributed model fusion

Date: 2026-07-22  
Branch: `feature/native-fusion`

## Status

Implemented and committed the read-only, two-stage `/fusion` workflow using the collision-resistant registered agents:

- `omp-fusion-architect`
- `omp-fusion-builder`
- `omp-fusion-synthesizer`

The workflow performs one strict two-item Stage 1 task batch, waits for both inline or asynchronous settlements, stops on attributed Stage 1 failure, and otherwise starts one fresh strict synthesizer only after the barrier. Stage 2 receives the original request once as its task and the two exact structured Stage 1 results once as batch context, with no inherited role history.

## RED

Added seven workflow contract tests before creating the skill or command, then ran:

```text
bun test tests/workflow-contract.test.ts

7 pass
7 fail
Ran 14 tests across 1 file. [35.00ms]
```

All seven new tests failed for the expected missing-feature reason: `skills/model-fusion/SKILL.md`, `commands/fusion.md`, and the model-fusion skill directory did not exist.

The first bounded live smoke exposed an additional Stage 2 prompt-shape issue: Stage 1 completed both reports, but the synthesizer refused the extra fixed synthesis directive. The Stage 2 contract test was corrected first to require the minimal native shape (`context: stageOneResults`, `task: request`) and observed RED:

```text
bun test tests/workflow-contract.test.ts

13 pass
1 fail
Ran 14 tests across 1 file. [18.00ms]
```

The failure showed the old `context: synthesisInput` / `task: synthesisDirective` shape versus the required `context: stageOneResults` / `task: request` shape.

## GREEN

After the minimal implementation and Stage 2 correction, the narrow contract suite passed:

```text
bun test tests/workflow-contract.test.ts

14 pass
0 fail
91 expect() calls
Ran 14 tests across 1 file. [21.00ms]
```

Fresh full contract verification immediately before commit passed:

```text
bun test tests

18 pass
0 fail
144 expect() calls
Ran 18 tests across 2 files. [21.00ms]
```

## Live smoke evidence

Created disposable Git fixture `/tmp/omp-fusion-task4.rXZeEG` containing one tracked `cache.ts`, then ran with a 240-second bound:

```text
timeout 240s omp --extension /home/sglyon/src/omp-fusion --mode json -p "/fusion Design the smallest safe cache invalidation API for this fixture."
```

Successful rerun evidence:

- Exit code: `0`; elapsed: `185.98s`.
- Stage 1 issued one native task batch and spawned exactly `FusionArchitect`/`omp-fusion-architect` and `FusionBuilder`/`omp-fusion-builder` with the same request and shared context.
- `FusionBuilder` settled successfully in `44.4s`.
- `FusionArchitect` settled successfully in `51.6s`.
- Only after both Stage 1 successes, the trace issued the fresh `FusionSynthesis`/`omp-fusion-synthesizer` task with the original request as `task`, exact Stage 1 results as context, and `schemaMode: "strict"`.
- `FusionSynthesis` settled successfully in `40.4s`.
- Final output rendered all six required headings in order: `Decision`, `Consensus`, `Architect-only`, `Builder-only`, `Rejected`, `Next actions`.
- The final `Architect-only` and `Builder-only` sections retained one-sided findings, and `Rejected` retained each rejected claim with a reason.
- `git status --short` in the disposable fixture was empty after the run, proving no tracked or untracked fixture mutation.

The initial smoke also verified the failure path: both Stage 1 reports survived an attributed synthesizer failure without host-authored synthesis. The revised minimal Stage 2 prompt shape then produced the fully successful evidence above.

## Files

- `skills/model-fusion/SKILL.md`
  - Adds trigger metadata for `/fusion`, “fuse model perspectives,” “attributed synthesis,” and “consensus/divergence decision.”
  - Defines the strict Stage 1 fan-out, inline/async settlement barrier, attributed failure handling, fresh Stage 2 synthesizer, exact-input isolation, settlement wait, six-section rendering contract, dissent preservation, and read-only boundary.
- `commands/fusion.md`
  - Thin adapter loading `skill://model-fusion` and forwarding `{{ARGUMENTS}}`.
- `tests/workflow-contract.test.ts`
  - Adds seven contracts covering exact native batches, strict schema ownership, async settlement, Stage 1 failure stop, fresh isolated synthesis, complete attribution rendering, triggers, exact command text, and absence of executable orchestration.

## Commit

```text
e47084501e14f622c204301a46df279c1773f4cd feat: add attributed fusion workflow
```

## Self-review

- Verified all agent names against the renamed registered contracts; no stale unprefixed names remain in the implementation.
- Verified Stage 1 has exactly two items in one native task call, with identical `task: request`, one batch-level shared context, strict mode, and no per-item schema duplication.
- Verified acknowledgements are explicitly non-results, job IDs retain role attribution, both roles must settle, and settlement uses native async delivery/wait rather than another task call.
- Verified every Stage 1 failure state stops before synthesis and preserves any surviving report with the tool-reported attributed failure.
- Verified Stage 2 is a fresh one-item native task call issued only after two valid Stage 1 successes.
- Verified Stage 2 passes the unchanged original request plus one named `{ architect, builder }` envelope; each exact structured result appears once under its role key, and no host analysis, repository context, prior messages, role history, acknowledgements, or traces are forwarded.
- Verified the synthesizer also waits through inline or asynchronous settlement without polling or retrying through task.
- Verified successful rendering uses the exact six headings and does not filter, merge, reorder, or erase one-sided/rejected material.
- Verified neither the host workflow nor any child is granted or instructed to use write, edit, bash, custom runtime, subprocess, implementation, or mutation behavior.
- Verified the model-fusion skill directory contains only `SKILL.md`; no scripts or custom orchestration were added.
- Verified the thin command body exactly matches the approved brief.

## Concerns

- No known implementation concern remains after the successful bounded smoke and full contract suite.
- Optional `skill-reviewer` and `plugin-validator` review agents could not start because their runtime reported `No model selected`; this did not affect the direct contract tests or live OMP smoke.

## Accepted review fixes — deterministic attribution

The accepted Task 4 findings were fixed without removing `schemaMode: "strict"`:

- Stage 1 results now cross the barrier only in `{ architect: <exact architect result>, builder: <exact builder result> }`; both the workflow and synthesizer contracts require each source result exactly once and unchanged, with role attribution independent of list ordering.
- The fresh synthesizer receives the unchanged original request as its task and only the named envelope as context.
- Both contracts require every substantive one-sided or conflicting item to be accounted for in its matching role list or in `rejected` with a reason, and require every consensus item to have support in both inputs.
- Invalid synthesis uses the same failure path as a failed synthesis: `SYNTHESIS — claude-fable-5`, tool-reported failure, intact Architect report, then intact Builder report, with no retry or host synthesis.
- Workflow tests cover the named envelope, literal single occurrence of the exact envelope shape in each contract, unchanged/exact-once requirements, ordering-independent attribution, semantic postcondition, and exact failure layout.

### Review-fix RED

The contract changes were written first and produced the expected three missing-contract failures:

```text
bun test tests/workflow-contract.test.ts

13 pass
3 fail
81 expect() calls
Ran 16 tests across 1 file. [19.00ms]
```

The failures were the old `context: "stageOneResults"` instead of `context: "stageOneEnvelope"`, the absent semantic postcondition, and the absent exact synthesis-failure layout.

### Review-fix GREEN

Fresh verification after the final exact-occurrence assertion:

```text
bun test tests/workflow-contract.test.ts

16 pass
0 fail
108 expect() calls
Ran 16 tests across 1 file. [18.00ms]
```

```text
bun test

20 pass
0 fail
161 expect() calls
Ran 20 tests across 2 files. [25.00ms]
```

### Review-fix bounded live `/fusion` smoke

Created tracked fixture `/tmp/omp-fusion-task4-fix.9AdGJv/cache.ts` and ran:

```text
timeout 240s omp --extension /home/sglyon/src/omp-fusion --mode json -p "/fusion Design the smallest safe cache invalidation API for this fixture."
```

Observed evidence from the complete 4,331-event JSON trace:

- Process exit code `0`; elapsed `171.71s`.
- Stage 1 used one task batch. `FusionArchitect` completed in `39.9s`; `FusionBuilder` completed in `57.9s`.
- Stage 2 started only after both Stage 1 reports settled, used `schemaMode: "strict"`, and received the original request unchanged as its task.
- Parsed Stage 2 context had exactly the keys `architect` then `builder`. Deep equality against the delivered Stage 1 results returned `true` for both named values, proving successful named attribution with no mutation or duplication.
- `FusionSynthesis` returned a tool-reported `reasoning_extraction` refusal after `3.2s`. The host did not retry or synthesize. It rendered `SYNTHESIS — claude-fable-5` and the refusal first, followed by the Architect then Builder reports; both rendered JSON reports parsed deeply equal to their delivered Stage 1 source results.
- `git status --short` in the fixture was empty after the run, proving no tracked or untracked fixture mutation.
- Optional `skill-reviewer` and `plugin-validator` reruns again failed to start with `No model selected`; direct contract and live trace verification were unaffected.
