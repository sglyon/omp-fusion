## Task 8 live-smoke report

### Debate framing failure

The live `/debate` smoke reached the moderator, which returned the user's motion unchanged. The host rejected that frame because it had treated the command adapter wrapper plus the motion as the exact input. The adapter did not state where its instruction ended and the byte-preserved slash-command input began.

`/boardroom` used the same ambiguous adapter shape and therefore had the same latent boundary defect.

### Fix

Both thin command adapters now state that the adapter instruction itself is excluded from input and that every byte after the following newline through end-of-message is exact slash-command input. `{{ARGUMENTS}}` is the literal final bytes of each file, immediately after that boundary newline, with no trailing newline or other adapter-authored bytes.

### TDD evidence

RED, after adding the package contract assertions and before changing either adapter:

```text
bun test tests/package-contract.test.ts
8 pass
1 fail
233 expect() calls
Ran 9 tests across 1 file.
```

The failure showed that `commands/boardroom.md` still used the ambiguous `for this request:` wrapper with a blank line before `{{ARGUMENTS}}`.

GREEN, after the two adapter-only changes:

```text
bun test tests/package-contract.test.ts
9 pass
0 fail
236 expect() calls
Ran 9 tests across 1 file.
```

### EOF-boundary hardening

The package regression compares the complete post-frontmatter body exactly. It does not trim, search for a contained fragment, or accept duplicate wrapper text or trailing bytes.

RED, after tightening the regression while both adapters still had a trailing newline:

```text
bun test tests/package-contract.test.ts
8 pass
1 fail
233 expect() calls
Ran 9 tests across 1 file.
```

The failure diff showed the newline received after `{{ARGUMENTS}}`.

GREEN, after removing that final byte from both adapters:

```text
bun test tests/package-contract.test.ts
9 pass
0 fail
234 expect() calls
Ran 9 tests across 1 file.
```

That no-workflow-change statement applies only to the earlier EOF-boundary adapter commit. The later reviewed range also includes its prior package/workflow test synchronization for the already-changed boardroom and debate command adapters; those test-only expectation updates are not part of the debate protocol fix described below.

### 2026-07-22 quick-smoke protocol failures

The GPT-only live debate exposed two independent protocol defects:

- One advocate emitted Round 1 and Round 2 substantive peer traffic before the host had delivered a live identity binding. The existing instruction to wait for binding was not an operational startup barrier.
- The persistent Main transcript did not persist sibling `irc:incoming` message bodies. Each settled advocate's strict `DebateAdvocateRecord` also omitted the raw eight-line peer envelopes, so the host could not cross-reconcile its ledger and the judge could not independently validate delivery or logical correlation from the supplied records.

The failure is source-proven rather than inferred from missing UI cards: the settled strict records contained derived openings, questions, and answers but no lossless sent/received peer-message field, while observed traffic preceded binding.

### Protocol fix

Every debate pair now has an explicit two-phase startup. Main sends each exact bound advocate `ADMIN BINDING`; each advocate sends `ADMIN READY` directly to Main and remains silent substantively; Main sends `ADMIN ROUND_1_OPEN` only after both readiness acknowledgements. Premature substantive traffic is preserved as a protocol failure and cannot satisfy a barrier.

Both advocate schemas now require `protocol_messages[]`. Each item records `direction`, the exact opponent runtime `peer_id`, and the complete raw `envelope`. Advocates preserve every sent and received substantive envelope verbatim in observed order, including invalid traffic. Main cross-reconciles both settled logs in both directions, records every missing, duplicate, reordered, or mismatched counterpart as a protocol failure without repairing either record, and passes the complete logs and reconciliation failures through `judgeContext`. The judge validates the ledger and logical correlations only from those supplied logs, without relying on sibling message cards, participant history, or reconstructed content.

### Protocol TDD evidence

RED, after adding the startup, strict-schema, lossless-log, reconciliation, and judge assertions before changing the skill or agents:

```text
bun test tests/package-contract.test.ts tests/workflow-contract.test.ts
61 pass
6 fail
Ran 67 tests across 2 files.
```

Four failures were the intended protocol regressions: both advocate schemas lacked `protocol_messages[]`, the two-phase startup clauses were absent, and neither host reconciliation nor judge log validation existed. Two additional failures were stale workflow expectations for the already-hardened exact command adapters; those expectations were synchronized with the package regression's byte-exact contract.

GREEN, after the minimal declarative changes:

