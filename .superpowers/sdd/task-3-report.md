# Task 3 Report — Parallel Opinion Workflow

## Status

Implemented and committed the OMP-native `/opinion` workflow on `feature/native-fusion`.

## TDD Evidence

### RED

Added `tests/workflow-contract.test.ts` before creating the skill or command, then ran:

```text
bun test tests/workflow-contract.test.ts
```

Observed the expected missing-feature failure:

```text
ENOENT: no such file or directory, open '/home/sglyon/src/omp-fusion/skills/model-opinion/SKILL.md'
ENOENT: no such file or directory, open '/home/sglyon/src/omp-fusion/commands/opinion.md'
0 pass
5 fail
Ran 5 tests across 1 file.
```

The failures were caused by the absent Task 3 production files, not by a test syntax or setup error.

### GREEN — narrow

After adding the minimal skill and command, ran:

```text
bun test tests/workflow-contract.test.ts
```

Observed:

```text
5 pass
0 fail
32 expect() calls
Ran 5 tests across 1 file.
```

### GREEN — full suite

Ran:

```text
bun test
```

Observed:

```text
9 pass
0 fail
85 expect() calls
Ran 9 tests across 2 files.
```

## Live Smoke Test

Initialized a disposable repository containing one `README.txt`, then ran:

```text
omp --extension /home/sglyon/src/omp-fusion --mode json -p "/opinion Should this fixture use one module or two?"
```

Observed in the JSON trace:

- exactly one native `task` tool call;
- exactly two task items, using `fusion-architect` and `fusion-builder`;
- byte-for-byte identical task text: `Should this fixture use one module or two?`;
- one shared batch-level repository context;
- identical output schemas matching `recommendation`, `reasoning`, `evidence[{reference,finding}]`, `risks`, and `confidence`;
- `schemaMode: "strict"` on both items;
- no child `write`, `edit`, or `bash` invocation;
- the architect's successful structured report rendered under `ARCHITECT — claude-fable-5`;
- the builder's schema failure attributed under `BUILDER — gpt-5.6-sol`, without host reconstruction or substitution;
- closing `Agreement` and `Divergence` sections marked unavailable because only one strict report succeeded.

The disposable repository was removed after the run.

## Files

- `skills/model-opinion/SKILL.md`
  - declares all required trigger phrases;
  - rejects empty input with the exact usage string;
  - defines one two-item native OMP task batch;
  - uses the exact shared opinion output contract in strict mode for both roles;
  - preserves role attribution and degraded one-agent behavior;
  - defines deterministic exact-string Agreement/Divergence comparison;
  - forbids writes, subprocesses, retries, synthesis, and winner selection.
- `commands/opinion.md`
  - remains a thin `skill://model-opinion` adapter using `{{ARGUMENTS}}`.
- `tests/workflow-contract.test.ts`
  - covers fan-out, strict mode, identical task text, read-only constraints, attribution, failure handling, deterministic comparison language, trigger metadata, exact command content, and absence of executable orchestration files.

## Commit

```text
a28e6df feat: add parallel opinion workflow
```

## Self-review

- Verified both role and model names against `agents/fusion-architect.md` and `agents/fusion-builder.md`.
- Verified the skill's strict schema uses the contracts' exact required fields and nested evidence fields.
- Verified agent-specific behavior remains in the registered contracts while both task items receive identical request text.
- Verified shared repository context is passed once at batch level.
- Verified the success and failure render paths never synthesize a replacement opinion or choose a winner.
- Verified Agreement and Divergence use exact equality and preserve field/source ordering rather than semantic host judgment.
- Verified no scripts, subprocess wrappers, or write-capable child instructions were added.
- Verified the command body exactly matches the brief.

## Concerns

- The live smoke test exercised the required degraded path because `fusion-builder` returned a report missing `risks` and `confidence`; strict mode correctly rejected it, and the host retained the architect report and attributed the failure. The two-success Agreement/Divergence render path is contract-tested but was not observed in that live run.
- Optional `skill-reviewer` and `plugin-validator` review agents could not start because their runtime had no model selected. This did not affect the Bun contract tests or the direct OMP smoke test.

## Accepted Review Fixes — 2026-07-22

### TDD evidence

Strengthened the package and workflow contracts first, then ran:

```text
bun test tests/package-contract.test.ts tests/workflow-contract.test.ts
```

The expected RED result was:

```text
4 pass
7 fail
48 expect() calls
Ran 11 tests across 2 files. [22.00ms]
```

The failures specifically exposed all five old agent names, the two duplicated per-item `outputSchema` fields, missing async-settlement instructions, and the missing stable multiset rule. A review-driven field-order assertion was also observed RED independently:

```text
6 pass
1 fail
Ran 7 tests across 1 file. [26.00ms]
```

After the fixes, the final narrow run was:

```text
bun test tests/package-contract.test.ts tests/workflow-contract.test.ts

11 pass
0 fail
92 expect() calls
Ran 11 tests across 2 files. [34.00ms]
```

### Rename list

- `agents/fusion-architect.md` → `agents/omp-fusion-architect.md`; frontmatter/interface `fusion-architect` → `omp-fusion-architect`
- `agents/fusion-builder.md` → `agents/omp-fusion-builder.md`; frontmatter/interface `fusion-builder` → `omp-fusion-builder`
- `agents/fusion-synthesizer.md` → `agents/omp-fusion-synthesizer.md`; frontmatter/interface `fusion-synthesizer` → `omp-fusion-synthesizer`
- `agents/fusion-gate-designer.md` → `agents/omp-fusion-gate-designer.md`; frontmatter/interface `fusion-gate-designer` → `omp-fusion-gate-designer`
- `agents/fusion-verifier.md` → `agents/omp-fusion-verifier.md`; frontmatter/interface `fusion-verifier` → `omp-fusion-verifier`

The package contracts and opinion workflow now assert the exact collision-resistant names. The models, thinking levels, read-only tools, and declared output schemas are unchanged.

### Orchestration and comparison fixes

- The skill specifies exactly one two-item `task` batch. Each item has only `name`, `agent`, `task`, and `schemaMode: "strict"`; the duplicated `outputSchema` block and schema definition were removed in favor of each registered agent's declared output schema.
- The skill retains the batch item name-to-role mapping, accepts results returned inline or delivered later by `async-result`, explicitly rejects spawn acknowledgements as results, waits until both items settle, and prohibits a second `task` call.
- Agreement/Divergence now uses stable multiset matching for `reasoning`, `evidence`, and `risks`: walk Architect source order, consume the first unmatched exactly-equal Builder occurrence, then retain unmatched Architect and Builder occurrences in their respective source order with attribution. Evidence equality is the exact `(reference, finding)` pair.

### Live smoke

Ran in the disposable fixture with a bounded timeout:

```text
timeout 240s omp --extension /home/sglyon/src/omp-fusion --mode json -p "/opinion Should this fixture use one module or two?"
```

Result: exit 0 in 84.97 seconds. The trace contained one `task` invocation with exactly `ArchitectOpinion`/`omp-fusion-architect` and `BuilderOpinion`/`omp-fusion-builder`, identical task text, and `schemaMode: "strict"` on both items. Builder completed successfully in 19.5 seconds and Architect completed successfully in 19.7 seconds; no schema retry was needed. The final response rendered both attributed reports plus `Agreement` and `Divergence`. Child traces showed only read operations and structured `yield`; neither child invoked `edit`, `write`, or `bash`.

### Commit

```text
d055a6e3f4ef1110f79c1f80f7e7925f679e0dd0 fix: harden native opinion orchestration
```

### Self-review

- Confirmed the five filenames, frontmatter names, package-test interfaces, and opinion callsites use the collision-resistant names with no old agent files left behind.
- Confirmed the exact YAML batch shape has no duplicated `outputSchema` and retains strict schema mode.
- Confirmed the settlement instructions distinguish acknowledgements from outcomes, cover inline and asynchronous delivery, preserve role mapping, and require both terminal outcomes before rendering.
- Confirmed duplicate comparison items cannot be reused or collapsed and field processing is explicitly ordered `recommendation`, `reasoning`, `evidence`, `risks`, `confidence`.
- Confirmed the final smoke exercised the required two-success path in one task batch without child mutation tools.
- Addressed the independent review finding by making the stable-multiset field list and explicit schema field order consistent.

### Concerns

- None outstanding.

## Final-review invocation and rendering contract — 2026-07-22

### RED

Added source-contract assertions before editing the skill. `bun test tests/workflow-contract.test.ts` produced `30 pass`, `4 fail`, and `239 expect() calls`; the opinion failures exposed the missing dual-form byte-preserving input selection, metadata triggers, normative duplicate rendering, and exact unequal-atomic bullet ordering/shape.

### GREEN

After the declarative fixes, `bun test tests/workflow-contract.test.ts` produced `34 pass`, `0 fail`, and `248 expect() calls`. `bun test` produced `38 pass`, `0 fail`, and `301 expect() calls`. The exact-batch test now parses the only YAML task block and proves exactly two strict items, while the rendering assertions cover `[A, A]` versus `[A]` and Architect-before-Builder atomic divergence.
