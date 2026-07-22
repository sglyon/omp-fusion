---
name: model-debate
description: Use when the user invokes "/debate", asks for a bounded adversarial debate, requests rigorous crossed model-position analysis, or needs affirmative and negative cases judged against fixed criteria.
---

# Model Debate

Run a read-only, bounded, adversarial debate through native declarative orchestration only. The active host frames the motion, launches fresh registered advocates, binds their live identities, supervises native IRC barriers, launches one independent judge, and renders the strict verdict without joining the argument.

## Input

Support `/debate <motion>`. Support `/debate --rigorous <motion>`.

For slash-command activation, take the command argument bytes as the invocation input. Recognize `--rigorous` only when it is the leading argument token. Remove only the recognized `--rigorous` flag; its syntactic argument separator is not part of `motion`. Every byte after that separator is `motion`. A later occurrence of the literal token `--rigorous` is motion content, not an option. Without a leading recognized flag, all argument bytes are `motion`. Preserve every remaining `motion` byte in its original order; do not normalize whitespace, quoting, punctuation, capitalization, or encoding. Select `mode: rigorous` only for the recognized leading flag; otherwise select `mode: quick`. For natural-language activation, use the full user request unchanged as `motion` and do not scan it for command options.

Trim `motion` only to test whether it is empty or whitespace-only. If it is, return exactly:

`/debate [--rigorous] <motion>`

Then stop before the moderator `task` call. Any malformed slash invocation receives a concrete validation error and also stops before the moderator `task` call.

## Read-only and isolation boundary

The host, moderator, advocates, and judge must not mutate the repository, implement the motion, execute commands, or delegate. Do not invoke or authorize `write`, `edit`, `bash`, or a descendant `task`. Use native declarative orchestration only. No executable parser, custom runtime, subprocess orchestration, or second message bus. Use only OMP's native `task`, `hub`, and `history` primitives for orchestration and evidence. Never broadcast. Never relay, summarize, rewrite, infer, reconstruct, or answer substantive advocate content on another participant's behalf.

Create a collision-resistant invocation ID. Assign a distinct `debate_id` to each debate and keep it immutable. Debate A and Debate B are separate rooms with separate fresh agents, job mappings, live peer bindings, threads, ledgers, and histories. Never send, accept, or count messages across debate IDs. Never reuse a participant or history across invocations or debates.

## 1. Motion framing

Pass the original `motion` unchanged to the moderator and require one strict `MotionFrame`. Define `moderatorTask` as the original motion byte-for-byte. Define `moderatorContext` as a named envelope containing the selected mode and instructions to preserve that exact motion, derive symmetric decision-relevant `criteria[]`, state `scope_exclusions[]`, and return only the registered strict schema.

## Moderator batch

```yaml
context: moderatorContext
tasks:
  - name: DebateModerator
    agent: omp-fusion-debate-moderator
    task: moderatorTask
    schemaMode: strict
```

Make this one-item batch exactly once. Wait for the moderator result to settle. Do not launch advocates until the moderator task has settled with a schema-valid `MotionFrame`. Validate that `MotionFrame.motion` is byte-for-byte equal to the original motion and retain the entire frame unchanged. A spawn acknowledgement is not a settled result. Never issue another `task` call to poll.

## 2. Debate A

Generate a fresh collision-resistant Debate A ID. Define `affirmativeTask` and `negativeTask` as complete role instructions to follow the five-round protocol below, wait for exact runtime identity binding before peer contact, and return one strict `DebateAdvocateRecord`. Define `debateAContext` once with the immutable `MotionFrame`, `mode`, Debate A ID, Fable affirmative assignment, Sol negative assignment, full message protocol, deadlines, default rules, and strict output contract. Do not include Debate B evidence or histories.

## Debate A batch

```yaml
context: debateAContext
tasks:
  - name: DebateAFableAffirmative
    agent: omp-fusion-debate-advocate-fable
    task: affirmativeTask
    schemaMode: strict
  - name: DebateASolNegative
    agent: omp-fusion-debate-advocate-sol
    task: negativeTask
    schemaMode: strict
```

Issue this exact pair in one native `task` call. A failure to launch either item is a pair spawn failure, not permission to continue with one advocate. Capture both advocate identities and any job IDs before messaging. Retain the job-ID-to-task-item mapping and consume native result delivery; never use another `task` call to poll, retry, replace, or respawn an advocate.

