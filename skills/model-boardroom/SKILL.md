---
name: model-boardroom
description: Use when the user invokes "/boardroom", asks to convene a decision board, requests a persistent multi-model debate, or needs a bounded chair-led boardroom with explicit consensus and preserved dissent.
---

# Model Boardroom

Convene one read-only, chair-led room through native declarative orchestration only. The registered chair and members deliberate over OMP's native `task`, `hub`, and `history` primitives; the active host validates, launches, binds identities, supervises protocol, and renders settled evidence without joining the debate.

## Input

Support `/boardroom <topic>`. Support `/boardroom --personas <project-relative-path> <topic>`.

For slash-command activation, take the command argument bytes as the invocation input. Recognize `--personas` only when it is the leading argument token, followed immediately by one path value. Remove only the recognized `--personas` option and its path value; the syntactic argument separators are not part of `topic`. Every byte after the path value is `topic`; later occurrences of the literal token `--personas` are topic bytes, not options. Without a leading `--personas`, all argument bytes are `topic`. Preserve every remaining `topic` byte in its original order; do not normalize whitespace, quoting, punctuation, or encoding. For natural-language activation, use the full user request unchanged as `topic` and do not scan it for command options.

Trim `topic` only to test whether it is empty or whitespace-only. If it is, return exactly:

`/boardroom [--personas <path>] <topic>`

Then stop before the `task` call. A leading `--personas` without one path value or any other malformed slash invocation is an invalid invocation: return a concrete validation error and stop before the `task` call.

## Read-only boundary

The entire room is read-only. The host, chair, and members must not mutate the repository, implement the decision, execute commands, or delegate implementation. Do not invoke or authorize `write`, `edit`, or `bash`. No participant may spawn descendants or use another coordination system. Use native declarative orchestration only. No executable parser, custom runtime, subprocess orchestration, or second message bus. Never relay, summarize, rewrite, or answer substantive peer dialogue on a participant's behalf.

## Persona selection and validation

Choose exactly one source in this precedence order:

1. Explicit `--personas <project-relative-path>`
2. `.omp/omp-fusion-personas.yml` when it exists
3. Built-in roster only

An explicit path never falls back after an error. A missing conventional file selects built-ins only; an existing invalid conventional file is an error, not a fallback.

The active host performs these checks in order before spawning any agent:

1. Resolve persona paths from the project root. Reject absolute paths. Reject any path containing a `..` traversal segment. Resolve symlinks and require the final file to remain within the project root. Reject a missing, non-regular, or unreadable file before reading it.
2. Read no more than 64 KiB. Reject files larger than 64 KiB before parsing.
3. Parse the entire file as one YAML document containing configuration data only. Reject aliases, custom tags, duplicate mapping keys, trailing documents, and non-data constructs.
4. Require one top-level mapping with exactly the `personas` key. Require `personas` to contain one or two entries. Reject unknown top-level and persona keys. Each persona has exactly `id`, `name`, `model_role`, `mandate`, and `lenses`.
5. Validate each entry: `id` matches `^[a-z][a-z0-9-]{0,31}$`; `name` is 1–80 characters; `model_role` is exactly `fable`, `sol`, or `opus`; `mandate` is 1–800 characters; and `lenses` contains zero to eight unique strings of 1–80 characters. Reject blank strings after the validation-only trim.
6. Compute case-normalized `id` and `name` for collision checks without changing stored values. Require all configured IDs and names to be mutually unique. Reserve the chair identity (`chair`, `Board Chair`) and every built-in logical task-item name (`BoardChair`, `BoardStrategist`, `BoardOperator`, `BoardSkeptic`, `BoardCustomerAdvocate`, and `BoardRiskOfficer`): no configured ID or name may case-normalize to a reserved chair or built-in seat ID, name, or task-item name. Name validated additive persona task items `BoardPersona1` and `BoardPersona2` in YAML source order. At most two validated source entries plus the existing ID and name collision checks make these task-item names unique. No hash, executable helper, network service, or external computation is required.
   Configured values do not collide with any built-in seat, the reserved chair identity, or a reserved logical task-item name.
7. Map each configured role to one registered generic member: `fable` maps to `omp-fusion-board-member-fable`, `sol` maps to `omp-fusion-board-member-sol`, and `opus` maps to `omp-fusion-board-member-opus`.
8. On any failure, stop before spawning any agent and return the concrete validation error with the failing field or path.

These instructions do not claim executable-parser guarantees. The active host performs the validation, and a live malformed-config smoke is required before release.

## Immutable room context

