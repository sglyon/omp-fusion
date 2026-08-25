# OMP Fusion

Native multi-model deliberation for [Oh My Pi](https://github.com/oh-my-pi) (`omp`): independent opinions, attributed fusion, a chair-led boardroom, adversarial debate, gate-first validated builds, and live streaming subagent panels.

Everything runs on OMP's native `task`, `hub`, and `history` primitives — no custom runtime, no subprocess orchestration. All deliberation agents are read-only; the only writer in any workflow is the active host during `/auto-validate`.

## Installation

From this repository:

```
omp plugin link .
```

Or install from a marketplace/npm source once published (`omp install <spec>`). Verify with:

```
omp plugin doctor
```

## Usage

### Commands

1. `/opinion <question or task>` — two independent, attributed perspectives (Fable architect, Sol builder) rendered side by side. No synthesis, no winner.
2. `/fusion <question or task>` — the same two independent reports, then a fresh synthesizer produces one attributed decision with exact `Decision / Consensus / Architect-only / Builder-only / Rejected / Next actions` sections. Dissent and rejected claims are preserved, never merged away.
3. `/boardroom [--personas <path>] <topic>` — a bounded, chair-led room of five built-in seats (Strategist, Operator, Skeptic, Customer Advocate, Risk Officer) plus up to two configured personas, deliberating over native IRC rounds. Produces minutes with explicit consensus and preserved dissent.
4. `/debate [--rigorous] <motion>` — a moderator frames judging criteria, crossed advocates argue assigned sides through a fixed cross-examination protocol, and an independent judge scores the record. `--rigorous` runs two crossed debates before judgment.
5. `/auto-validate <implementation request>` — a gate designer predeclares observable acceptance criteria, the host implements against the immutable gate, and a fresh independent verifier issues a strict pass/fail verdict. Bounded to three correction attempts.

Each command also has a natural-language trigger via its skill (`model-opinion`, `model-fusion`, `model-boardroom`, `model-debate`, `gate-build-verify`).

### Boardroom personas

`/boardroom` reads optional personas from `--personas <project-relative-path>` or, by convention, `.omp/omp-fusion-personas.yml`:

```yaml
personas:
  - id: cfo
    name: CFO
    model_role: sol        # fable | sol | opus
    mandate: Evaluate cost, margin, and capital efficiency.
    lenses:
      - unit economics
      - cash runway
```

One or two entries; IDs and names must not collide with built-in seats. Invalid files are hard errors, not fallbacks (except a missing conventional file, which selects built-ins only).

### Live panels

The `fusion-panels` extension renders responsive side-by-side terminal panels for concurrent `omp-fusion-*` subagents — streaming output, progress, and lifecycle status for up to five agents per invocation, grouped by invocation so concurrent workflows never mix. Columns stack vertically when narrower than 34 characters. Loaded automatically from the plugin manifest.

### Guarantees

- Read-only deliberation: no agent may `write`, `edit`, `bash`, or delegate.
- Strict schemas: every agent settles against its declared output schema (`schemaMode: strict`); schema-invalid results render as attributed failures.
- No reconstruction: a failed or missing report is rendered as its exact tool-reported failure. The host never authors substitute reports, synthetic consensus, or replacement verdicts.
- Byte preservation: command arguments, topics, and motions pass through unchanged.

## Development

### Layout

```
package.json               plugin manifest (omp.commands, omp.extensions)
commands/                  thin slash-command adapters -> skills
skills/<name>/SKILL.md     workflow protocols (host-executed, declarative)
agents/omp-fusion-*.md     registered read-only agent contracts + output schemas
extensions/fusion-panels.ts  live subagent panel extension
tests/                     bun contract tests
```

Design rule: commands stay thin, skills own the protocol, agents own role direction and schemas. Role-specific instructions never leak into task prompts; skills reference each registered agent's declared schema as the single schema source.

### Testing

```
bun test
```

Three suites:

1. `tests/package-contract.test.ts` — manifest, command, agent, and skill invariants.
2. `tests/workflow-contract.test.ts` — protocol contracts: exact task batches, barriers, byte preservation, read-only boundaries, failure rendering.
3. `tests/fusion-panels.test.ts` — extension rendering and lifecycle.

Tests are the release gate; every skill or agent change must keep the contract suites green. Live smoke (one real `/opinion` or `/fusion` invocation with the panels extension loaded) is required before release, since the skills' validation claims are host-executed, not parser-enforced.

### Making changes

1. New agent: add `agents/omp-fusion-<role>.md` with frontmatter (description, read-only tool grant, output schema); reference it from a skill's task batch by exact name.
2. New workflow: add `skills/<name>/SKILL.md`, a thin `commands/<name>.md` adapter, and register the command in `package.json#omp.commands`; add contract tests for its batch shape and failure paths.
3. Extension changes: `extensions/fusion-panels.ts` listens on `task:subagent:event`, `task:subagent:progress`, and `task:subagent:lifecycle`, filters by the `omp-fusion-` agent prefix, and scopes state per invocation. Keep teardown idempotent.
4. Bump both version fields in `package.json` (`version` and `omp.version`) together.
