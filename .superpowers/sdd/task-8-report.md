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

### GPT-only post-fix live smokes

Claude Code weekly usage was unavailable during final smoke verification. A temporary project at `/tmp/omp-fusion-smoke-project` shadowed every Fable- and Opus-pinned role agent with the same committed prompt and strict schema but `model: openai-codex/gpt-5.6-sol`. The plugin's committed model assignments were not changed. Every smoke used a persistent OMP session so full `agent://` outputs remained recoverable; `--no-session` was not used.

#### Built-in boardroom

`/boardroom Should the smoke project adopt a weekly architecture review? Return a concise decision.`

- Exit: `0`
- Participants: Strategist, Operator, Skeptic, Customer Advocate, Risk Officer
- Result: complete decision against a standing weekly review, with trigger-based ADR review and a conditional four-week pilot
- Protocol violations: none
- Non-responses: none

#### Additive-persona boardroom

`/boardroom --personas personas/valid.yml Should the smoke project adopt usage-based pricing? Return a concise decision.`

- Exit: `0`
- Participants: all five built-ins plus Finance Lead and Adoption Lead
- Result: complete seven-seat decision against an immediate default cutover and for a gated, capped hybrid pilot
- Protocol violations: none
- Non-responses: none
- Both additive mandates remained separately attributed in consensus, dissent, risks, and next actions.

#### Malformed persona configuration

`/boardroom --personas personas/invalid.yml Should this request spawn a room?`

- Exit: `0`
- Result: validation stopped before spawn because `personas[0].id: strategist` and `name: Strategist` collide with the reserved built-in seat.
- No fallback roster or partial room was created.

#### Quick debate after protocol repair

`/debate The smoke project should require ADRs for irreversible architecture decisions.`

- Exit: `0`
- Mode: quick
- Assignment: Fable affirmative, Sol negative
- Result: strict affirmative verdict at medium confidence
- Protocol record: none
- The final judge record included complete crossed peer logs and reported no startup, barrier, correlation, timeout, or reconciliation failure.

#### Rigorous crossed debate

`/debate --rigorous The smoke project should require a rollback plan before every irreversible migration.`

- Exit: `0`
- Debate A: Fable affirmative, Sol negative
- Debate B: Sol affirmative, Fable negative
- Result: strict negative verdict at medium confidence
- `model_position_effects[]` attributed position-dependent weighting for both Fable and Sol from the crossed records.
- One Debate B Fable-negative Round 4 message used a non-`none` `IN_REPLY_TO`; Main rejected it, sent exactly one reminder, allowed the 30-second grace period, and accepted a corrected message during grace. The final protocol record preserved the invalid attempt and correction rather than hiding or repairing it.

#### Controlled participant failure

A temporary Risk Officer prompt override sent a valid READY response, then intentionally returned a schema-valid failed report and sent no later-round messages:

`/boardroom Should the smoke project adopt a permanent architecture council?`

- Exit: `0`
- Risk Officer: failed after readiness; missing Round 2 OPENING after one reminder
- Strategist, Operator, Skeptic, and Customer Advocate: completed
- Final result explicitly attributed every consensus item to the four completed seats, listed the Risk Officer failure and non-response, and reduced overall confidence.
- No replacement seat, fabricated Risk Officer view, or claim of five-seat consensus appeared.

### Final GPT portability and truthful-default fixes

The final whole-branch GPT review identified two remaining product defects: additive persona task names depended on SHA-256 despite the declarative host exposing no offline hashing primitive, and strict board/judge schemas forced placeholder merits on failures before substantive rounds.

RED was captured before the declarative contracts changed:

```text
bun test tests/package-contract.test.ts tests/workflow-contract.test.ts
70 pass
5 fail
```

The failures showed the expected old SHA-derived naming rule, missing `BoardMemberReport.failure`, nonempty-only board merits, nonempty-only judge strongest/concession arrays, and no `no_verdict` startup-default path. A second RED case then fixed the startup boundary explicitly:

```text
bun test tests/workflow-contract.test.ts
63 pass
1 fail
```

The remaining failure proved that the two-phase debate startup had no bounded pre-Round-1 readiness timeout.

The minimal contract changes are:

- additive board personas use `BoardPersona1` and `BoardPersona2` in validated YAML source order; at most two source entries and the existing ID/name collision checks provide uniqueness without a hash, executable helper, network request, or external computation;
- every board member output requires `failure`; completed reports require an empty failure and full settled merits, while failed/timed-out reports require an explicit failure and preserve each opening, recommendation, challenge, answer, concession, objection, and evidence field exactly when its corresponding protocol evidence had already settled; only an immediate pre-merits failure is truthfully merits-empty;
- debate startup readiness uses the same bounded 120-second deadline, one reminder, and 30-second grace; a startup timeout opens no substantive round and is passed to the judge as a complete attributed protocol failure;
- the judge permits `no_verdict` and missing strongest/concession entries only where corresponding per-debate, per-side merits are absent; any pre-Round-1 default makes the overall decision `no_verdict`, while a completed crossed debate remains fully represented and no entry is fabricated for a defaulted side.

