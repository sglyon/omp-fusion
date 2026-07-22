# Boardroom and Debate Implementation Plan

> **Execution:** Use `subagent-driven-development` in an isolated feature branch. Complete each task with a focused implementer pass, contract review, and quality review before advancing.

**Goal:** Add native, read-only `/boardroom` and `/debate` workflows to `@sglyon/omp-fusion`, with direct IRC discussion, fixed rounds, additive local personas, role-swapped rigorous debate, strict structured outputs, and visible failure handling.

**Architecture:** Keep commands thin, encode orchestration in two workflow skills, and pin model/capability/output contracts in eight registered agents. Boardroom uses one concurrent room batch containing a chair and six-to-eight members. Debate uses one moderator framing task, one or two sequential two-advocate IRC batches, then one fresh judge task. OMP-native `hub` provides messaging; it is auto-injected for subagents and is not added to operational tool allowlists.

**Stack:** OMP declarative plugin package, Markdown/YAML frontmatter, native `task` and `hub`, Bun tests.

**Requirements source:** `docs/superpowers/specs/2026-07-22-boardroom-debate-design.md`

---

## Task 1: Lock the expanded agent and package contract

**Files:**

- Modify: `tests/package-contract.test.ts`
- Modify: `package.json`

### Step 1: Extend the expected agent registry

Add these exact names to `expectedNames`:

```ts
"omp-fusion-board-chair",
"omp-fusion-board-member-fable",
"omp-fusion-board-member-sol",
"omp-fusion-board-member-opus",
"omp-fusion-debate-moderator",
"omp-fusion-debate-advocate-fable",
"omp-fusion-debate-advocate-sol",
"omp-fusion-debate-judge",
```

Keep the existing five agents unchanged.

### Step 2: Define exact model and thinking-level expectations

Pin:

| Agent | Model | Thinking |
|---|---|---|
| board-chair | `anthropic/claude-opus-4-8` | `high` |
| board-member-fable | `anthropic/claude-fable-5` | `high` |
| board-member-sol | `openai-codex/gpt-5.6-sol` | `medium` |
| board-member-opus | `anthropic/claude-opus-4-8` | `high` |
| debate-moderator | `anthropic/claude-opus-4-8` | `high` |
| debate-advocate-fable | `anthropic/claude-fable-5` | `high` |
| debate-advocate-sol | `openai-codex/gpt-5.6-sol` | `medium` |
| debate-judge | `anthropic/claude-opus-4-8` | `high` |

### Step 3: Define exact read-only tool expectations

All eight new agents declare exactly:

```ts
["read", "grep", "glob"]
```

Do not add `hub` to frontmatter. Add an explicit assertion or explanatory test name documenting that OMP injects coordination separately from operational tools.

### Step 4: Define complete output schemas in the test

Add reusable expected schema objects for:

- `BoardMemberReport`
- `DecisionRecord`
- `MotionFrame`
- `DebateAdvocateRecord`
- `DebateVerdict`

Use exact arrays, enums, required fields, `minLength`, and `minItems` where the design requires non-empty evidence. Require attribution fields rather than permitting anonymous strings.

Minimum required fields:

```text
BoardMemberReport:
  persona_id, persona_name, model_role, status, opening,
  challenges, answers, recommendation, concessions,
  unresolved_objections, evidence, confidence

DecisionRecord:
  topic, room_id, participants, options, consensus, dissent,
  concessions, assumptions, risks, unresolved_questions,
  recommendation, next_actions, protocol_violations, non_responses

MotionFrame:
  motion, criteria, scope_exclusions

DebateAdvocateRecord:
  debate_id, side, model_role, opening, questions, answers,
  rebuttal, concessions, closing, evidence, protocol_failures

DebateVerdict:
  motion, mode, criteria, assignments, strongest_affirmative,
  strongest_negative, concessions, evidence_conflicts,
  unresolved_disputes, protocol_failures, verdict,
  model_position_effects
```

### Step 5: Add command registration expectations

Extend `package.json` with:

```json
"commands/boardroom.md",
"commands/debate.md"
```

Update the package description to include boardroom and debate without changing the package name or version in this task.

Add a package-contract assertion that the manifest command list is exactly the five intended commands.

