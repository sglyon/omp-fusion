# Boardroom and Debate Design

Date: 2026-07-22
Status: Approved

## Goal

Add two bounded, read-only collaboration workflows to `@sglyon/omp-fusion`:

- `/boardroom [--personas <path>] <topic>` — a persistent multi-persona decision room.
- `/debate [--rigorous] <motion>` — an adversarial debate with direct cross-examination and independent judgment.

Both workflows use native Oh My Pi primitives only: registered agents, `task`, `hub`, structured outputs, and native agent history. No custom TypeScript runtime, subprocess orchestration, second message bus, or concurrent writers.

## Product decisions

### Orchestration

Use a chair-led persistent IRC room.

- Spawn every participant once with a stable invocation-scoped name.
- Use direct `hub send` to exact participant IDs; never broadcast with `to: "all"`.
- Use native `replyTo` to correlate questions and answers.
- The chair or moderator owns the round ledger and is the only participant permitted to advance rounds.
- A delivery receipt proves delivery only. Completion requires a substantive correlated response or an attributed timeout.

### Boardroom roster

The six built-in seats are always present:

| Seat | Model role | Mandate |
|---|---|---|
| Chair | Opus | Frame the question, enforce the protocol, and produce attributed minutes. |
| Strategist | Fable | Evaluate positioning, option value, second-order effects, and long-term direction. |
| Operator | Sol | Test sequencing, dependencies, execution burden, and operational failure modes. |
| Skeptic | Fable | Identify assumptions, demand evidence, and articulate the strongest countercase. |
| Customer advocate | Sol | Represent user value, adoption friction, incentives, and trust. |
| Risk officer | Opus | Evaluate downside, irreversibility, compliance, exposure, and controls. |

A boardroom may include at most two additive local personas. Additive personas cannot replace, rename, disable, or alter built-in seats.

### Persona configuration

Configuration precedence:

1. `--personas <path>` for one invocation.
2. `.omp/omp-fusion-personas.yml` in the current project when present.
3. Built-in roster only.

The explicit path is resolved from the project root and must remain within the project. Absolute paths and `..` traversal are rejected. The file is limited to 64 KiB.

Schema:

```yaml
personas:
  - id: legal
    name: Legal Counsel
    model_role: opus
    mandate: Assess legal exposure and contractual constraints.
    lenses:
      - enforceability
      - regulatory risk
      - remedies
```

Validation:

- `personas` is a list with one or two entries.
- `id` matches `^[a-z][a-z0-9-]{0,31}$`.
- `id` and `name` are unique after case normalization and do not collide with built-ins.
- `model_role` is exactly `fable`, `sol`, or `opus`.
- `name` is 1–80 characters.
- `mandate` is 1–800 characters.
- `lenses` contains zero to eight unique strings of 1–80 characters.
- Unknown keys are rejected.
- Persona data changes perspective text only. It cannot select raw provider/model IDs, tools, schemas, message limits, or room policy.

Malformed or unsafe configuration stops before any agents are spawned. The workflow never silently drops invalid seats.

### Debate rigor

Quick mode is the default:

- Fable argues affirmative.
- Sol argues negative.
- Opus judges the completed debate.

`--rigorous` runs two complete debates:

- Debate A: Fable affirmative; Sol negative.
- Debate B: Sol affirmative; Fable negative.
- The same neutral Opus judge evaluates both records and distinguishes argument strength from model-position effects.

## Message protocol

Every peer message begins with this envelope:

```text
ROOM <invocation-id>
ROUND <number>
TYPE <message-type>
THREAD <stable-thread-id>
TO <exact-agent-id>

<body>
```

For correlated responses, native `replyTo` is authoritative. A rendered `REPLY_TO` line may be included in transcripts for readability but does not replace native correlation.

Allowed message types:

- Shared: `control`, `ready`, `opening`, `question`, `answer`, `challenge`, `rebuttal`, `concession`, `closing`, `final`.
- Boardroom-only: `recommendation`, `minutes`.
- Debate-only: `motion`, `verdict`.

Messages with the wrong room, round, sender, recipient, type, or thread are recorded as protocol violations and do not satisfy the response ledger.

## Boardroom state machine

1. **Readiness**
   - Host spawns the complete roster in one batch.
   - Chair verifies the exact roster through `hub list`.
   - Every seat acknowledges room ID, persona, roster, and rules.
2. **Opening**
   - Every seat sends one independent position to the chair.
3. **Challenge**
   - Chair assigns one targeted peer challenge per seat.
   - Each seat sends exactly one challenge to its assigned peer.
4. **Response**
   - Each challenged seat sends exactly one answer using native `replyTo`.
5. **Revision**
   - Every seat sends one final recommendation containing changed views, at least one concession or an explicit `none`, unresolved objections, confidence, and decision sensitivity.
6. **Minutes**
   - Chair returns the final schema-valid decision record.

Limits:

- One opening, one challenge, one challenge answer, and one revision per seat.
- No unsolicited peer messages.
- No participant broadcast.
- No self-directed message.
- No delegation or descendant agents.
- Each round has a 120-second response deadline.
- A timed-out seat receives one direct reminder and 30 seconds of grace. After grace, the chair records an attributed non-response and continues.
- The room cannot exceed the defined six rounds.

Boardroom final output:

```text
DecisionRecord
- topic
- room_id
- participants[]: id, persona, model_role, status
- options[]: option, supporters[], objections[], evidence[]
- consensus[]: claim, supporters[], confidence
- dissent[]: participant, claim, reason, evidence[]
- concessions[]: participant, concession, effect
- assumptions[]
- risks[]: risk, owner, mitigation, reversibility
- unresolved_questions[]
- recommendation: decision, rationale, confidence, sensitivity
- next_actions[]: action, owner, dependency
- protocol_violations[]
- non_responses[]
```

Consensus requires explicit support from at least two seats and no unresolved contradiction from those named supporters. The chair may recommend despite dissent but may not erase or relabel dissent as consensus.

## Debate state machine

1. **Motion framing**
   - Moderator preserves the user's motion and produces explicit judging criteria without adding unrelated scope.
2. **Parallel openings**
   - Affirmative and negative each submit one opening.
3. **Direct cross-examination**
   - Each side sends exactly two questions to the opponent.
4. **Mandatory answers**
   - Each side answers every question using native `replyTo`.
5. **Parallel rebuttals**
   - Each side rebuts the opponent and states at least one substantive concession.
6. **Closing arguments**
   - Each side submits one closing argument tied to the judging criteria.
7. **Independent judgment**
   - Judge receives the complete ordered record, validates protocol completeness, and returns a schema-valid verdict.

A missing cross-examination answer or concession is a visible protocol failure. The judge may still produce a verdict when one side times out, but must reduce confidence and identify the default. The judge never invents missing arguments.

Debate final output:

```text
DebateVerdict
- motion
- mode: quick | rigorous
- criteria[]
- assignments[]: debate_id, affirmative_model, negative_model
- strongest_affirmative[]
- strongest_negative[]
- concessions[]: side, claim, effect
- evidence_conflicts[]
- unresolved_disputes[]
- protocol_failures[]
- verdict: decision, rationale, confidence, sensitivity
- model_position_effects[]  # required in rigorous mode, empty in quick mode
```

## Agent and capability design

Add registered role agents for:

- Boardroom chair
- Generic Fable, Sol, and Opus board members
- Debate moderator
- Debate Fable advocate
- Debate Sol advocate
- Debate judge

The boardroom skill supplies each built-in or additive persona as a validated, immutable persona envelope to the matching model-role agent. This keeps model pinning static without duplicating one agent document per seat.

Every participant is read-only. Exact operational tool allowlists are capability-level, not prose-only:

- Chair, moderator, judge, board members, and advocates declare only `read`, `grep`, and `glob`.
- OMP injects native `hub` coordination for subagents independently of their operational tool list; agent contracts may use that channel but do not declare it as an operational tool.
- No `write`, `edit`, `bash`, `eval`, `lsp`, `task`, or mutating proxy capability.
- No broadcast permission by contract; tests reject instructions or examples using `to: "all"`.
- Every agent declares a strict structured final-output schema even though intermediate IRC messages use the text envelope.

## Failure semantics

- Invalid invocation or persona YAML: stop before spawn with a concrete validation error.
- Any spawn failure before readiness: terminate the room and render the failed participant; do not start a partial boardroom or debate.
- Non-chair board member timeout after readiness: record non-response and continue.
- Chair failure: host terminates the boardroom and renders the complete settled participant reports plus the chair failure. No substitute chair.
- Debate advocate timeout: complete the record with an attributed default and allow judgment.
- Moderator failure before framing: terminate the debate.
- Judge failure or schema-invalid verdict: render the intact ordered debate record and exact judge failure. Do not synthesize a host verdict.
- Wrong-room or malformed messages: preserve as protocol violations; never count them toward barriers.
- User cancellation: stop outstanding agents and render cancellation without a recommendation or verdict.

## Transcript and persistence

Version 1 adds no custom transcript datastore or files.

- OMP native `history://<agent-id>` remains the source for full per-agent history.
- The chair/judge receives an ordered lossless transcript envelope for final output.
- The final rendered `DecisionRecord` or `DebateVerdict` includes room/debate IDs and protocol failures.
- The workflow does not write transcripts into the user's project.

This keeps the plugin declarative and avoids inventing persistence before repeated use proves it necessary.

## Verification contract

### Deterministic package tests

- Package manifest discovers both commands, both skills, and every registered agent.
- Commands remain thin and preserve request bytes after recognized flags are removed.
- Agent frontmatter pins expected model roles, thinking levels, tools, and strict output schemas.
- Capability allowlists contain no mutation, execution, delegation, or model-changing tools.
- Persona configuration validates precedence, bounds, traversal rejection, collisions, role enum, unknown keys, and file-size limit.
- Boardroom state-machine prose and schema require all six rounds, exact addressing, barriers, attribution, dissent, protocol violations, and non-responses.
- Debate state-machine prose and schema require two questions per side, native reply correlation, complete answers, concessions, and role swap in rigorous mode.
- No workflow permits broadcast or free-form unbounded discussion.
- Failure paths preserve partial evidence and never produce synthetic consensus or judgment.

### Live smoke scenarios

1. Boardroom with built-ins only completes all rounds and produces a populated decision record.
2. Boardroom with two valid additive personas includes eight stable participants and preserves both custom mandates.
3. Invalid persona YAML halts before spawning any agent.
4. Quick debate completes one assignment with complete cross-examination and judgment.
5. Rigorous debate completes both role assignments before the judge runs.
6. One advocate timeout produces an attributed default and reduced-confidence verdict.
7. Chair or judge failure renders the intact settled record and no fabricated replacement result.

## Non-goals

- Free-form or open-ended agent chat rooms.
- Custom TypeScript orchestration or TUI panels.
- Persistent role memories outside native OMP agent history.
- Custom transcript storage.
- Runtime-defined tools or raw model IDs in YAML.
- Replacing the existing Opus advisor.
- Concurrent writers, worktree integration, implementation agents, or code mutation.

## Approval decisions

The architecture, additive roster, config precedence, model-role enum, message envelope, round structure, and quick/rigorous debate modes were approved during design review.

The following conservative defaults were approved with the declarative-only design:

- 120-second round deadline plus one 30-second grace reminder.
- Project-contained persona paths only, limited to 64 KiB.
- Native OMP history plus final structured records; no custom transcript persistence.
