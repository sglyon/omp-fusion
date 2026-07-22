# Logical correlation cutover report

## Status

Complete. Boardroom and debate workflows now use portable logical correlation in the existing message body envelope. No runtime, extension, tool, frontmatter, or output-schema changes were needed.

## Contract

All affected protocol messages use the exact eight-line envelope:

```text
ROOM <room-or-debate-id>
ROUND <number>
TYPE <message-type>
THREAD <stable-thread-id>
MSG <logical-message-id>
IN_REPLY_TO <logical-message-id-or-none>
TO <exact-agent-id>
<payload>
```

Logical IDs use the deterministic form `<room-or-debate-id>::<sender-runtime-agent-id>::r<round>::<message-type>::s<sender-local-sequence>`. The room/debate ID and bound runtime sender prevent cross-room and cross-sender collision; the round, type, and monotonic sender-local sequence make each sender-authored ID deterministic and unique within the room.

Requests use `IN_REPLY_TO none`. Responses use a new deterministic `MSG` and echo the exact request `MSG` in `IN_REPLY_TO`. Logical `MSG` and `IN_REPLY_TO` are authoritative for correlation. Native `replyTo` is optional supplemental evidence only when a tool result actually exposes the exact native ID; it is never invented or required. Delivery receipts prove delivery only.

Boardroom readiness correlation failures terminate before Round 2. Later invalid correlations remain protocol violations and do not satisfy barriers. Challenges are logical requests; answers correlate to the challenge `MSG`. Chair acknowledgements correlate independently to chair requests.

Debate QUESTION uses its unique `question_id` as `MSG` with `IN_REPLY_TO none`. ANSWER has its own deterministic `MSG` and uses that question ID as `IN_REPLY_TO`. The host ledger and judge validate the full logical envelope, and crossed debates remain isolated by `debate_id`.

## TDD evidence

RED, after contract-test changes and before prompt/skill changes:

```text
58 pass
4 fail
Ran 62 tests across 2 files.
```

The failures showed the old five-field-plus-body envelope and mandatory native-reply authority in boardroom/debate skills and agent prompts.

GREEN, after the declarative cutover:

```text
62 pass
0 fail
732 expect() calls
Ran 62 tests across 2 files.
```

Command: `bun test tests/package-contract.test.ts tests/workflow-contract.test.ts`

## Scope and review

Changed only the two focused contract tests, the boardroom and debate skills, the chair, three board members, two debate advocates, debate judge, and this ignored report. Existing unrelated task reports were left untouched. A focused stale-language audit found no mandatory or authoritative native-reply language in affected product files; remaining native-ID wording is explicitly supplemental and availability-gated. Exact addressing, bounded rounds, failure preservation, strict schemas, and the single-writer/read-only boundaries remain unchanged.