Use `hub list` to reconcile each logical task item, registered agent, job ID, and live peer ID. Bind each logical advocate to exactly one stable runtime agent ID and each runtime ID to only one advocate. Reject missing, duplicate, ambiguous, unexpected, descendant, or cross-room peers. Deliver the Debate A ID, role, immutable frame, exact opponent runtime ID, and binding directly to each bound advocate. Address every native `hub send` to the bound exact opponent runtime agent ID for substantive advocate traffic. Administrative host traffic is addressed directly to the one bound advocate ID. Never broadcast.

For each debate pair, use a two-phase startup barrier. Send each advocate one direct `ADMIN BINDING` containing the Debate ID, assigned side, immutable frame, its own bound runtime ID, and exact opponent runtime ID. The binding also supplies Main's exact runtime ID as the sole administrative reply target. Require each bound advocate to reply directly to Main with `ADMIN READY` and send no substantive envelope. Only after both exact bound advocates have returned `ADMIN READY`, send each one a direct `ADMIN ROUND_1_OPEN`. Any substantive envelope sent before that advocate receives `ADMIN ROUND_1_OPEN` is a protocol violation and never counts toward a round barrier. Administrative binding, readiness, and opening authorization are direct host traffic, not eight-line substantive peer envelopes.

Start a 120-second readiness deadline when each `ADMIN BINDING` is sent; after one direct reminder and 30 seconds of grace, settle a missing `ADMIN READY` as an attributed pre-Round-1 timeout. Preserve the bound advocate, side, deadline, reminder, grace expiry, and missing readiness obligation in the protocol ledger. Do not open any substantive round for that pair; record that Rounds 1–5 were not opened because the startup barrier failed. Treat both advocates as settled for orchestration only, stop the pair, preserve any outputs already settled, and proceed to independent judgment without constructing merits or complete advocate records.

Main is the sole round authority. For each side and each round, send a direct `ADMIN ROUND_<N>_OPEN` naming the exact Debate ID, side, round, and bound advocate; advocates never infer permission from peer traffic or advance without this direct authorization. Send `ADMIN ROUND_<N>_OPEN` only after every obligation in the prior round has a paired audit or attributed timeout. Start that round's 120-second deadline when Main sends its explicit opening authorization; invalid or unrelated traffic does not reset it. After 120 seconds, send each missing advocate exactly one direct reminder and allow exactly 30 additional seconds of grace. After grace, settle each still-missing obligation as an attributed timeout. In Round 5 authorize the affirmative first; authorize the negative only after the affirmative closing is paired or defaults.

Every substantive envelope remains a direct advocate-to-advocate native message. After a successful peer send, require its sender to send Main one bounded direct `ADMIN AUDIT SENT` notice containing the exact full envelope. After receipt and validation, require its recipient to send Main one bounded direct `ADMIN AUDIT RECEIVED` notice containing the exact full envelope. Main preserves these notices in an ordered host audit ledger and must pair exactly one `ADMIN AUDIT SENT` with exactly one `ADMIN AUDIT RECEIVED` by byte-identical full envelope, exact bound sender and recipient, Debate ID, round, type, thread, logical `MSG`, and logical `IN_REPLY_TO`. Administrative audit notices are observability only and never substantive evidence by themselves. A missing, duplicate, reordered, byte-mismatched, premature, or unauthorized notice is a protocol failure and cannot satisfy a barrier.

Run all five rounds and settle every required barrier. Wait for both Debate A advocate records to settle before continuing. A record is complete only if it is schema-valid, has the bound Debate A ID and assignment, preserves every settled protocol item and violation, and does not fabricate timed-out content. A complete record requires every non-default round obligation in `protocol_messages[]`; an empty log or a log missing any non-default opening, question, answer, rebuttal-and-concession, or closing obligation is incomplete even if its schema otherwise validates. A schema-invalid or semantically incomplete settled advocate output is preserved intact and settles that advocate as an attributed default, never as a complete record.

A schema-valid complete advocate record includes `protocol_messages[]`. Each item has exactly `direction` (`sent` or `received`), `peer_id` (the exact opponent runtime ID), and `envelope` (the complete raw substantive peer envelope preserved verbatim). Each advocate appends every sent and received substantive peer envelope in observed order, including invalid, malformed, premature, duplicate, stale, or wrong-room traffic, without normalization, reconstruction, deduplication, or repair.

