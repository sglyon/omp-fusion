---
name: gate-build-verify
description: This skill should be used when the user invokes "/auto-validate" or asks to implement a change through gate-first implementation or a validator-first build, with predeclared acceptance criteria, independent verification, or a bounded correction loop.
---

# Gate Build Verify

Build only against an acceptance gate declared before editing, keep the active host as the sole writer, and accept completion only after a fresh independent verdict. The gate is immutable and the correction loop has a hard three-attempt limit.

## Input and roles

Set `request` to the implementation request supplied by the invoking prompt and preserve it unchanged. For `/auto-validate`, use the command arguments unchanged. For a natural-language trigger, use the full user implementation request unchanged. If `request` is empty or whitespace-only, return exactly:

`/auto-validate <implementation request>`

Then stop without launching an agent.

Use only the registered `omp-fusion-gate-designer` and `omp-fusion-verifier` roles. Both are fresh read-only tasks. Use each registered agent's declared output schema as the single schema source; never supply or duplicate a per-item schema. Gate designer and verifier cannot write. Never let the gate designer or verifier write, implement, run commands, or delegate. The active host is the sole writer. No implementation child may be spawned or used.

Use native declarative orchestration only. No scripts, extensions, subprocess orchestration, or generated executable gates.

## 1. Design the gate before any edit

Build `gateDesignContext` from relevant read-only repository facts and contracts. Make one native OMP `task` call for one fresh read-only gate designer:

```yaml
context: gateDesignContext
tasks:
  - name: GateDesign
    agent: omp-fusion-gate-designer
    task: request
    schemaMode: "strict"
```

Do not edit before the task has settled successfully. A task may return a settled success or failure inline, or it may return a spawn acknowledgement. A spawn acknowledgement is not a result. Retain its job ID and settle through native wait/delivery until its `async-result` arrives. Never issue a second `task` call to poll, retry, or check settlement for the same gate-design task.

A failed or schema-invalid gate-design result enters the gate-design failure procedure in section 2 without editing. A successful result proposes one or more criteria. Each criterion requires `id`, `requirement`, `probe`, and `expected`; `command` is optional. When `command` is present, it is only a candidate non-mutating repository command. During normalization, map each criterion to a concrete safe repository command, direct observation, or explicitly unavailable probe.

## 2. Normalize and freeze the gate

The host normalizes scope; it does not redesign acceptance:

1. Retain only criteria stated or implied by the user. Remove every unrelated criterion.
2. Preserve each retained `id`, `requirement`, `probe`, and `expected` without making the expected result easier.
3. Map every retained criterion to a concrete safe repository command or direct observation. Record an unavailable probe explicitly when neither is safe.
4. Check the retained criteria against the original unchanged request, including its material implied requirements.

Validate the normalized gate after the designer settles and normalization completes, before freezing it. Reject the gate before baseline or edits when any of these conditions holds:

- `id`, `requirement`, `probe`, or `expected` is blank or whitespace-only;
- `command`, when present, is blank or whitespace-only;
- there are duplicate criterion IDs;
- zero criteria remain after normalization;
- any criterion is unrelated to the request; or
- the retained gate does not cover every material requirement stated or implied by the user.

The host may remove unrelated criteria and map probes, but must not invent missing product behavior or silently continue past an empty, malformed, duplicate, or under-covering gate. Schema validity alone does not establish coverage.

For any gate-designer task failure, schema failure, normalization failure, or coverage failure, halt with the exact terminal heading `# BLOCKED — GATE DESIGN FAILED`. Under it, report concrete normalization, schema, and coverage failures; include the exact tool-reported failure when applicable; and state explicitly that no edits were performed. Do not run a baseline probe, make an edit, freeze the gate, or begin implementation attempt 1.

This is a pre-attempt `BLOCKED` state, not an attempt-loop `INCOMPLETE` result.

Proceed if and only if validation succeeds. Freeze the normalized criteria before any edit. The frozen criteria are the acceptance contract for the entire run. On every later attempt and verifier handoff, criteria remain unchanged; the host must never weaken, delete, replace, or reinterpret a retained criterion to obtain green.

## 3. Run a safe baseline

Run the smallest safe probes before editing and capture their output verbatim. Prefer the narrow existing command that directly observes a criterion. For direct observations, record the exact observed artifact and result.

A destructive, interactive, credential-gated, or external-production candidate command is unsafe: replace it with a safe local probe or mark it unavailable and never execute an unavailable probe. Do not execute model-generated scripts, command bodies, or executable gates. Candidate commands are suggestions to inspect; the host independently selects only known repository commands and direct observations.

If every criterion passes at baseline, report that the request is already complete, include the baseline evidence, and stop without editing, spawning a verifier, or entering an implementation attempt.