Focused GREEN:

```text
bun test tests/package-contract.test.ts tests/workflow-contract.test.ts
75 pass
0 fail
865 expect() calls
```

The unchanged focused contracts continue to cover exact slash-input bytes, persona validation and path safety, one-batch spawning, runtime identity binding, six board rounds, five debate rounds, logical correlation, lossless peer-log reconciliation, strict read-only tools, deterministic rendering, and complete success-path semantics.

### Final partial-evidence semantics closure

The follow-up whole-branch review found two discard rules that were still broader than their schemas required: every failed board report was forced empty even after a valid opening or peer exchange, and one rigorous pre-Round-1 default globally emptied merits that had already settled in the other crossed debate.

RED was captured with explicit late-failure and mixed-rigorous cases:

```text
bun test tests/package-contract.test.ts tests/workflow-contract.test.ts
73 pass
2 fail
```

The board failure failed because all three member prompts still required every merits field to be empty. The rigorous case failed because the skill and judge still required global empty strongest/concession arrays whenever either advocate lacked an opening.

The contracts now preserve board evidence field by field and debate evidence per debate and side. Immediate post-readiness board failure remains truthfully empty because no merits settled. A later failure retains every settled opening, challenge, answer, recommendation, concession, objection, and evidence item. In rigorous mode, any pre-Round-1 default still forces the overall `no_verdict`, but a completed crossed record remains fully represented and only unsupported merits for the defaulted debate side are absent.

Focused GREEN:

```text
bun test tests/package-contract.test.ts tests/workflow-contract.test.ts
76 pass
0 fail
883 expect() calls
```

### Final current-adapter acceptance reruns

The earlier successful boardroom sessions predated the final EOF-tight command adapter and are retained above as defect-discovery history, not final acceptance evidence. The following reruns used the current adapter, offline source-order additive names, current failure schemas, persistent sessions, and GPT-only project overrides.

#### Current built-in boardroom

- Invocation: `/boardroom Should the smoke project use a weekly architecture review?`
- Session: `~/.omp/agent/sessions/-tmp-omp-fusion-smoke-project/2026-07-22T21-37-01-378Z_019f8bc2-b5c2-7000-af6b-522115db5138`
- Exit: `0`
- Exact rendered topic: `Should the smoke project use a weekly architecture review?`
- Spawned artifacts: `BoardChair` plus exactly five built-in member records.
- All five members completed; all six rounds settled; the rendered sections included Decision, Options, Consensus, Dissent, Concessions, Assumptions, Risks, Unresolved questions, Next actions, and Protocol record.
- Two seats received READY_REQUEST before their Round 0 binding. Both violations were recorded; binding then completed and valid READY responses settled during the prescribed barrier/grace handling. No non-response or substituted seat occurred.

#### Current additive boardroom

- Invocation: `/boardroom --personas personas/valid.yml Should the smoke project adopt usage-based pricing?`
- Session: `~/.omp/agent/sessions/-tmp-omp-fusion-smoke-project/2026-07-22T21-45-35-526Z_019f8bca-8e26-7000-b984-b2242bb3618e`
- Exit: `0`
- Exact rendered topic: `Should the smoke project adopt usage-based pricing?`
- Spawned artifacts: `BoardChair`, five built-ins, `BoardPersona1`, and `BoardPersona2`; no hash or network computation.
- Finance Lead and Adoption Lead remained additive, separately attributed seats. All seven members completed all six rounds.
- Protocol violations: none. Non-responses: none.
- The rendered sections included Decision, Options, Consensus, Dissent, Concessions, Assumptions, Risks, Unresolved questions, Next actions, and Protocol record.

#### Final malformed configuration matrix

Each invocation exited `0`, returned a concrete validation error, explicitly stated that no boardroom was spawned, and produced no participant artifact directory:

- `personas/three.yml`: rejected because three entries exceed the one-or-two limit.
- `/tmp/omp-fusion-smoke-project/personas/valid.yml`: rejected because absolute paths are forbidden.
- `personas/../personas/valid.yml`: rejected because a `..` traversal segment is forbidden.

#### Read-only evidence

A direct grep across every participant transcript in both final successful boardroom session directories found zero `write`, `edit`, or `bash` tool executions. The participants exposed only the declared read-only operational tool lists plus OMP-injected coordination.

### Final discovery diagnostics

`omp plugin doctor --json` reported:

- `plugins_directory`: `ok`
- `node_modules`: `ok`
- `plugin:@sglyon/omp-fusion`: `ok`, version `0.1.0`
- unchanged optional `package_manifest` warning: `Not created yet`

`omp plugin list --json` reported the linked and enabled `@sglyon/omp-fusion` package with exactly these five commands:

- `commands/opinion.md`
- `commands/fusion.md`
- `commands/auto-validate.md`
- `commands/boardroom.md`
- `commands/debate.md`

The package and workflow contracts validate exactly five skills and thirteen registered agents, including the two new workflow skills and eight new role agents.
