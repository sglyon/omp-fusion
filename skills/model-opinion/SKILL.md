---
name: model-opinion
description: This skill should be used when the user invokes "/opinion", asks to "compare model opinions" or for "two independent model perspectives", requests "independent Fable/Sol perspectives", or wants "side-by-side analysis" as read-only side-by-side Fable/Sol analysis without synthesis or winner selection.
---

# Model Opinion

Return two independent, attributed opinions. Keep the workflow comparative: do not merge the reports into a third answer.

## Input

Set `request` from the invoking prompt. For `/opinion`, use the command arguments unchanged. For natural-language activation, use the full user request unchanged. Trim `request` only to test whether it is empty or whitespace-only. Preserve the selected `request` byte-for-byte thereafter.

If the emptiness test succeeds, stop and return exactly:

`/opinion <question or task>`

Do not launch agents; stop before the `task` call.

## Read-only boundary

Perform no project mutation during this workflow. Do not invoke `write`, `edit`, or `bash`. Do not grant or request write-capable tools for either child. Use only the registered read-only `omp-fusion-architect` and `omp-fusion-builder` contracts; never ask either child to implement, patch, run a subprocess, or delegate.

## Parallel task batch

Use the selected `request` byte-for-byte without role-specific prefixes, suffixes, or edits. Build `sharedContext` once from the same working directory, repository facts, constraints, and relevant file context. Keep role-specific direction in the registered agent contracts, not in either task prompt.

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
ARCHITECT — claude-fable-5-2
BUILDER — gpt-6.1-sol
Agreement
Divergence
```

Close with `Agreement` and `Divergence` bullet lists. Derive them mechanically by exact equality, never by semantic similarity:

- Compare `recommendation` and `confidence` as atomic strings. Put equal values in `Agreement`. For unequal values, emit Architect first and then Builder using the corresponding exact bullet pair below, substituting each exact value without rewriting it:

```text
- recommendation [Architect]: <exact Architect recommendation>
- recommendation [Builder]: <exact Builder recommendation>

- confidence [Architect]: <exact Architect confidence>
- confidence [Builder]: <exact Builder confidence>
```
- Apply this rule to `reasoning`, `evidence`, and `risks` as stable multisets. Walk Architect items in source order. For each Architect item, select the first unmatched exactly-equal Builder item. If found, mark that Builder item matched and append the item once to `Agreement`. Otherwise, append the Architect item to `Divergence` with role attribution. After the Architect walk, append all remaining unmatched Builder items in Builder source order to `Divergence` with role attribution. Do not collapse, reorder, or reuse duplicate occurrences.
- For `reasoning` and `risks`, exact equality means equal strings. For `evidence`, exact equality means both values in the `(reference, finding)` pair are exactly equal.

The following duplicate example is normative:

```text
Architect reasoning: [A, A]
Builder reasoning: [A]

Agreement
- reasoning: A

Divergence
- reasoning [Architect]: A
```

This produces exactly one Agreement occurrence of `A` and one Architect-attributed Divergence occurrence of `A`: the first Architect `A` consumes the first unmatched Builder `A`, and the second Architect `A` remains unmatched.

- Process fields in this order: recommendation, reasoning, evidence, risks, confidence. If a comparison list is empty, emit `- None by exact comparison.`

Do not synthesize a combined answer or final recommendation. Do not choose a winner. Do not add an unrequested verdict, tie-break, priority, or host-authored interpretation after `Divergence`.