### Step 6: Run the focused red test

Run:

```bash
bun test tests/package-contract.test.ts
```

Expected: failures for the eight missing agent documents and their schemas. Manifest command assertions may already pass after the package edit; agent failures must remain red.

### Step 7: Commit the contract

```bash
git add tests/package-contract.test.ts package.json
git commit -m "test: define boardroom and debate agent contracts"
```

---

## Task 2: Create the eight registered role agents

**Files:**

- Create: `agents/omp-fusion-board-chair.md`
- Create: `agents/omp-fusion-board-member-fable.md`
- Create: `agents/omp-fusion-board-member-sol.md`
- Create: `agents/omp-fusion-board-member-opus.md`
- Create: `agents/omp-fusion-debate-moderator.md`
- Create: `agents/omp-fusion-debate-advocate-fable.md`
- Create: `agents/omp-fusion-debate-advocate-sol.md`
- Create: `agents/omp-fusion-debate-judge.md`
- Verify: `tests/package-contract.test.ts`

### Step 1: Create the chair contract

Frontmatter must match Task 1 exactly. The body must require the chair to:

- consume `topic`, `room_id`, exact settled roster mapping, and immutable persona envelopes from context;
- verify the room roster before the opening round;
- address only exact peer IDs;
- enforce readiness, opening, challenge, response, revision, and minutes barriers;
- treat delivery receipts as delivery only;
- send one reminder after 120 seconds and record non-response after 30 seconds of grace;
- preserve dissent, protocol violations, and non-responses;
- return only one strict `DecisionRecord` object.

Do not grant the chair authority to implement, write, delegate, broadcast, replace failed seats, or fabricate missing reports.

### Step 2: Create the three generic board-member contracts

The three files differ only where model-specific framing is useful; their behavioral contract stays identical.

Each member must:

- treat the supplied persona envelope as its immutable seat identity;
- acknowledge readiness to the chair;
- produce one opening;
- send only the chair-assigned challenge to the exact peer;
- answer exactly one received challenge using native `replyTo`;
- produce one revision with changed views, concession or explicit `none`, unresolved objections, evidence, recommendation, and confidence;
- ignore wrong-room or wrong-round messages except to report the violation to the chair;
- return only one strict `BoardMemberReport`.

### Step 3: Create the moderator contract

The moderator is a framing stage, not a host or judge. It must preserve the user's motion byte-for-byte in the `motion` output, derive explicit judging criteria, state scope exclusions, and return one `MotionFrame`. It does not choose a side or winner.

### Step 4: Create the two advocate contracts

Each advocate receives side assignment, debate ID, exact opponent ID, and the immutable `MotionFrame`.

Require:

- one opening;
- exactly two direct questions;
- exactly one native-`replyTo` answer per opponent question;
- one rebuttal;
- at least one substantive concession;
- one closing tied to the criteria;
- a complete `DebateAdvocateRecord` with protocol failures visible.

The Fable and Sol contracts must not hard-code affirmative or negative. Side is supplied per invocation so rigorous mode can swap roles.

### Step 5: Create the judge contract

The judge consumes the unchanged motion, immutable criteria, and one or two named debate records. Require it to:

- validate that every question has a correlated answer;
- identify missing concessions or defaults;
- preserve strongest arguments from both sides;
- reduce confidence for protocol failures;
- populate `model_position_effects` only from crossed evidence in rigorous mode;
- return only one strict `DebateVerdict`;
- never reconstruct missing arguments or substitute host judgment.

### Step 6: Run the focused green test

Run:

```bash
bun test tests/package-contract.test.ts
```

Expected: pass.

### Step 7: Commit the agent contracts

```bash
git add agents tests/package-contract.test.ts
git commit -m "feat: add boardroom and debate role agents"
```

---

## Task 3: Define the boardroom workflow contract first

**Files:**

- Modify: `tests/workflow-contract.test.ts`
- Reference: `docs/superpowers/specs/2026-07-22-boardroom-debate-design.md`

### Step 1: Add boardroom input and command assertions

Require the eventual skill to support:

- `/boardroom <topic>`;
- `/boardroom --personas <project-relative-path> <topic>`;
- conventional `.omp/omp-fusion-personas.yml` fallback;
- empty-input usage output `/boardroom [--personas <path>] <topic>`;
- byte-preserving topic handling after removing only the recognized option and its value.

