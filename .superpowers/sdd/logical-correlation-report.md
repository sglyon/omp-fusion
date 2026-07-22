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

Requests use `IN_REPLY_TO none`. Responses use a new deterministic `MSG` and echo the exact request `MSG` in `IN_REPLY_TO`. Logical `MSG` and `IN_REPLY_TO` are authoritative for correlation. Every affected role carries the exact availability gate: native `replyTo` is supplemental only when the tool result actually exposes the exact native message ID; an ID is never invented or required and native `replyTo` is never correlation authority. Delivery receipts prove delivery only.

Boardroom readiness correlation failures terminate before Round 2. Later invalid correlations remain protocol violations and do not satisfy barriers. Challenges are logical requests; answers correlate to the challenge `MSG`. `CHALLENGE_SENT` correlates to the exact chair assignment request and names the sent challenge logical ID; `ANSWER_SENT` correlates to the exact chair answer request and names the sent answer logical ID.

Every `VIOLATION_REPORT` has its own unique deterministic envelope `MSG`. Its payload separately names `OFFENDING_MSG <logical-message-id-or-none>`; `OFFENDING_MSG none` is required when the offending message is absent, malformed, or has no valid logical `MSG`.

Debate QUESTION uses its unique `question_id` as `MSG` with `IN_REPLY_TO none`. ANSWER has its own deterministic `MSG` and uses that question ID as `IN_REPLY_TO`. The host ledger and judge validate the full logical envelope, and crossed debates remain isolated by `debate_id`.

## TDD evidence

RED, after contract-test changes and before prompt/skill changes:

```text
59 pass
3 fail
Ran 62 tests across 2 files.
```

The failures proved that affected roles still used inline field lists instead of the exact ordered eight-line literal, the shared availability-gated native rule was not exact in the skills and roles, and notice/report payload semantics were not fully enforced.

GREEN, after the declarative cutover:

```text
62 pass
0 fail
689 expect() calls
Ran 62 tests across 2 files.
```

Command: `bun test tests/package-contract.test.ts tests/workflow-contract.test.ts`

Polarity hardening RED, after adding direct allowed/prohibited detector tables:

```text
61 pass
2 fail
647 expect() calls
Ran 63 tests across 2 files.
```

Both failures were the expected false-green for `Native replyTo must not be omitted.`

Polarity hardening GREEN, after replacing broad token negation with explicit mandatory-absence matching and narrow supplemental exemptions:

```text
63 pass
0 fail
709 expect() calls
Ran 63 tests across 2 files.
```
Closed-rule regression RED, after adding compound mixed claims while the polarity parser was still active:

```text
55 pass
1 fail
Ran 56 tests across 1 file.
```

The expected failure showed that `Native replyTo is required but must not be authoritative.` evaded the clause-wide polarity detector.

Closed-rule GREEN, after deleting the natural-language parser and enforcing the one exact canonical rule with no remaining case-insensitive native-ID mention:

```text
63 pass
0 fail
698 expect() calls
Ran 63 tests across 2 files.
```

Command: `bun test tests/package-contract.test.ts tests/workflow-contract.test.ts`

Plural closed-rule RED, after adding direct `Native IDs are required but must not be authoritative.` regressions:

```text
62 pass
2 fail
704 expect() calls
Ran 64 tests across 2 files.
```

Both failures were the expected false-green for the plural direct native-ID wording.

Plural closed-rule GREEN, after closing the detector over singular and plural direct native ID and native message ID forms:

```text
64 pass
0 fail
704 expect() calls
Ran 64 tests across 2 files.
```

Command: `bun test tests/package-contract.test.ts tests/workflow-contract.test.ts`

Token-boundary RED, after allowing unrelated `Native identity`, `Native identifier`, and `Native replyToken` prefixes:

```text
62 pass
2 fail
698 expect() calls
Ran 64 tests across 2 files.
```

Both failures were the expected false positives caused by exact-token alternatives matching prefixes without a trailing boundary.

Token-boundary GREEN, after requiring a terminal non-alphanumeric boundary while preserving singular and plural native-ID detection:

```text
64 pass
0 fail
722 expect() calls
Ran 64 tests across 2 files.
```

Command: `bun test tests/package-contract.test.ts tests/workflow-contract.test.ts`



## Scope and review

Changed only the two focused contract tests, the boardroom and debate skills, the chair, three board members, two debate advocates, debate judge, and this ignored report across the complete logical-correlation cutover. Existing unrelated task reports were left untouched. The final regression contract requires exactly one identical canonical supplemental-native rule in every affected role and both skills, removes that exact occurrence once, and rejects any remaining case-insensitive `native replyTo` or `native message ID` mention regardless of intervening punctuation or backticks. The speculative natural-language polarity grammar and its table cases have been deleted. The focused closed-rule change modified no product files. Exact addressing, bounded rounds, failure preservation, strict schemas, and the single-writer/read-only boundaries remain unchanged.

The plural hardening also rejects direct case-insensitive `native ID`, `native IDs`, `native message ID`, and `native message IDs` forms after stripping the one canonical sentence. The debate judge envelope now describes any tool-exposed supplemental values generically as correlation metadata, without a second native-ID mention.