Create a collision-resistant `invocation-id` for this invocation and use it unchanged as `room_id`. Define `roomTask` as the selected `topic` byte-for-byte. Build `sharedContext` once with:

- `topic`: the exact selected topic;
- `room_id`: the invocation ID;
- the expected logical roster and logical task-item names;
- the chair/member protocol, six round definitions, deadlines, and strict output contracts; and
- immutable persona envelopes.

Define each built-in immutable persona envelope exactly once in `sharedContext`. Do not duplicate persona envelopes in member system prompts or task instructions. The five built-in member envelopes are:

- `strategist`: name `Strategist`, model role `fable`, mandate to evaluate architecture, strategy, and long-horizon coherence;
- `operator`: name `Operator`, model role `sol`, mandate to evaluate execution paths, dependencies, and delivery risk;
- `skeptic`: name `Skeptic`, model role `fable`, mandate to challenge assumptions, evidence, and hidden tradeoffs;
- `customer-advocate`: name `Customer Advocate`, model role `sol`, mandate to evaluate user value, adoption, and operational reality;
- `risk-officer`: name `Risk Officer`, model role `opus`, mandate to evaluate downside, reversibility, governance, and ambiguity.

Include every validated additive persona envelope exactly once in the same context and keep it unchanged for the life of the room. The chair is a protocol role, not an additive persona. `sharedContext` contains the expected logical roster initially; exact live runtime IDs are delivered only after identity binding.

## Room batch

```yaml
context: sharedContext
tasks:
  - name: BoardChair
    agent: omp-fusion-board-chair
    task: roomTask
    schemaMode: "strict"
  - name: BoardStrategist
    agent: omp-fusion-board-member-fable
    task: roomTask
    schemaMode: "strict"
  - name: BoardOperator
    agent: omp-fusion-board-member-sol
    task: roomTask
    schemaMode: "strict"
  - name: BoardSkeptic
    agent: omp-fusion-board-member-fable
    task: roomTask
    schemaMode: "strict"
  - name: BoardCustomerAdvocate
    agent: omp-fusion-board-member-sol
    task: roomTask
    schemaMode: "strict"
  - name: BoardRiskOfficer
    agent: omp-fusion-board-member-opus
    task: roomTask
    schemaMode: "strict"
```

Make exactly one native OMP `task` call with this complete batch. Append zero to two validated additive persona items to this same batch, in YAML source order, naming them `BoardPersona1` and `BoardPersona2` in that source order and using the registered agent selected by `model_role`. Every additive item also uses `schemaMode: "strict"`, `task: roomTask`, and no per-item schema. Never make a separate task call for additive personas.

Capture every task item identity and job ID before messaging. An inline settled success or failure is a result. A spawn acknowledgement is not a settled result. Retain the job-ID-to-task-item mapping and consume native `async-result` delivery while the room is live. Never issue a second `task` call to poll, retry, replace, or check settlement; after chair settlement or a terminal failure, follow the outstanding-participant disposition below instead of waiting indefinitely.

## Runtime identity binding

Before Round 1, complete identity binding. Use `hub list` to verify the exact complete roster. Reconcile task item identities, job IDs, registered agent types, and collision-resistant live peer IDs. Bind every invocation-scoped runtime agent ID to exactly one persona ID, and bind each persona ID to only one runtime agent ID. Reject missing, duplicate, ambiguous, unexpected, descendant, or cross-room peers. Capture the chair binding separately. Using the administrative `ROUND 0` convention below, deliver the complete immutable roster binding directly to each bound runtime ID before readiness begins.

Address `hub send` only to the bound exact runtime agent ID. Never broadcast. No self-directed, unsolicited, delegated, or descendant messages. A participant may send only the message authorized for its current round and recipient. Use `hub wait`, inbound native messages, and `history://<exact-runtime-agent-id>` only to observe the already spawned room, settle expected replies, and preserve exact evidence; never use history as a second message channel.

A roster failure before readiness is a spawn failure. Terminate all room participants and do not start a partial room.

## Message protocol

Every substantive or protocol message body uses exactly this envelope:

```text
ROOM <invocation-id>
ROUND <number>
TYPE <message-type>
THREAD <stable-thread-id>
MSG <logical-message-id>
IN_REPLY_TO <logical-message-id-or-none>
TO <exact-agent-id>
<payload>
```

`ROUND 0` is reserved for pre-round administration. Its only authorized message is the active host's direct `TYPE ROSTER_BINDING` to each bound chair or member runtime ID; Round 0 has no reminder and no participant response. Rounds 1–6 use their numeric round. The complete message-type vocabulary is:

- Round 0: `ROSTER_BINDING`.
- Round 1: `READY_REQUEST`, `READY`, `REMINDER`, and `VIOLATION_REPORT`.
- Round 2: `OPENING_REQUEST`, `OPENING`, `REMINDER`, and `VIOLATION_REPORT`.
- Round 3: `CHALLENGE_ASSIGNMENT`, `CHALLENGE`, `CHALLENGE_SENT`, `REMINDER`, and `VIOLATION_REPORT`.
- Round 4: `ANSWER_REQUEST`, `ANSWER`, `ANSWER_SENT`, `REMINDER`, and `VIOLATION_REPORT`.
- Round 5: `REVISION_REQUEST`, `REVISION`, `REMINDER`, and `VIOLATION_REPORT`.
- Round 6: `MINUTES_REMINDER`.

`VIOLATION_REPORT` is a member's direct metadata-only notice to the chair about an observed invalid message. `VIOLATION_REPORT` envelope `MSG` is the report's own unique deterministic logical ID, distinct from payload `OFFENDING_MSG <logical-message-id-or-none>`. The payload uses `OFFENDING_MSG none` when the offending message is absent, its envelope is malformed, or it has no valid logical `MSG`. It also identifies claimed envelope fields and the violation category without relaying or rewriting substantive content. `CHALLENGE_SENT` and `ANSWER_SENT` are metadata-only notices containing `SENT_MSG` for the sent logical message and its stable thread. These auxiliary types are protocol messages and use the same envelope. No other `TYPE` is valid.

The native message sender identity supplies `FROM`; do not trust a body-authored sender. Every sender creates each logical `MSG` deterministically as `<room-id>::<sender-runtime-agent-id>::r<round>::<message-type>::s<sender-local-sequence>`, where the final component is that sender's monotonic sequence for the room, round, and type. Every sender-authored logical `MSG` is unique within the room. Reject a duplicate or an ID whose room, sender, round, type, or sequence scope disagrees with its envelope.

A request has `IN_REPLY_TO none`; its response echoes the request's exact logical `MSG` in `IN_REPLY_TO`. Messages that are neither requests nor responses also use `IN_REPLY_TO none`. Logical `MSG` and `IN_REPLY_TO` are the correlation authority; matching `THREAD` alone is insufficient. Native `replyTo` is supplemental only when the tool result actually exposes the exact native message ID. Never invent a native message ID, require one to be available, or treat native `replyTo` as correlation authority.

Maintain a chair-owned response ledger keyed by room, round, expected sender, exact recipient, message type, thread, logical `MSG`, and required logical `IN_REPLY_TO`. Record each expected request's logical `MSG` before sending it, and record each expectation as pending, valid response, protocol violation, timed out, failed, or cancelled. A delivery receipt proves delivery only, never a substantive response. Never treat a delivery receipt as barrier completion.

Validate every inbound message against the settled roster, authorization table for the active round, exact envelope, expected recipient, logical-ID uniqueness, and logical correlation. Wrong room, round, sender, recipient, type, thread, logical message ID, or logical correlation is a protocol violation. Preserve the violating message and do not count it toward any barrier. A malformed envelope, unauthorized peer contact, duplicate substantive response, premature future-round message, stale-round message, or response with missing/wrong `IN_REPLY_TO` is also a protocol violation. A member that observes an invalid message sends the exact chair one authorized `VIOLATION_REPORT`; do not relay its substance to another member. The active host records violations it observes directly and does not invent a participant-authored report.

Only the chair may advance a round. The active host enforces the barriers and timing but never authors an advancement, challenge, response, recommendation, or minutes. Do not exceed these six rounds.

## Deadline rule

Each round has a 120-second response deadline. For Rounds 1–5, measure it from the chair's direct round-opening request to the expected seat. After 120 seconds, send each missing seat exactly one direct reminder: the chair sends `TYPE REMINDER` on the same stable thread with a new deterministic `MSG` and `IN_REPLY_TO none`. Allow exactly 30 additional seconds of grace. Do not send a second reminder and do not reset either timer because of delivery receipts, invalid messages, or unrelated traffic. After grace, record an attributed non-response and continue only when the round barrier is settled. A late response is preserved in the protocol record but does not replace the settled non-response.

## Round 1 — Readiness

After identity binding, the chair directly sends every member one Round 1 `TYPE READY_REQUEST` message with a unique logical `MSG` and `IN_REPLY_TO none`. Each seat sends the chair exactly one `TYPE READY` response with a new deterministic logical `MSG` and `IN_REPLY_TO` equal to the exact `READY_REQUEST` logical `MSG`, confirming its exact room, persona ID, persona envelope, chair ID, and complete roster binding. Only chair-to-member `READY_REQUEST` and `REMINDER`, member-to-chair `READY`, and member-to-chair `VIOLATION_REPORT` messages are authorized in Round 1.