Cross-reconcile the two advocates' `protocol_messages[]` after both records settle: every `sent` entry must have exactly one counterpart `received` entry in the opponent record with byte-identical `envelope`, the sender entry's `peer_id` equal to the receiving advocate's exact runtime ID, and the receiver entry's `peer_id` equal to the sending advocate's exact runtime ID. Cross-reconcile both advocate logs against each other and the host audit ledger before launching the judge. Require every non-default round obligation and derived opening, question, answer, rebuttal, concession, and closing field to agree with its exact verbatim log envelope and paired host notices. Missing, duplicate, reordered, byte-mismatched, premature, or unauthorized entries are protocol failures. Never infer, reconstruct, or repair either log or the host ledger. Preserve the two strict records unchanged and add host cross-reconciliation failures separately to the ordered protocol ledger.

Missing, duplicate, reordered, or mismatched counterparts are explicit protocol failures; never infer, reconstruct, or repair either log.

## 3. Optional Debate B

Run the Debate B batch only when `mode` is `rigorous`. Generate a distinct fresh Debate B ID. Define `debateBContext` independently with the same immutable `MotionFrame`, rigorous mode, Debate B ID, Sol affirmative assignment, Fable negative assignment, the full protocol, deadlines, default rules, and strict output contract. Define fresh `affirmativeTask` and `negativeTask` role instructions for this pair.

## Debate B batch

```yaml
context: debateBContext
tasks:
  - name: DebateBSolAffirmative
    agent: omp-fusion-debate-advocate-sol
    task: affirmativeTask
    schemaMode: strict
  - name: DebateBFableNegative
    agent: omp-fusion-debate-advocate-fable
    task: negativeTask
    schemaMode: strict
```

Use a fresh Debate B pair; never reuse Debate A agents or histories. Apply the same pair-spawn, live identity-binding, exact-recipient, five-round, timeout, ledger, and strict-record rules. Capture both identities and any job IDs before messaging. Wait for both Debate B advocate records to settle before continuing. Quick mode skips this section entirely and must not create Debate B agents, records, or model-position claims.

## Native message protocol

Every advocate substantive message uses exactly this envelope:

```text
ROOM <debate-id>
ROUND <number>
TYPE <message-type>
THREAD <stable-thread-id>
MSG <logical-message-id>
IN_REPLY_TO <logical-message-id-or-none>
TO <exact-agent-id>
<payload>
```

The native sender identity is authoritative for sender attribution; never trust a body-authored sender. Each debate uses its own stable thread and logical-ID namespace. Every sender creates each logical `MSG` deterministically as `<debate-id>::<sender-runtime-agent-id>::r<round>::<message-type>::s<sender-local-sequence>`, where the final component is that sender's monotonic sequence for the debate, round, and type. Every sender-authored logical `MSG` is unique within its debate. Reject a duplicate or an ID whose debate, sender, round, type, or sequence scope disagrees with its envelope.

A request has `IN_REPLY_TO none`; its response echoes the request's exact logical `MSG` in `IN_REPLY_TO`. Messages that are neither requests nor responses also use `IN_REPLY_TO none`. For `QUESTION`, `MSG` is exactly its unique `question_id` and `IN_REPLY_TO` is `none`; construct that `question_id` with the same deterministic format. For `ANSWER`, `IN_REPLY_TO` is exactly the received question's `question_id`, and the answer has its own deterministic logical `MSG`. Logical `MSG` and `IN_REPLY_TO` are the correlation authority; a matching thread alone is insufficient. Native `replyTo` is supplemental only when the tool result actually exposes the exact native message ID. Never invent a native message ID, require one to be available, or treat native `replyTo` as correlation authority.

The host maintains an ordered protocol ledger keyed by debate ID, round, expected sender runtime ID, exact recipient runtime ID, type, thread, logical `MSG`, and required logical `IN_REPLY_TO`. A delivery receipt proves delivery only, never a substantive answer. Wrong room, round, sender, recipient, type, thread, logical message ID, or logical correlation is a protocol violation. Preserve every malformed or wrong-room message and never count it toward a barrier. Duplicate, premature, stale, unsolicited, self-directed, descendant-authored, or cross-debate messages are also violations. A missing question, correlated answer, rebuttal, concession, or closing remains visible in `protocol_failures[]`. Do not repair or silently discard any record.

