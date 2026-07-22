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

Perform no project mutation during this workflow. Do not invoke `write`, `edit`, or `bash`. Do not grant or request write-capable tools for either child. Use only the registered read-only `fusion-architect` and `fusion-builder` contracts; never ask either child to implement, patch, run a subprocess, or delegate.

## Parallel task batch

Build `request` from the user's request text without role-specific prefixes, suffixes, or edits. Build `sharedContext` once from the same working directory, repository facts, constraints, and relevant file context. Keep role-specific direction in the registered agent contracts, not in either task prompt.

Make one native OMP `task` call containing one task batch with exactly these two items. Pass identical request text as `task: request` to both items and the same shared repository context through the batch-level `context` field:

```yaml
context: sharedContext
tasks:
  - name: ArchitectOpinion
    agent: fusion-architect
    task: request
    outputSchema: opinionSchema
    schemaMode: "strict"
  - name: BuilderOpinion
    agent: fusion-builder
    task: request
    outputSchema: opinionSchema
    schemaMode: "strict"
```

Define `opinionSchema` identically for both items and exactly from the two agent contracts:

```yaml
type: object
required: [recommendation, reasoning, evidence, risks, confidence]
properties:
  recommendation:
    type: string
  reasoning:
    type: array
    items: { type: string }
  evidence:
    type: array
    items:
      type: object
      required: [reference, finding]
      properties:
        reference: { type: string }
        finding: { type: string }
  risks:
    type: array
    items: { type: string }
  confidence:
    type: string
    enum: [high, medium, low]
```

Wait for the single batch call to return both item outcomes. Never issue a second task call as a retry, fallback, tie-breaker, or synthesis pass.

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

Close with `Agreement` and `Divergence` bullet lists. Derive them mechanically by exact string equality, never by semantic similarity:

- Compare `recommendation` and `confidence` as atomic strings. Put equal values in `Agreement`; put unequal values, attributed to each role, in `Divergence`.
- Compare `reasoning` and `risks` as ordered source lists. Put exact items present in both lists in `Agreement`. Put every unmatched item in `Divergence`, preserving source order and role attribution.
- Compare each evidence item as the exact `(reference, finding)` pair. Put pairs present in both reports in `Agreement`. Put unmatched pairs in `Divergence`, preserving source order and role attribution.
- Process fields in the schema order shown above. If a comparison list is empty, emit `- None by exact comparison.`

Do not synthesize a combined answer or final recommendation. Do not choose a winner. Do not add an unrequested verdict, tie-break, priority, or host-authored interpretation after `Divergence`.