Require `commands/boardroom.md` to be one exact thin adapter to `skill://model-boardroom`.

### Step 2: Add declarative persona validation assertions

The skill contract must state every approved rule exactly:

- explicit path precedence;
- project containment, no absolute paths, no `..` traversal;
- 64 KiB limit;
- one or two entries;
- ID regex and normalized collision rules;
- `fable | sol | opus` enum;
- field length and lens-count bounds;
- unknown-key rejection;
- stop-before-spawn behavior.

Assert that the skill directory contains only `SKILL.md`; no executable parser or custom orchestration is permitted.

### Step 3: Add one exact room-batch assertion

Parse the skill's primary YAML example and require one `task` batch containing:

- `BoardChair` using `omp-fusion-board-chair`;
- two Fable members for Strategist and Skeptic;
- two Sol members for Operator and Customer advocate;
- one Opus member for Risk officer;
- zero to two additional generic members selected by validated `model_role`.

Every item uses `schemaMode: "strict"`. The built-in persona envelopes must be specified once in shared context, not duplicated in agent system prompts.

### Step 4: Add IRC state-machine assertions

Require the skill to define:

- room-scoped exact agent identities;
- `hub list` roster verification;
- exact message envelope fields;
- no `to: "all"`;
- six named rounds in order;
- response ledger and native `replyTo` correlation;
- 120-second deadline and 30-second grace reminder;
- one challenge and one answer per seat;
- wrong-room/wrong-round protocol violations;
- chair-only round advancement;
- final render headings and complete failure paths.

### Step 5: Run the focused red test

Run:

```bash
bun test tests/workflow-contract.test.ts
```

Expected: boardroom tests fail because the command and skill do not exist.

### Step 6: Commit the red contract

```bash
git add tests/workflow-contract.test.ts
git commit -m "test: define boardroom workflow contract"
```

---

## Task 4: Implement the declarative boardroom workflow

**Files:**

- Create: `skills/model-boardroom/SKILL.md`
- Create: `commands/boardroom.md`
- Verify: `tests/workflow-contract.test.ts`

### Step 1: Create the thin command

Use exactly:

```md
---
description: Convene a bounded multi-model decision boardroom
---

Read and follow `skill://model-boardroom` for this request:

{{ARGUMENTS}}
```

### Step 2: Write input extraction and validation

The skill must distinguish slash-command arguments from natural-language activation, preserve the selected topic after recognized option extraction, and stop on empty input.

Describe the declarative validation procedure in deterministic order:

1. Select explicit path, conventional path, or built-ins only.
2. Reject invalid path before reading.
3. Read at most 64 KiB.
4. Parse the single YAML document as configuration data.
5. Reject unknown structure or fields.
6. Normalize IDs and names for collision checks.
7. Map each model role to one registered generic agent.
8. Stop before `task` if any check fails.

Do not claim executable-parser guarantees. State that the active host performs the validation and the live malformed-config smoke is required before release.

### Step 3: Write the room launch and identity procedure

Specify one native `task` batch for the complete roster. Capture every task item identity and job ID before messages begin. Distinguish spawn acknowledgements from settled results. Use `hub list` to resolve collision-resistant runtime IDs and bind them to persona IDs. Do not poll with another task call.

### Step 4: Write the six-round state machine

Encode the approved message envelope, round barriers, authorized sender/recipient pairs, limits, reminders, timeout handling, and chair finalization. The active host supervises without relaying substantive peer dialogue.

### Step 5: Write deterministic success and failure rendering

Successful headings:

```text
Decision
Options
Consensus
Dissent
Concessions
Assumptions
Risks
Unresolved questions
Next actions
Protocol record
```

Failure rendering must keep complete settled member reports intact and identify chair, member, schema, spawn, timeout, or protocol failure without host-authored replacement minutes.

### Step 6: Run focused tests

Run:

```bash
bun test tests/workflow-contract.test.ts
```

Expected: all existing and boardroom workflow tests pass.

### Step 7: Commit the boardroom workflow

```bash
git add commands/boardroom.md skills/model-boardroom/SKILL.md tests/workflow-contract.test.ts
git commit -m "feat: add native IRC boardroom workflow"
```

---

## Task 5: Define the debate workflow contract first

**Files:**

- Modify: `tests/workflow-contract.test.ts`
- Reference: `docs/superpowers/specs/2026-07-22-boardroom-debate-design.md`

### Step 1: Add input and command assertions

Require:

- `/debate <motion>`;
- `/debate --rigorous <motion>`;
- empty-input usage `/debate [--rigorous] <motion>`;
- byte-preserving motion handling after removing only the recognized flag;
- one exact thin adapter to `skill://model-debate`.