Readiness is strict: every expected seat must return one valid readiness response before grace expires. A missing, failed, schema-invalid, mismatched, or protocol-invalid readiness terminates the entire room. Do not open Round 2 until every seat is ready or readiness has terminated the room.
A seat is active after valid readiness unless it subsequently fails or is cancelled. An attributed timeout or non-response alone does not deactivate it.

## Round 2 — Opening

The chair directly sends each ready member one Round 2 `TYPE OPENING_REQUEST` with a unique logical `MSG` and `IN_REPLY_TO none`. Each active seat sends exactly one `TYPE OPENING` to the chair with a new deterministic logical `MSG` and `IN_REPLY_TO` equal to the request's exact logical `MSG`, with its position, supporting evidence, assumptions, main risk, and initial recommendation. Only chair-to-member `OPENING_REQUEST` and `REMINDER`, member-to-chair `OPENING`, and member-to-chair `VIOLATION_REPORT` messages are authorized in Round 2. Do not open Round 3 until every active seat has one opening or an attributed timeout.

## Round 3 — Challenge

If fewer than two seats are active after the opening barrier, the chair records the exact failed or cancelled identities that caused the transition, records Rounds 3 and 4 as skipped because targeted peer exchange is impossible, and proceeds directly to Round 5; no Round 3 or Round 4 participant message is sent.

Assign exactly one targeted peer challenge per seat when at least two seats are active. Using the settled active roster in persona order, the chair assigns every active seat exactly one challenger and one target. The chair directly tells each challenger its single target in one Round 3 `TYPE CHALLENGE_ASSIGNMENT` request with a unique logical `MSG` and `IN_REPLY_TO none`. Each seat sends exactly one challenge to its assigned peer as `TYPE CHALLENGE` on the stable thread named in the assignment and makes no other peer contact. The `CHALLENGE` is a new request with its own unique logical `MSG` and `IN_REPLY_TO none`, because its recipient differs from the chair assignment. `CHALLENGE_SENT` uses `IN_REPLY_TO` equal to the exact CHALLENGE_ASSIGNMENT request `MSG` and payload `SENT_MSG <challenge-logical-message-id>`. The notice also names the stable thread without rewriting the challenge and has its own new unique logical `MSG`.

Only chair-to-member `CHALLENGE_ASSIGNMENT` and `REMINDER`, assigned challenger-to-target `CHALLENGE`, member-to-chair `CHALLENGE_SENT`, and member-to-chair `VIOLATION_REPORT` messages are authorized in Round 3. Do not open Round 4 until every active seat has sent its one challenge or has an attributed timeout.

## Round 4 — Response

The chair directly opens Round 4 for every valid challenge with a `TYPE ANSWER_REQUEST` to the challenged seat, using a unique logical `MSG`, `IN_REPLY_TO none`, and a body naming the challenge's exact logical `MSG` and stable thread. Each challenged seat sends exactly one logically correlated answer as `TYPE ANSWER` to the exact challenger, using a new deterministic logical `MSG` and `IN_REPLY_TO` equal to the received challenge's exact logical `MSG`. `ANSWER_SENT` uses `IN_REPLY_TO` equal to the exact ANSWER_REQUEST `MSG` and payload `SENT_MSG <answer-logical-message-id>`. The notice also names the stable thread without rewriting the answer and has its own new unique logical `MSG`. A seat with no valid received challenge sends no invented answer; the originating challenge timeout remains attributed.

Only chair-to-challenged-seat `ANSWER_REQUEST` and `REMINDER`, challenged-seat-to-challenger `ANSWER`, challenged-seat-to-chair `ANSWER_SENT`, and member-to-chair `VIOLATION_REPORT` messages are authorized in Round 4. Do not open Round 5 until every challenge has one correlated answer or an attributed timeout.

## Round 5 — Revision

The chair directly sends each active seat one Round 5 `TYPE REVISION_REQUEST` after the response barrier, with a unique logical `MSG` and `IN_REPLY_TO none`. Each seat sends exactly one final recommendation with changed views, a concession or explicit `none`, unresolved objections, confidence, and decision sensitivity. Send it to the chair as `TYPE REVISION` with a new deterministic logical `MSG` and `IN_REPLY_TO` equal to the request's exact logical `MSG`. Include evidence and state explicit support or non-support for candidate claims; silence is not support. Only chair-to-member `REVISION_REQUEST` and `REMINDER`, member-to-chair `REVISION`, and member-to-chair `VIOLATION_REPORT` messages are authorized in Round 5. Do not open Round 6 until every active seat has one revision or an attributed timeout.