Each expected round item has a 120-second deadline measured from Main's explicit `ADMIN ROUND_<N>_OPEN` authorization to that advocate. At expiry, send each missing advocate exactly one direct reminder to its bound runtime ID and allow exactly 30 additional seconds of grace. A receipt, invalid message, audit notice without its exact counterpart, or unrelated traffic resets neither timer. After grace, settle the item as an attributed timeout; preserve any late message and audit notice but do not replace the settled default. An advocate timeout becomes an attributed default in the ordered record. The judge must reduce verdict confidence and identify every default.

## Round 1 — Opening

Each side submits exactly one opening for its assigned side, grounded in the immutable motion and `criteria[]`, directly to its exact opponent as `TYPE OPENING`. Do not open Round 2 until both openings are validly recorded or have an attributed timeout. Store the affirmative opening before the negative opening in the ordered record regardless of arrival order.

## Round 2 — Questions

Each side sends exactly two direct questions to its opponent. Send each question as a separate `TYPE QUESTION` native message with `MSG` exactly equal to its unique deterministic `question_id`, `IN_REPLY_TO none`, a unique stable thread ID, exact Debate ID, and exact opponent runtime ID. Questions are ordered affirmative 1, affirmative 2, negative 1, negative 2 in the record. Do not open Round 3 until all four questions are recorded or each missing question has an attributed timeout.

## Round 3 — Answers

Require exactly four answers per debate, one for each question. Every answer has a new deterministic logical `MSG`, sets `IN_REPLY_TO` to the exact received question's `question_id`, and is sent directly to the exact questioner as `TYPE ANSWER` on the received stable thread. Each advocate answers exactly the opponent's two questions and never invents an answer for a missing or invalid question. Record answers in their corresponding question order. Do not open Round 4 until every valid question has one logically correlated answer or an attributed timeout.

## Round 4 — Rebuttal and concession

Each side submits exactly one rebuttal as `TYPE REBUTTAL_CONCESSION` to its exact opponent after the answer barrier. Each side states at least one substantive concession and its effect on the assigned case in that same message. An absent or non-substantive concession is a protocol failure, never an implicit `none`. Do not open Round 5 until both rebuttal-and-concession messages are recorded or have attributed timeouts. Store affirmative before negative.

## Round 5 — Closing

Each side submits exactly one closing tied to the immutable judging criteria. Closings are ordered: the affirmative sends one `TYPE CLOSING` first; after it is recorded or defaults, the negative sends one `TYPE CLOSING`. Neither side may add questions, answers, rebuttals, or new evidence after its closing. Store the affirmative closing before the negative closing. The debate record settles only after both closing obligations and all prior barriers settle.

## 4. Independent judgment

Start one fresh judge only after every required advocate record has settled. An attributed timeout or schema-invalid advocate output is a settled default in place of a record, not a complete record. Advocate timeouts and schema-invalid outputs may settle as attributed defaults; an advocate spawn failure may not. Build `judgeContext` only after the final required barrier.

If either advocate defaults before a valid Round 1 opening, launch the judge with that attributed default and the complete protocol failure; do not manufacture an advocate record. Any pre-Round-1 default makes the overall verdict `no_verdict`, including when Debate A completed and Debate B defaulted during rigorous mode. Evaluate merits separately for each debate and side. Preserve every strongest claim, evidence item, and concession supported by the completed Debate A record, and omit only the missing Debate B side's merits for which no evidence settled. Apply the same per-debate, per-side preservation rule regardless of which crossed debate defaults; there is no global array-emptiness rule. Do not award the debate by default and do not synthesize missing merits. Preserve the timeout's debate ID, model role, round, opening obligation, deadline, reminder/grace disposition, and failure detail in `protocol_failures[]`. A completed crossed record remains fully represented even when the overall decision is `no_verdict`; a strongest-side or concessions entry is absent only when that debate and side lacks corresponding settled merits evidence.

`judgeContext` is one named lossless envelope containing the immutable `MotionFrame` and each complete advocate record in protocol order. It contains the exact original motion, mode, immutable criteria and exclusions, assignment mapping, debate IDs, live identity bindings, logical `MSG` and `IN_REPLY_TO` correlations, any supplemental correlation metadata actually exposed by tool results, ordered messages, violations, timeouts, defaults, complete strict advocate outputs, and any schema-invalid advocate output preserved intact as an attributed default. In quick mode include Debate A as Fable affirmative with Sol negative. In rigorous mode include both crossed records: Fable affirmative with Sol negative, then Sol affirmative with Fable negative. Pass the envelope unchanged; do not summarize, normalize, infer, reconstruct, or author arguments.