### Step 2: Add stage and batch assertions

Require these exact stages:

1. One strict moderator task producing `MotionFrame`.
2. Debate A: one exact two-item advocate batch.
3. Debate B: a second fresh two-item advocate batch only in rigorous mode.
4. One fresh strict judge task after all required advocate records settle.

Assert quick assignments Fable affirmative/Sol negative and rigorous crossed assignments. Require separate debate IDs and no cross-room messages.

### Step 3: Add cross-examination assertions

Require:

- two questions per side;
- four native `replyTo` answers per debate;
- one rebuttal and at least one concession per side;
- complete ordered record passed unchanged to the judge;
- no host summaries or inferred arguments;
- protocol defaults visible in judgment;
- `model_position_effects` empty in quick mode and evidence-based in rigorous mode.

### Step 4: Add failure assertions

Cover moderator failure, advocate spawn failure, advocate timeout, malformed/wrong-room messages, judge failure, schema-invalid verdict, and user cancellation. The host may never author a substitute verdict.

### Step 5: Run the focused red test

Run:

```bash
bun test tests/workflow-contract.test.ts
```

Expected: debate tests fail because the command and skill do not exist.

### Step 6: Commit the red contract

```bash
git add tests/workflow-contract.test.ts
git commit -m "test: define debate workflow contract"
```

---

## Task 6: Implement the declarative debate workflow

**Files:**

- Create: `skills/model-debate/SKILL.md`
- Create: `commands/debate.md`
- Verify: `tests/workflow-contract.test.ts`

### Step 1: Create the thin command

Use exactly:

```md
---
description: Run a bounded adversarial multi-model debate
---

Read and follow `skill://model-debate` for this request:

{{ARGUMENTS}}
```

### Step 2: Implement motion framing

Run one strict `omp-fusion-debate-moderator` task. Preserve the original motion unchanged as task input. Stop before advocate launch if framing fails or is schema-invalid.

### Step 3: Implement Debate A

Launch Fable affirmative and Sol negative in one exact batch. Capture identities and any job IDs, resolve exact peer IDs, then let advocates perform direct IRC cross-examination. Wait for both complete strict records.

### Step 4: Implement optional Debate B

Only for `--rigorous`, launch fresh Sol affirmative and Fable negative agents under a new debate ID. Do not reuse Debate A histories or allow cross-room messages. Wait for both strict records.

### Step 5: Implement independent judgment

Construct one lossless named envelope containing the immutable motion frame and exact completed advocate records. Run one fresh `omp-fusion-debate-judge` task. Do not summarize or normalize the records.

### Step 6: Implement deterministic rendering

Successful headings:

```text
Motion
Assignments
Verdict
Strongest affirmative
Strongest negative
Concessions
Evidence conflicts
Unresolved disputes
Model-position effects
Protocol record
```

Quick mode renders `Model-position effects` as `None — rigorous mode not requested`. Failure paths retain all completed advocate records and the exact failed stage.

### Step 7: Run focused tests

Run:

```bash
bun test tests/workflow-contract.test.ts
```

Expected: all existing, boardroom, and debate workflow tests pass.

### Step 8: Commit the debate workflow

```bash
git add commands/debate.md skills/model-debate/SKILL.md tests/workflow-contract.test.ts
git commit -m "feat: add native IRC debate workflow"
```

---

## Task 7: Verify discovery, safety, and package behavior

**Files:**

- Modify only if a proven defect remains: `package.json`, `tests/package-contract.test.ts`, `tests/workflow-contract.test.ts`
- Do not modify: existing opinion, fusion, validation agents or skills unless a regression proves it necessary

### Step 1: Run all deterministic package tests

```bash
bun test
```

Expected: all tests pass.

### Step 2: Run plugin diagnostics

```bash
omp plugin doctor @sglyon/omp-fusion --json
omp plugin list --json
```

Expected:

- package, manifest, plugin, and node_modules checks are healthy;
- exactly five commands are discoverable;
- both new skills and all thirteen total agents are discoverable;
- the existing user-scoped link remains enabled;
- no executable extension or hook is introduced.

Treat the known optional user plugin-directory warning as unrelated only if its text and scope remain unchanged.

### Step 3: Re-run exact safety assertions

Confirm from test output, not manual inspection alone:

- operational tools are exactly `read`, `grep`, `glob`;
- no child can mutate or delegate;
- no workflow uses `to: "all"`;
- persona YAML cannot select tools, schemas, raw model IDs, or override built-ins;
- boardroom and debate remain bounded;
- chair/judge failures cannot produce host-authored substitutes;
- existing `/opinion`, `/fusion`, and `/auto-validate` contracts are unchanged.

### Step 4: Commit only proven verification fixes

If all checks pass without edits, do not create an empty commit. If a concrete defect required a correction, commit only that correction with its regression test.

---

## Task 8: Exercise the live workflows

**Files:**

- Create temporary smoke fixtures outside the repository only
- Do not commit local persona configuration or transcripts

### Step 1: Smoke the built-in boardroom

Start a fresh OMP session and run:

```text
/boardroom Should OMP Fusion add a custom visual extension for boardroom presentation now?
```

Expected:

- six stable participants: chair plus five members;
- direct IRC challenge/answer traffic;
- all six rounds complete;
- final record includes decision, consensus, dissent, concessions, risks, and protocol record;
- no repository mutation.

### Step 2: Smoke two additive personas

Create a temporary project-contained YAML file with two valid seats using different model roles, then invoke `--personas`.

Expected:

- eight total participants: the six built-in seats plus two custom seats;
- both mandates retained exactly;
- no built-in seat changed or disappeared.

### Step 3: Smoke malformed configuration

Use one YAML file with three seats and one file with an absolute/traversal path attempt.

Expected:

- concrete validation error;
- zero participant agents spawned;
- no silent truncation to two seats.

### Step 4: Smoke quick debate

```text
/debate OMP Fusion should add a custom visual extension for boardroom presentation now.
```

Expected:

- one motion frame;
- Fable affirmative and Sol negative;
- two questions and two correlated answers per side;
- concessions from both sides;
- one fresh Opus verdict;
- no model-position claim beyond available evidence.

### Step 5: Smoke rigorous debate

Run the same motion with `--rigorous`.

Expected:

- Debate A and Debate B use opposite assignments and separate room IDs;
- Debate B starts fresh rather than resuming Debate A agents;
- judge starts only after both debate records settle;
- `model_position_effects` cites crossed evidence.

### Step 6: Smoke one controlled failure

Cause one advocate to time out or return an invalid strict result using a temporary fixture or controlled prompt path.

Expected:

- no retry or replacement advocate;
- the default is attributed;
- completed material remains intact;
- judge confidence is reduced or judge failure is rendered exactly;
- host does not invent a verdict.

### Step 7: Confirm no mutation

Verify the repository remains unchanged after every read-only smoke. The existing Opus advisor must remain active and unchanged throughout.

### Step 8: Record evidence in the implementation report

Capture:

- deterministic test counts;
- plugin doctor/discovery output;
- participant counts and model assignments;
- IRC correlation evidence;
- success and failure render headings;
- confirmation that no project mutation occurred;
- any limitations of declarative YAML validation observed during smoke testing.

Do not commit raw transcripts or local persona files.

---

## Final stop condition

The implementation is complete only when:

1. `bun test` passes.
2. Plugin diagnostics discover five commands, five skills, and thirteen agents.
3. Both boardroom smokes and both debate smokes satisfy the approved protocol.
4. Malformed persona configuration stops before spawn.
5. At least one controlled failure preserves evidence without host substitution.
6. Existing opinion, fusion, auto-validation, plugin linking, and advisor behavior remain unchanged.
7. The repository remains mutation-free during every collaboration workflow.