## 4. Build as the sole writer

When any baseline criterion fails or is unavailable, begin attempt 1. The active host implements the minimal repository change and is the only process permitted to mutate files. Do not spawn an implementation child. Do not grant either read-only role write-capable tools.

An inability to make a safe change still consumes the current implementation attempt. Record that blocker, preserve the fixture and criteria, and continue to exercise, verify, and obtain the independent verdict. Do not bypass a verdict because the request appears impossible.

## 5. Exercise and capture evidence

For each attempt, perform these actions in order:

1. Exercise the changed path directly with the smallest safe local scenario that demonstrates the requested behavior.
2. Run the narrow verification commands mapped to the frozen criteria.
3. Capture the complete command, exit status, stdout, and stderr. Every output byte is retained verbatim; do not summarize, clean up, or rewrite it before verification.
4. Produce a changed-file summary from files the host actually changed during this run. Do not include unrelated pre-existing work.

Exercise the changed path before requesting a verdict. Run the narrow verification commands after the exercise and before creating the verifier handoff.

## 6. Obtain a fresh independent verdict

Create `verifierEnvelope` exactly as `{ request: <original request unchanged>, criteria: <frozen normalized criteria unchanged>, changed_files: <changed-file summary>, output: <verbatim exercise and verification output> }`. Include no host verdict, hidden success claim, rewritten evidence, or feedback from successful criteria.

Then make one native OMP `task` call for one fresh read-only `omp-fusion-verifier` for that attempt:

```yaml
context: verifierEnvelope
tasks:
  - name: GateVerdict
    agent: omp-fusion-verifier
    task: request
    schemaMode: "strict"
```

Use the verifier's declared output schema as the single schema source. Accept a settled success or failure inline. A verifier spawn acknowledgement is not a result: retain its job ID and settle it through native wait/delivery until the matching `async-result` arrives. Never issue a second `task` call to poll, retry, or check settlement for that verdict. A failed or schema-invalid verifier task is a failed verdict with the exact tool-reported failure as its blocker.

## 7. Decide or correct

Before accepting a pass, validate the verdict structurally and semantically. Require exactly one result for every frozen criterion ID, with no missing, duplicate, or unknown IDs; a nonblank `observation` for every frozen criterion; nonempty concrete `evidence`; and evidence that supports or cites every passed criterion by ID. Evidence is concrete only when it identifies the observed command, output, artifact, or direct observation and connects it to the criterion's expected result. Whitespace, generic assurances, and evidence that cannot be attributed to a criterion do not qualify.

Pass only when `passed` is `true` and every criterion result has `passed: true`. More precisely, pass if and only if top-level `passed` is `true`, every frozen criterion result has `passed: true`, no blockers remain, the IDs match exactly, and all observation and evidence checks above succeed. A mismatch, blocker, false criterion, failed task, schema-invalid result, semantically empty or uncited verdict, or unsupported passed criterion is an invalid failed verdict, never green. Record the exact invalidity as a blocker for that attempt.

After a failed verdict, feed into the next host attempt only `blockers` and observations for criteria whose `passed` value is `false`. Do not feed successful observations, general verifier prose, new criteria, or host-authored diagnosis into correction. The original request and frozen criteria remain unchanged. The host may use repository evidence to implement the minimal correction, but verifier feedback is limited to those failed fields. Host-recorded verdict invalidities count as blockers and do not authorize new criteria or weakened acceptance.

There is a maximum of three implementation attempts total. Attempts are numbered 1, 2, and 3; each includes one host build attempt, exercise, narrow verification, and one fresh verdict. A passing verdict stops immediately. For every failed verdict before attempt 3, begin the next numbered attempt even when no safe correction exists, the evidence is unchanged, or the verifier returned an internally inconsistent pass. An `INCOMPLETE` result is forbidden before the third failed verdict within the implementation-attempt loop. The early-`INCOMPLETE` prohibition applies only after implementation attempt 1 begins; a pre-attempt `BLOCKED` gate-design failure is distinct. After the third failed verdict, halt and render an explicit `INCOMPLETE` verdict with the unchanged criteria, latest verifier blockers, failed criterion observations, and latest verbatim evidence. No fourth attempt, verifier call, retry, fallback, or relabeling as complete is permitted.

## Safety invariants

- Never execute model-generated scripts, extensions, command bodies, or gates.
- Never let the gate designer or verifier write.
- Never weaken criteria to obtain green.
- Never execute destructive, interactive, credential-gated, or external-production commands.
- Never create a custom runner or use subprocess orchestration for this workflow.
- Never treat an acknowledgement, partial response, or host opinion as a structured task result.