Carry both complete `protocol_messages[]` logs and the host's cross-reconciliation failures unchanged into `judgeContext`. Also carry the ordered host audit ledger unchanged. These advocate logs remain the authoritative peer-traffic evidence; the host audit ledger proves only what Main directly observed and authorizes barrier enforcement. Sibling message cards, participant history, delivery receipts, administrative notices by themselves, or a host-authored reconstruction may not substitute for a missing sent or received envelope.

Carry the host audit ledger and all reconciliation failures unchanged into `judgeContext`.

Define `judgeTask` to validate the supplied envelope against the registered judge contract, apply only the immutable criteria, preserve both sides and all failures, and return the strict output. Require each `protocol_failures[].failure` string to preserve the envelope's exact identity, round, obligation, deadline, and failure detail so no host augmentation is needed. The judge validates protocol completeness before returning one strict `DebateVerdict`.

## Judge batch

```yaml
context: judgeContext
tasks:
  - name: DebateJudge
    agent: omp-fusion-debate-judge
    task: judgeTask
    schemaMode: strict
```

Issue this one fresh strict task exactly once. Never give the judge access to prior participant histories as a substitute for the envelope and never ask it to contact advocates. Wait for settlement without polling by another `task` call. Validate every required verdict field and require `motion`, `mode`, `criteria[]`, and `assignments[]` to match the immutable envelope.

In quick mode set `model_position_effects` to an empty array. In rigorous mode populate `model_position_effects` only from evidence in the two crossed records. Each effect must cite the specific crossed evidence that supports it. Never infer model-position effects from quick or uncrossed evidence.

## Final rendering

On success, render the complete validated `DebateVerdict` without changing substance. Do not omit empty sections. Preserve array source order and exact attribution. Render headings in exactly this order:

### Motion

Render `motion`, `mode`, and every immutable item in `criteria[]`.

### Assignments

Render every `assignments[]` item with debate ID, affirmative model, and negative model.

### Verdict

Render the complete `verdict`: decision, rationale, confidence, and sensitivity.

### Strongest affirmative

Render every `strongest_affirmative[]` item with debate ID, model role, claim, and all cited evidence.

### Strongest negative

Render every `strongest_negative[]` item with debate ID, model role, claim, and all cited evidence.

### Concessions

Render every `concessions[]` item with side, model role, claim, and effect.

### Evidence conflicts

Render every `evidence_conflicts[]` item with claim, both models, and conflict.

### Unresolved disputes

Render every `unresolved_disputes[]` item with claim and both positions.

### Model-position effects

Render every `model_position_effects[]` item with model role, position, effect, and exact crossed evidence. Quick mode renders `Model-position effects` as `None — rigorous mode not requested`. Rigorous mode with an empty array renders `None — no model-position effect supported by crossed evidence`.

### Protocol record

Render every `protocol_failures[]` item in debate and protocol order with its schema fields `debate_id`, `model_role`, and the exact `failure` string, which already preserves any default's identity, round, obligation, deadline, and failure detail. If any successful-verdict array is empty, render `None recorded.` without inventing content, except for the mode-specific `model_position_effects[]` text above.

## Failure rendering

Use these terminal paths deterministically and preserve all evidence that settled before the failure:

- Moderator failure or schema-invalid `MotionFrame`: terminate before advocate launch and render the exact framing failure.
- Advocate spawn failure: terminate the debate, identify the failed advocate, and do not start a partial advocate pair.
- Advocate timeout: preserve all settled evidence, append an attributed default, and allow judgment.
- Schema-invalid `DebateAdvocateRecord`: preserve the exact output and schema failure as an attributed default, keep every complete settled peer record, and allow judgment without treating the invalid output as complete.
- Wrong-room or malformed message: preserve it as a protocol violation and never count it toward a barrier.
- Judge failure: render the intact ordered debate record and the exact judge failure.
- Schema-invalid `DebateVerdict`: render the intact ordered debate record and the exact schema failure.
- User cancellation: stop outstanding agents and render cancellation without a verdict.

Before any terminal rendering, stop or cancel every still-running participant and preserve the native cleanup evidence without replacing the original failure attribution. Distinguish spawn, moderator, advocate, schema, timeout, protocol, judge, and cancellation failures. Never turn partial data into a complete advocate record and never reconstruct missing content. Never author a substitute host verdict.
