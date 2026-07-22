---
name: model-opinion
description: This skill should be used when the user invokes "/opinion", asks to "compare model opinions", requests "independent Fable/Sol perspectives", or wants "side-by-side analysis" from Fable and Sol.
---

# Model Opinion

Return two independent, attributed opinions. Keep the workflow comparative: do not merge the reports into a third answer.

## Input

Treat the text following `/opinion` as the request. If it is empty or whitespace-only, stop and return exactly:

`/opinion <question or task>`

Do not launch agents for an empty request.

## Read-only boundary

Perform no project mutation during this workflow. Do not invoke `write`, `edit`, or `bash`. Do not grant or request write-capable tools for either child. Use only the registered read-only `omp-fusion-architect` and `omp-fusion-builder` contracts; never ask either child to implement, patch, run a subprocess, or delegate.

## Parallel task batch

Build `request` from the user's request text without role-specific prefixes, suffixes, or edits. Build `sharedContext` once from the same working directory, repository facts, constraints, and relevant file context. Keep role-specific direction in the registered agent contracts, not in either task prompt.

Make exactly one native OMP `task` call containing one task batch with exactly these two items. Pass identical request text as `task: request` to both items and the same shared repository context through the batch-level `context` field. Use each registered agent's declared output schema as the single schema source:

```yaml
context: sharedContext
tasks:
  - name: ArchitectOpinion
    agent: omp-fusion-architect
    task: request
    schemaMode: "strict"
  - name: BuilderOpinion
    agent: omp-fusion-builder
    task: request
    schemaMode: "strict"
```


Capture the single call's two item identities before handling its response. Each item may return a settled success or failure inline, or a spawn acknowledgement containing a job ID. A spawn acknowledgement is not a result. Retain the job ID to role mapping for every acknowledged item and wait for its `async-result` delivery. Do not render until both items have settled, whether inline or asynchronously, and classify each item only from its settled result.

Waiting for the original jobs to deliver results does not authorize another spawn. Never issue a second `task` call as a retry, fallback, tie-breaker, settlement check, or synthesis pass.

## Failures

Handle each item outcome independently.

- When both items succeed, render both complete structured reports.
- When one item fails, retain and render the successful report, render the tool-reported failure under the failed role's normal heading, and identify the failed role. Do this without substituting host judgment, reconstructing missing fields, retrying with another model, or treating the surviving report as consensus.
- When both items fail, render both attributed tool-reported failures.

For fewer than two successful reports, render `Agreement` and `Divergence` with the bullet `Unavailable: requires two successful structured reports.` Do not infer comparison points from a failure.

## Output

Render successful fields without rewriting their substance, in this order:

1. `recommendation`
2. `reasoning`
3. `evidence`, preserving each `reference` and `finding`
4. `risks`
5. `confidence`

Use these exact top-level report headings:

```text
ARCHITECT — claude-fable-5
BUILDER — gpt-5.6-sol
Agreement
Divergence
```

Close with `Agreement` and `Divergence` bullet lists. Derive them mechanically by exact equality, never by semantic similarity:

- Compare `recommendation` and `confidence` as atomic strings. Put equal values in `Agreement`; put unequal values, attributed to each role, in `Divergence`.
- Apply this rule to `reasoning`, `evidence`, and `risks` as stable multisets. Walk Architect items in source order. For each Architect item, select the first unmatched exactly-equal Builder item. If found, mark that Builder item matched and append the item once to `Agreement`. Otherwise, append the Architect item to `Divergence` with role attribution. After the Architect walk, append all remaining unmatched Builder items in Builder source order to `Divergence` with role attribution. Do not collapse, reorder, or reuse duplicate occurrences.
- For `reasoning` and `risks`, exact equality means equal strings. For `evidence`, exact equality means both values in the `(reference, finding)` pair are exactly equal.
- Process fields in this order: recommendation, reasoning, evidence, risks, confidence. If a comparison list is empty, emit `- None by exact comparison.`

Do not synthesize a combined answer or final recommendation. Do not choose a winner. Do not add an unrequested verdict, tie-break, priority, or host-authored interpretation after `Divergence`.