```text
bun test tests/package-contract.test.ts tests/workflow-contract.test.ts
67 pass
0 fail
751 expect() calls
Ran 67 tests across 2 files.
```

No runtime code or Claude model was used for this fix or verification.

### Direct-audit and round-authorization hardening

The prior live evidence remained the source for this pass: Main did not persist sibling peer-message bodies, so settled advocate logs alone arrived too late to supervise live barriers. No post-fix live model smoke was run because this hardening task prohibited Claude models and runtime changes.

The declarative protocol now makes each round observable to Main without sibling relays or history. After every successful substantive peer send, the sender directly reports `ADMIN AUDIT SENT` with the exact full envelope; after receipt and validation, the recipient directly reports `ADMIN AUDIT RECEIVED` with the same exact envelope. Main pairs one byte-identical SENT/RECEIVED copy in an ordered host audit ledger. These notices authorize no substantive inference by themselves. Main alone emits each direct `ADMIN ROUND_<N>_OPEN`, starts that advocate's 120-second timer at authorization, sends one direct reminder after expiry, grants 30 seconds of grace, and opens the next round only after the prior barrier pairs or defaults. Round 5 opens for the affirmative first and for the negative only after the affirmative closes or defaults.

Both advocate records are closed at the top level, each `protocol_messages[]` item is closed, and a complete record requires at least one log item plus every non-default round obligation. Before judgment, Main cross-reconciles the two authoritative advocate logs against each other, their derived record fields, and the host audit ledger. The unchanged ledger and every failure are given to the judge, which independently preserves missing, duplicate, reordered, byte-mismatched, premature, unauthorized, empty, or semantically incomplete paths.

RED, after adding strict schema expectations, direct-audit/authorization assertions, and the deterministic reconciliation fixture before changing the declarative skill and agents:

```text
bun test tests/package-contract.test.ts tests/workflow-contract.test.ts
65 pass
5 fail
Ran 70 tests across 2 files.
```

The intended failures covered both advocate schemas, absent direct audit and per-round authorization wording, absent host-ledger/judge preservation wording, and the initially incomplete valid fixture authorization model.

GREEN, after the minimal declarative changes and fixture correction:

```text
bun test tests/package-contract.test.ts tests/workflow-contract.test.ts
71 pass
0 fail
802 expect() calls
Ran 71 tests across 2 files.
```

The deterministic test-only matrix exercises a complete valid debate and rejects premature traffic, a prematurely opened next-round barrier, empty logs, a missing counterpart, a duplicate audit, reordered counterparts, and a byte mismatch. No product runtime, parser, command, or model configuration changed.

### Reconciliation-fixture semantic correction

The prior test-only “valid” fixture did not satisfy the declarative protocol it modeled: all questions reused one thread and every answer used `IN_REPLY_TO none`. The reconciler also compared counterpart bytes without validating a sender's `peer_id`, exact envelope structure, recipient, deterministic logical ID, or answer-to-question correlation.

RED, after adding isolated invalid cases for a wrong sender-side peer runtime ID, wrong envelope recipient, and an answer whose otherwise byte-identical copies all cite a nonexistent question:

```text
bun test tests/workflow-contract.test.ts --test-name-pattern 'debate reconciliation matrix'
0 pass
1 fail
14 expect() calls
Ran 1 test across 1 file.
```

The first new assertion received no failures for `peer_id: "WrongAgent"`, proving that the reconciler accepted the invalid sender-side peer binding.

The complete fixture now gives every question a unique thread and deterministic logical `MSG`; each answer shares the received question's thread and echoes that exact question `MSG` in `IN_REPLY_TO`. The test-only reconciler parses all eight envelope lines and validates room, round/type obligation, thread, deterministic unique logical ID, logical correlation, exact recipient, both directions' peer runtime IDs, counterpart order and bytes, audit pairing, duplicates, and round authorization.

Focused GREEN:

```text
bun test tests/workflow-contract.test.ts --test-name-pattern 'debate reconciliation matrix'
1 pass
0 fail
18 expect() calls
Ran 1 test across 1 file.
```

Full workflow-contract GREEN:

```text
bun test tests/workflow-contract.test.ts
61 pass
0 fail
541 expect() calls
Ran 61 tests across 1 file.
```

This correction changes only the deterministic test fixture, its test-only reconciler and invalid-case matrix, plus this report. No product file or model configuration changed, and no Claude model was used.
