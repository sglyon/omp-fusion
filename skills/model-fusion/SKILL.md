---
name: model-fusion
description: This skill should be used when the user invokes "/fusion", asks to compare or reconcile Fable architecture with Sol execution analysis, requests "fused perspectives" or an "attributed synthesis", or wants an attributed "consensus/divergence decision" that preserves dissent and rejected claims.
---

# Model Fusion

Produce one attributed planning decision from independent architecture and execution reports. Preserve consensus, divergence, and rejected claims; never implement the decision.

## Input

Treat the text following `/fusion` as the original request. If it is empty or whitespace-only, stop and return exactly:

`/fusion <question or task>`

Do not launch agents for an empty request.

## Read-only boundary

Keep the entire workflow read-only. Do not implement code. Do not mutate repository state. Do not use custom runtime or subprocess orchestration. Do not invoke `write`, `edit`, or `bash`. No child may write. Do not grant or request write-capable tools for any child, and never ask a child to implement, patch, run a subprocess, or delegate.

Use only the registered read-only `omp-fusion-architect`, `omp-fusion-builder`, and `omp-fusion-synthesizer` contracts. Use each registered agent's declared output schema as the single schema source; do not supply or duplicate a per-item schema.

## Stage 1 — parallel independent reports

Build `request` from the original request without role-specific prefixes, suffixes, or edits. Build `sharedContext` once from the same working directory, repository facts, constraints, and relevant file context. Keep role-specific direction in the registered agent contracts.

Make exactly one native OMP `task` call containing exactly one two-item batch. Give both items identical request text and the same shared repository context:

```yaml
context: sharedContext
tasks:
  - name: FusionArchitect
    agent: omp-fusion-architect
    task: request
    schemaMode: "strict"
  - name: FusionBuilder
    agent: omp-fusion-builder
    task: request
    schemaMode: "strict"
```

Capture both item identities before handling the response. A settled success or failure may be returned inline. An item may instead return a spawn acknowledgement containing a job ID; a spawn acknowledgement is not a result. Retain the job ID to role mapping and wait for each acknowledged item's `async-result` delivery. Do not issue another `task` call to poll, retry, or check settlement. Wait until both stage-one items have settled, then classify each role only from its settled result.

## Stage-one barrier and failures

Enter Stage 2 only after both stage-one roles have settled successfully with valid structured results. Do not spawn the synthesizer while either role is pending, acknowledged but unsettled, failed, or schema-invalid.

If either role fails or is schema-invalid, stop before Stage 2. A schema-invalid role uses the same attributed failure rendering as a failed role. Render any surviving complete report without rewriting its substance, followed by the tool-reported failure under the failed or schema-invalid role's heading. Identify that role explicitly. If both fail or are schema-invalid, render both attributed tool-reported failures. Never reconstruct a missing report, infer consensus from one report, retry a role, or substitute host judgment.

Use these stage-one attribution headings for failure output:

```text
ARCHITECT — claude-fable-5-2
BUILDER — gpt-6.1-sol
```

## Stage 2 — fresh attributed synthesis

After both stage-one roles have settled successfully, create `stageOneEnvelope` as a lossless named object exactly shaped `{ architect: <exact architect result>, builder: <exact builder result> }`, with no other keys. Each source result appears exactly once, unchanged. Bind each result to its named key from the retained Stage 1 item identity or job-ID-to-role mapping; role attribution is independent of list ordering.

Pass exactly two inputs once to the fresh synthesizer: the original request unchanged as `task: request` and that named envelope as the batch-level `context: stageOneEnvelope`. Do not summarize, normalize, or rewrite either result. Do not add repository context, host analysis, prior messages, instructions, acknowledgements, tool traces, or other material. Do not pass inherited role history.

Make one new native OMP `task` call with one fresh synthesizer after the barrier:

```yaml
context: stageOneEnvelope
tasks:
  - name: FusionSynthesis
    agent: omp-fusion-synthesizer
    task: request
    schemaMode: "strict"
```

Use the synthesizer's declared output schema as the single schema source. Capture the synthesis item identity. A settled success or failure may return inline; a synthesizer spawn acknowledgement is not a result. Retain any job ID and wait for its `async-result` delivery. Do not render until a settled synthesizer result arrives, and do not issue another `task` call to poll, retry, or check settlement.

Before rendering, compare the settled synthesis with both named source results. As a semantic postcondition, every substantive role-specific or conflicting item must appear in the matching `architect_only` or `builder_only` list or in `rejected` with a reason and the correct `source` provenance. Consensus items must be supported by both inputs. A consensus claim that lacks support in one or both named inputs is invalid and uses the diagnostic-only `unsupported` category; this includes claims supported by neither input. This evidence category does not change the synthesizer `rejected.source` schema, which remains `architect | builder | both`. A rejected item's `source` must be `architect` when only the architect supplied the claim, `builder` when only the builder supplied it, and `both` when both supplied it. Treat any synthesis that violates this postcondition as invalid; never repair, complete, or reclassify it on the host.

For an actual failed or invalid strict task result, render exactly this order:

```text
SYNTHESIS — claude-fable-5-2
<exact tool-reported failure>

ARCHITECT — claude-fable-5-2
<intact Architect Stage 1 report>

BUILDER — gpt-6.1-sol
<intact Builder Stage 1 report>
```

For a schema-valid settled result that violates the semantic attribution postcondition, render exactly this order:

```text
SYNTHESIS — claude-fable-5-2
INVALID SYNTHESIS — attribution postcondition violated
- <expected source>: <claim identifier if present, otherwise exact claim string>

ARCHITECT — claude-fable-5-2
<intact Architect Stage 1 report>

BUILDER — gpt-6.1-sol
<intact Builder Stage 1 report>
```

Render one evidence bullet for every concrete missing, misattributed, or unsupported claim. Missing or misattributed one-sided claims continue to use `architect`, `builder`, or `both` as their expected source. For those categories, use the stable claim identifier when the source report provides one; otherwise use the exact claim string. For an unsupported consensus claim, use its exact text and render the bullet exactly as `- unsupported: <exact consensus claim text>`. Remove only exact duplicate bullets. Sort categories in `architect`, `builder`, `both`, `unsupported` order. After removing exact duplicate bullets, sort within each category lexicographically by exact claim text.

Keep both Stage 1 reports unchanged in both paths. Do not retry, repair, or author a host synthesis. Do not replace the synthesizer.

## Successful output

Render the settled structured synthesis without rewriting its substance, using these exact top-level headings in this order:

```text
Decision
Consensus
Architect-only
Builder-only
Rejected
Next actions
```

Render `decision` under `Decision`. Render `consensus`, `architect_only`, `builder_only`, and `next_actions` as bullet lists. Under `Rejected`, render every object as `[<source>] <claim> — <reason>`, retaining its declared source exactly as `architect`, `builder`, or `both`.

Always preserve every one-sided finding returned in `architect_only` or `builder_only`, even when it does not support the final decision. Preserve every rejected claim with its source and reason. Do not erase, merge, reclassify, reorder, or silently omit dissent, uncertainty, one-sided material, or rejected claims while rendering.