## Round 6 — Minutes

After the revision barrier, the chair alone derives one strict `DecisionRecord` from the exact settled ledger, valid member messages, complete settled member reports, protocol violations, and non-responses. The host does not synthesize or repair it. Consensus requires explicit support from at least two seats and no unresolved contradiction from those supporters. Never erase or relabel dissent as consensus. Preserve minority recommendations, concessions, uncertainty, evidence provenance, failures, protocol violations, and non-responses.

The chair returns exactly one schema-valid settled record. No participant messages are authorized in Round 6. For Round 6, start the 120-second deadline when the revision barrier settles and the chair's minutes obligation is recorded. If the chair is missing after 120 seconds, the active host sends the chair exactly one direct Round 6 `TYPE MINUTES_REMINDER`, then allows exactly 30 seconds of grace; this host-to-chair reminder is the only authorized Round 6 protocol message, does not advance the round, and does not author minutes. A chair timeout, failure, schema-invalid result, or invalid record terminates without a recommendation; preserve all complete settled member evidence.

## Outstanding-participant disposition

As soon as the chair's record settles, or any terminal failure path fires, the active host stops or cancels every still-running room participant before final rendering. Preserve all results that had already settled, capture the native stop/cancellation evidence for each outstanding participant, and do not replace an earlier failure or non-response attribution with the cleanup cancellation.

## Final rendering

On success, validate the chair's settled strict record and render it without changing substance. Render these headings in exactly this order:

### Decision

Render `recommendation` and identify the exact `topic` and `room_id`.

### Options

Render every `options[]` item with its supporters, objections, and evidence.

### Consensus

Render every `consensus[]` item with supporters and confidence.

### Dissent

Render every `dissent[]` item with participant, claim, reason, and evidence.

### Concessions

Render every `concessions[]` item with participant, concession, and effect.

### Assumptions

Render every `assumptions[]` item.

### Risks

Render every `risks[]` item with owner, mitigation, and reversibility.

### Unresolved questions

Render every `unresolved_questions[]` item.

### Next actions

Render every `next_actions[]` item with owner and dependency.

### Protocol record

Render `participants[]`, then every `protocol_violations[]`, then every `non_responses[]`. Preserve their source order and exact attribution. Do not omit empty sections; render `None recorded.` for an empty array without inventing content.

## Failure rendering

Use these terminal paths deterministically:

- Invalid invocation or persona YAML: stop before spawn with the concrete validation error.
- Spawn failure before readiness: terminate the room, identify the failed participant, and never start a partial boardroom.
- Readiness failure: terminate the room, identify every failed or non-responsive seat, and preserve received readiness and protocol records.
- Non-chair member timeout after readiness: preserve the attributed non-response and continue when the applicable barrier is settled.
- Non-chair member failure after readiness: preserve the exact failure and every complete settled report; continue only if the current barrier can settle under its timeout rule.
- Chair failure: terminate the room and render every complete settled member report plus the exact chair failure. No substitute chair.
- Schema-invalid result: identify the participant and schema failure while preserving all complete settled reports.
- Wrong-room or malformed message: preserve it as a protocol violation and never count it toward a barrier.
- User cancellation: stop outstanding agents and render cancellation without a recommendation.

A member that fails immediately after valid readiness returns its exact nonempty `failure`, empty `opening`, empty recommendation strings, and empty `challenges`, `answers`, `concessions`, `unresolved_objections`, and `evidence`, because no corresponding merits evidence has settled. This immediate-failure example is not a global emptiness rule. For every `failed` or `timed_out` member report, require a nonempty `failure` and preserve exactly the already-settled opening, challenges, answers, recommendation, concessions, unresolved objections, and evidence; each field is empty only when no corresponding evidence settled before the failure. A valid opening remains nonempty after any later challenge, answer, revision, timeout, or failure, and later settled fields remain intact as well. Accept a `completed` member report only when `failure` is empty and every success field remains fully populated: nonempty opening and recommendation strings, nonempty concessions and evidence, and all applicable settled challenges, answers, and objections. Never invent or discard a claim, evidence item, objection, concession, challenge, answer, opening, or recommendation to satisfy a failure schema.

For every failure after spawn, render the room ID, exact participant attribution, failure category, response ledger, protocol violations, non-responses, and every complete settled chair or member report intact. Distinguish spawn, chair, member, schema, timeout, protocol, and cancellation failures. Do not rewrite partial data as a complete report, and do not synthesize a missing report. Never author replacement minutes or synthetic consensus.
