import { describe, expect, test } from "bun:test";
import { YAML } from "bun";
import { readdir } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const text = (relative: string) => Bun.file(path.join(root, relative)).text();
const canonicalNativeIdRule =
  "Native `replyTo` is supplemental only when the tool result actually exposes the exact native message ID. Never invent a native message ID, require one to be available, or treat native `replyTo` as correlation authority.";
const nativeIdMention =
  /native[^a-z0-9]*(?:replyto|(?:message[^a-z0-9]*)?ids?)(?![a-z0-9])/i;

function expectOnlyCanonicalNativeIdRule(document: string, label: string): void {
  expect(document.split(canonicalNativeIdRule).length - 1, label).toBe(1);
  expect(document.replace(canonicalNativeIdRule, ""), label).not.toMatch(
    nativeIdMention,
  );
}


function frontmatter(document: string): Record<string, unknown> {
  const match = document.match(/^---\n([\s\S]*?)\n---\n/);
  expect(match).not.toBeNull();
  return YAML.parse(match![1]) as Record<string, unknown>;
}


type DebateSide = "affirmative" | "negative";
type ProtocolDirection = "sent" | "received";
type ProtocolFixtureEntry = {
  direction: ProtocolDirection;
  peer_id: string;
  envelope: string;
};
type AuditFixtureEntry =
  | { kind: "ROUND_OPEN"; side: DebateSide; round: number; at: number }
  | {
      kind: "SENT" | "RECEIVED";
      side: DebateSide;
      envelope: string;
      at: number;
    };

const fixtureAgentIds: Record<DebateSide, string> = {
  affirmative: "AffirmativeAgent",
  negative: "NegativeAgent",
};
const fixtureObligations: Record<string, number> = {
  "1:OPENING": 1,
  "2:QUESTION": 2,
  "3:ANSWER": 2,
  "4:REBUTTAL_CONCESSION": 1,
  "5:CLOSING": 1,
};

type ParsedFixtureEnvelope = {
  room: string;
  round: number;
  type: string;
  thread: string;
  msg: string;
  inReplyTo: string;
  to: string;
  payload: string;
};

function opponentOf(side: DebateSide): DebateSide {
  return side === "affirmative" ? "negative" : "affirmative";
}

function fixtureLogicalId(
  side: DebateSide,
  round: number,
  type: string,
  sequence: number,
): string {
  return `fixture::${fixtureAgentIds[side]}::r${round}::${type.toLowerCase()}::s${sequence}`;
}

function fixtureEnvelope(
  side: DebateSide,
  round: number,
  type: string,
  sequence: number,
  thread: string,
  inReplyTo = "none",
): string {
  return `ROOM fixture
ROUND ${round}
TYPE ${type}
THREAD ${thread}
MSG ${fixtureLogicalId(side, round, type, sequence)}
IN_REPLY_TO ${inReplyTo}
TO ${fixtureAgentIds[opponentOf(side)]}
payload-${side}-${round}-${type}-${sequence}`;
}

function parseFixtureEnvelope(envelope: string): ParsedFixtureEnvelope | undefined {
  const lines = envelope.split("\n");
  if (lines.length !== 8 || lines[7]!.length === 0) return undefined;

  const room = /^ROOM (\S+)$/.exec(lines[0]!)?.[1];
  const roundText = /^ROUND ([1-9]\d*)$/.exec(lines[1]!)?.[1];
  const type = /^TYPE ([A-Z_]+)$/.exec(lines[2]!)?.[1];
  const thread = /^THREAD (\S+)$/.exec(lines[3]!)?.[1];
  const msg = /^MSG (\S+)$/.exec(lines[4]!)?.[1];
  const inReplyTo = /^IN_REPLY_TO (\S+)$/.exec(lines[5]!)?.[1];
  const to = /^TO (\S+)$/.exec(lines[6]!)?.[1];
  if (!room || !roundText || !type || !thread || !msg || !inReplyTo || !to) {
    return undefined;
  }

  return {
    room,
    round: Number(roundText),
    type,
    thread,
    msg,
    inReplyTo,
    to,
    payload: lines[7]!,
  };
}

function completeDebateFixture(): {
  logs: Record<DebateSide, ProtocolFixtureEntry[]>;
  audit: AuditFixtureEntry[];
} {
  const logs: Record<DebateSide, ProtocolFixtureEntry[]> = {
    affirmative: [],
    negative: [],
  };
  const audit: AuditFixtureEntry[] = [];
  const questionThreads: Record<DebateSide, string[]> = {
    affirmative: ["question-affirmative-1", "question-affirmative-2"],
    negative: ["question-negative-1", "question-negative-2"],
  };
  let at = 0;
  const rounds = [
    [1, "OPENING", 1],
    [2, "QUESTION", 2],
    [3, "ANSWER", 2],
    [4, "REBUTTAL_CONCESSION", 1],
    [5, "CLOSING", 1],
  ] as const;

  for (const [round, type, count] of rounds) {
    const sides: DebateSide[] = ["affirmative", "negative"];
    for (const side of sides) {
      audit.push({ kind: "ROUND_OPEN", side, round, at: at++ });
      const opponent = opponentOf(side);
      for (let sequence = 1; sequence <= count; sequence += 1) {
        const questionSide = type === "ANSWER" ? opponent : side;
        const thread =
          type === "QUESTION" || type === "ANSWER"
            ? questionThreads[questionSide][sequence - 1]!
            : `${side}-round-${round}-${type.toLowerCase()}`;
        const inReplyTo =
          type === "ANSWER"
            ? fixtureLogicalId(opponent, 2, "QUESTION", sequence)
            : "none";
        const envelope = fixtureEnvelope(
          side,
          round,
          type,
          sequence,
          thread,
          inReplyTo,
        );
        logs[side].push({
          direction: "sent",
          peer_id: fixtureAgentIds[opponent],
          envelope,
        });
        audit.push({ kind: "SENT", side, envelope, at: at++ });
        logs[opponent].push({
          direction: "received",
          peer_id: fixtureAgentIds[side],
          envelope,
        });
        audit.push({ kind: "RECEIVED", side: opponent, envelope, at: at++ });
      }
    }
  }
  return { logs, audit };
}

function reconcileDebateFixture(
  logs: Record<DebateSide, ProtocolFixtureEntry[]>,
  audit: AuditFixtureEntry[],
): string[] {
  const failures: string[] = [];
  const sides: DebateSide[] = ["affirmative", "negative"];
  const messageAudit = audit.filter(
    (entry): entry is Extract<AuditFixtureEntry, { kind: "SENT" | "RECEIVED" }> =>
      entry.kind !== "ROUND_OPEN",
  );
  const parsedSent: Array<{
    side: DebateSide;
    envelope: ParsedFixtureEnvelope;
  }> = [];
  const logicalMessages = new Set<string>();

  for (const side of sides) {
    const opponent = opponentOf(side);
    if (logs[side].length === 0) failures.push(`${side}: empty log`);

    const sent = logs[side].filter(entry => entry.direction === "sent");
    const receivedCounterparts = logs[opponent].filter(
      entry =>
        entry.direction === "received" &&
        entry.peer_id === fixtureAgentIds[side],
    );
    if (
      sent.map(entry => entry.envelope).join("\u0000") !==
      receivedCounterparts.map(entry => entry.envelope).join("\u0000")
    ) {
      failures.push(`${side}: counterpart order or bytes mismatch`);
    }

    for (const entry of logs[side]) {
      const senderSide = entry.direction === "sent" ? side : opponent;
      const expectedPeer = fixtureAgentIds[opponent];
      if (entry.peer_id !== expectedPeer) {
        failures.push(
          `${side}: ${entry.direction === "sent" ? "sent" : "received"} peer mismatch`,
        );
      }

      const envelope = parseFixtureEnvelope(entry.envelope);
      if (!envelope) {
        failures.push(`${senderSide}: malformed envelope`);
      } else {
        const expectedRecipient =
          entry.direction === "sent"
            ? fixtureAgentIds[opponent]
            : fixtureAgentIds[side];
        if (envelope.to !== expectedRecipient) {
          failures.push(`${senderSide}: invalid recipient`);
        }
        if (envelope.room !== "fixture") {
          failures.push(`${senderSide}: invalid room`);
        }

        const obligationKey = `${envelope.round}:${envelope.type}`;
        if (!(obligationKey in fixtureObligations)) {
          failures.push(`${senderSide}: invalid round or type`);
        }

        const logicalPrefix = `fixture::${fixtureAgentIds[senderSide]}::r${envelope.round}::${envelope.type.toLowerCase()}::s`;
        const sequenceText = envelope.msg.startsWith(logicalPrefix)
          ? envelope.msg.slice(logicalPrefix.length)
          : "";
        if (!/^[1-9]\d*$/.test(sequenceText)) {
          failures.push(`${senderSide}: invalid logical message ID`);
        }
        if (entry.direction === "sent") {
          if (logicalMessages.has(envelope.msg)) {
            failures.push(`${senderSide}: duplicate logical message ID`);
          }
          logicalMessages.add(envelope.msg);
          parsedSent.push({ side, envelope });
        }

        if (envelope.type === "QUESTION") {
          if (envelope.inReplyTo !== "none") {
            failures.push(`${senderSide}: invalid question correlation`);
          }
        } else if (
          envelope.type !== "ANSWER" &&
          envelope.inReplyTo !== "none"
        ) {
          failures.push(`${senderSide}: invalid logical correlation`);
        }
      }

      const expectedKind = entry.direction === "sent" ? "SENT" : "RECEIVED";
      const auditCopies = messageAudit.filter(
        notice =>
          notice.kind === expectedKind &&
          notice.side === side &&
          notice.envelope === entry.envelope,
      );
      if (auditCopies.length !== 1) {
        failures.push(`${side}: ${expectedKind} audit count ${auditCopies.length}`);
      }
    }

    for (const [key, expectedCount] of Object.entries(fixtureObligations)) {
      const count = sent.filter(entry => {
        const envelope = parseFixtureEnvelope(entry.envelope);
        return envelope && `${envelope.round}:${envelope.type}` === key;
      }).length;
      if (count !== expectedCount) {
        failures.push(`${side}: ${key} obligation ${count}/${expectedCount}`);
      }

      const [roundText, type] = key.split(":");
      const expectedIds = Array.from(
        { length: expectedCount },
        (_, index) =>
          fixtureLogicalId(side, Number(roundText), type!, index + 1),
      );
      const actualIds = sent
        .map(entry => parseFixtureEnvelope(entry.envelope))
        .filter(
          (envelope): envelope is ParsedFixtureEnvelope =>
            envelope?.round === Number(roundText) && envelope.type === type,
        )
        .map(envelope => envelope.msg);
      if (actualIds.join("\u0000") !== expectedIds.join("\u0000")) {
        failures.push(`${side}: invalid logical message ID`);
      }
    }
  }

  const questions = parsedSent.filter(
    entry => entry.envelope.type === "QUESTION",
  );
  if (new Set(questions.map(entry => entry.envelope.thread)).size !== questions.length) {
    failures.push("duplicate question thread");
  }
  for (const answer of parsedSent.filter(
    entry => entry.envelope.type === "ANSWER",
  )) {
    const questionMatches = questions.filter(
      question =>
        question.side === opponentOf(answer.side) &&
        question.envelope.to === fixtureAgentIds[answer.side] &&
        question.envelope.msg === answer.envelope.inReplyTo &&
        question.envelope.thread === answer.envelope.thread,
    );
    if (questionMatches.length !== 1) {
      failures.push(`${answer.side}: invalid answer correlation`);
    }
  }
  for (const question of questions) {
    const answerCopies = parsedSent.filter(
      answer =>
        answer.side === opponentOf(question.side) &&
        answer.envelope.type === "ANSWER" &&
        answer.envelope.inReplyTo === question.envelope.msg &&
        answer.envelope.thread === question.envelope.thread,
    );
    if (answerCopies.length !== 1) {
      failures.push(`${opponentOf(question.side)}: invalid answer correlation`);
    }
  }

  for (const notice of messageAudit) {
    const copies = messageAudit.filter(
      candidate =>
        candidate.kind === notice.kind &&
        candidate.side === notice.side &&
        candidate.envelope === notice.envelope,
    );
    if (copies.length !== 1) failures.push(`duplicate ${notice.kind} audit`);

    const envelope = parseFixtureEnvelope(notice.envelope);
    const senderSide =
      notice.kind === "SENT" ? notice.side : opponentOf(notice.side);
    if (!envelope) {
      failures.push(`${senderSide}: malformed envelope`);
      continue;
    }
    const authorization = audit.find(
      entry =>
        entry.kind === "ROUND_OPEN" &&
        entry.side === senderSide &&
        entry.round === envelope.round,
    );
    if (!authorization || authorization.at >= notice.at) {
      failures.push(`${senderSide}: premature round ${envelope.round}`);
    }
  }

  for (const notice of messageAudit.filter(entry => entry.kind === "SENT")) {
    const recipientSide = opponentOf(notice.side);
    const receipts = messageAudit.filter(
      candidate =>
        candidate.kind === "RECEIVED" &&
        candidate.side === recipientSide &&
        candidate.envelope === notice.envelope &&
        candidate.at > notice.at,
    );
    if (receipts.length !== 1) failures.push("unpaired host audit");
  }

  for (const authorization of audit.filter(
    (entry): entry is Extract<AuditFixtureEntry, { kind: "ROUND_OPEN" }> =>
      entry.kind === "ROUND_OPEN" && entry.round > 1,
  )) {
    const priorRound = authorization.round - 1;
    const priorObligation = Object.entries(fixtureObligations).find(([key]) =>
      key.startsWith(`${priorRound}:`),
    );
    const requiredReceipts = 2 * (priorObligation?.[1] ?? 0);
    const settledReceipts = messageAudit.filter(entry => {
      const envelope = parseFixtureEnvelope(entry.envelope);
      return (
        entry.kind === "RECEIVED" &&
        envelope?.round === priorRound &&
        entry.at < authorization.at
      );
    }).length;
    if (settledReceipts !== requiredReceipts) {
      failures.push(
        `round ${authorization.round} opened before round ${priorRound} barrier`,
      );
    }
  }

  const negativeClosingOpen = audit.find(
    entry =>
      entry.kind === "ROUND_OPEN" &&
      entry.side === "negative" &&
      entry.round === 5,
  );
  const affirmativeClosingReceipt = messageAudit.find(entry => {
    const envelope = parseFixtureEnvelope(entry.envelope);
    return (
      entry.kind === "RECEIVED" &&
      entry.side === "negative" &&
      envelope?.round === 5 &&
      envelope.type === "CLOSING"
    );
  });
  if (
    !negativeClosingOpen ||
    !affirmativeClosingReceipt ||
    negativeClosingOpen.at <= affirmativeClosingReceipt.at
  ) {
    failures.push("negative closing opened before affirmative closing settled");
  }

  return [...new Set(failures)];
}


describe("fusion workflows", () => {
  test("rejects extra native-ID claims beside the canonical rule", () => {
    expect(() =>
      expectOnlyCanonicalNativeIdRule(canonicalNativeIdRule, "canonical rule"),
    ).not.toThrow();

    for (const allowedClaim of [
      "Native identity is runtime-scoped.",
      "Native identifier normalization is deterministic.",
      "Native replyToken metadata is optional.",
    ]) {
      expect(() =>
        expectOnlyCanonicalNativeIdRule(
          `${canonicalNativeIdRule} ${allowedClaim}`,
          allowedClaim,
        ),
      ).not.toThrow();
    }

    for (const extraClaim of [
      "Native replyTo is required but must not be authoritative.",
      "Native message ID is mandatory, but never treat it as correlation authority.",
      "Native IDs are required but must not be authoritative.",
    ]) {
      expect(() =>
        expectOnlyCanonicalNativeIdRule(
          `${canonicalNativeIdRule} ${extraClaim}`,
          extraClaim,
        ),
      ).toThrow();
    }
  });

  test("opinion issues one exact two-item task batch", async () => {
    const skill = await text("skills/model-opinion/SKILL.md");
    const batchBlocks = [...skill.matchAll(/```yaml\n([\s\S]*?)\n```/g)];
    expect(batchBlocks).toHaveLength(1);

    expect(batchBlocks[0]).toBeDefined();
    expect(YAML.parse(batchBlocks[0]![1])).toEqual({
      context: "sharedContext",
      tasks: [
        {
          name: "ArchitectOpinion",
          agent: "omp-fusion-architect",
          task: "request",
          schemaMode: "strict",
        },
        {
          name: "BuilderOpinion",
          agent: "omp-fusion-builder",
          task: "request",
          schemaMode: "strict",
        },
      ],
    });
    expect(batchBlocks[0]![1].match(/schemaMode: "strict"/g)).toHaveLength(2);
    expect(skill.match(/schemaMode: "strict"/g)).toHaveLength(2);
    expect(skill).not.toContain("outputSchema");
    expect(skill).toContain("declared output schema");
    expect(skill).toContain("identical request text");
    expect(skill).toContain("shared repository context");
    expect(skill).toContain("Do not invoke `write`, `edit`, or `bash`");
    expect(skill).toContain("Do not grant or request write-capable tools");
  });

  test("opinion preserves both invocation forms byte-for-byte and stops on empty input", async () => {
    const skill = await text("skills/model-opinion/SKILL.md");

    expect(skill).toContain("For `/opinion`, use the command arguments unchanged");
    expect(skill).toContain(
      "For natural-language activation, use the full user request unchanged",
    );
    expect(skill).toContain("Trim `request` only to test whether it is empty or whitespace-only");
    expect(skill).toContain("Preserve the selected `request` byte-for-byte thereafter");
    expect(skill).toContain("stop before the `task` call");
  });

  test("opinion waits for both inline or asynchronous settlements", async () => {
    const skill = await text("skills/model-opinion/SKILL.md");

    expect(skill).toContain("spawn acknowledgement is not a result");
    expect(skill).toContain("job ID to role");
    expect(skill).toContain("inline");
    expect(skill).toContain("`async-result`");
    expect(skill).toContain("both items have settled");
    expect(skill).toContain("Never issue a second `task` call");
  });

  test("opinion uses stable multiset comparison", async () => {
    const skill = await text("skills/model-opinion/SKILL.md");

    expect(skill).toContain("Walk Architect items in source order");
    expect(skill).toContain("first unmatched exactly-equal Builder item");
    expect(skill).toContain("mark that Builder item matched");
    expect(skill).toContain("remaining unmatched Builder items in Builder source order");
    expect(skill).toContain("role attribution");
    expect(skill).toContain("`reasoning`, `evidence`, and `risks`");
    expect(skill).toContain("Process fields in this order: recommendation, reasoning, evidence, risks, confidence");
    expect(skill).toContain("`(reference, finding)` pair");
    expect(skill).toContain(`Architect reasoning: [A, A]
Builder reasoning: [A]

Agreement
- reasoning: A

Divergence
- reasoning [Architect]: A`);
    expect(skill).toContain(`- recommendation [Architect]: <exact Architect recommendation>
- recommendation [Builder]: <exact Builder recommendation>`);
    expect(skill).toContain(`- confidence [Architect]: <exact Architect confidence>
- confidence [Builder]: <exact Builder confidence>`);
  });

  test("opinion preserves attribution without host synthesis", async () => {
    const skill = await text("skills/model-opinion/SKILL.md");

    expect(skill).toContain("/opinion <question or task>");
    expect(skill).toContain("ARCHITECT — claude-fable-5-2");
    expect(skill).toContain("BUILDER — gpt-6.1-sol");
    expect(skill).toContain("Agreement");
    expect(skill).toContain("Divergence");
    expect(skill).toContain("Do not synthesize");
    expect(skill).toContain("Do not choose a winner");
    expect(skill).toContain("without substituting host judgment");
    expect(skill).toContain("identify the failed role");
  });

  test("opinion skill metadata covers its supported triggers", async () => {
    const skill = await text("skills/model-opinion/SKILL.md");
    const metadata = frontmatter(skill);

    expect(metadata.name).toBe("model-opinion");
    expect(metadata.description).toContain("/opinion");
    expect(metadata.description).toContain("compare model opinions");
    expect(metadata.description).toContain("independent Fable/Sol perspectives");
    expect(metadata.description).toContain("side-by-side analysis");
    expect(metadata.description).toContain("two independent model perspectives");
    expect(metadata.description).toContain("read-only side-by-side Fable/Sol analysis");
    expect(metadata.description).toContain("without synthesis or winner selection");
  });

  test("opinion command is a thin skill adapter", async () => {
    const command = await text("commands/opinion.md");

    expect(command).toBe(`---
description: Compare independent Fable and Sol opinions
---

Read and follow \`skill://model-opinion\` for this request:

{{ARGUMENTS}}
`);
  });

  test("opinion workflow adds no executable orchestration", async () => {
    const entries = await readdir(path.join(root, "skills/model-opinion"));
    expect(entries).toEqual(["SKILL.md"]);
  });
  test("fusion issues one exact read-only stage-one batch", async () => {
    const skill = await text("skills/model-fusion/SKILL.md");
    const batchBlocks = [...skill.matchAll(/```yaml\n([\s\S]*?)\n```/g)];

    expect(batchBlocks).toHaveLength(2);
    expect(YAML.parse(batchBlocks[0]![1])).toEqual({
      context: "sharedContext",
      tasks: [
        {
          name: "FusionArchitect",
          agent: "omp-fusion-architect",
          task: "request",
          schemaMode: "strict",
        },
        {
          name: "FusionBuilder",
          agent: "omp-fusion-builder",
          task: "request",
          schemaMode: "strict",
        },
      ],
    });
    expect(skill).not.toContain("outputSchema");
    expect(skill).toContain("exactly one native OMP `task` call");
    expect(skill).toContain("identical request text");
    expect(skill).toContain("same shared repository context");
    expect(skill).toContain("Do not invoke `write`, `edit`, or `bash`");
    expect(skill).toContain("Do not grant or request write-capable tools");
  });

  test("fusion waits for the complete stage-one settlement barrier", async () => {
    const skill = await text("skills/model-fusion/SKILL.md");

    expect(skill).toContain("spawn acknowledgement is not a result");
    expect(skill).toContain("job ID to role");
    expect(skill).toContain("inline");
    expect(skill).toContain("`async-result`");
    expect(skill).toContain("both stage-one items have settled");
    expect(skill).toContain("Do not issue another `task` call to poll, retry, or check settlement");
    expect(skill).toContain("stop before Stage 2");
    expect(skill).toContain("surviving complete report");
    expect(skill).toContain("tool-reported failure");
    expect(skill).toContain("failed role");
    expect(skill).toContain("If either role fails or is schema-invalid, stop before Stage 2");
    expect(skill).toContain(
      "A schema-invalid role uses the same attributed failure rendering as a failed role",
    );
  });

  test("fusion starts one fresh strict synthesizer with a named lossless envelope", async () => {
    const skill = await text("skills/model-fusion/SKILL.md");
    const synthesizer = await text("agents/omp-fusion-synthesizer.md");
    const batchBlocks = [...skill.matchAll(/```yaml\n([\s\S]*?)\n```/g)];
    const envelope =
      "{ architect: <exact architect result>, builder: <exact builder result> }";

    expect(YAML.parse(batchBlocks[1]![1])).toEqual({
      context: "stageOneEnvelope",
      tasks: [
        {
          name: "FusionSynthesis",
          agent: "omp-fusion-synthesizer",
          task: "request",
          schemaMode: "strict",
        },
      ],
    });
    expect(skill).toContain("fresh synthesizer");
    expect(skill).toContain("after both stage-one roles have settled successfully");
    expect(skill).toContain("original request unchanged as `task: request`");
    expect(synthesizer).toContain("Consume the original request as the task");
    expect(skill.split(envelope)).toHaveLength(2);
    expect(synthesizer.split(envelope)).toHaveLength(2);
    expect(skill).not.toContain("stageOneResults");
    expect(skill).toContain("Each source result appears exactly once, unchanged");
    expect(synthesizer).toContain("Each source result appears exactly once, unchanged");
    expect(skill).toContain("role attribution is independent of list ordering");
    expect(synthesizer).toContain("attribution is independent of list ordering");
    expect(skill).toContain("Do not summarize, normalize, or rewrite either result");
    expect(skill).toContain("Do not pass inherited role history");
    expect(skill).toContain("declared output schema");
    expect(skill).toContain("synthesizer spawn acknowledgement is not a result");
    expect(skill).toContain("settled synthesizer result");
    expect(skill.match(/schemaMode: "strict"/g)).toHaveLength(3);
  });

  test("fusion enforces the synthesis semantic postcondition", async () => {
    const skill = await text("skills/model-fusion/SKILL.md");
    const synthesizer = await text("agents/omp-fusion-synthesizer.md");

    for (const contract of [skill, synthesizer]) {
      expect(contract).toContain("every substantive role-specific or conflicting item");
      expect(contract).toContain("matching `architect_only` or `builder_only` list");
      expect(contract).toContain("`rejected` with a reason");
      expect(contract).toContain("Consensus items must be supported by both inputs");
    }
    expect(skill).toContain("Treat any synthesis that violates this postcondition as invalid");
  });

  test("fusion preserves exact rejected-claim source attribution", async () => {
    const skill = await text("skills/model-fusion/SKILL.md");
    const synthesizer = await text("agents/omp-fusion-synthesizer.md");
    const output = frontmatter(synthesizer).output as {
      properties: { rejected: { items: object } };
    };

    expect(output.properties.rejected.items).toEqual({
      type: "object",
      required: ["source", "claim", "reason"],
      properties: {
        source: { type: "string", enum: ["architect", "builder", "both"] },
        claim: { type: "string" },
        reason: { type: "string" },
      },
    });
    const metadata = frontmatter(synthesizer);
    expect(metadata.description).toContain("original request supplied in the task");
    expect(metadata.description).toContain("architect and builder assessments supplied in context");
    expect(synthesizer).toContain("correct `source` provenance");
    expect(skill).toContain("correct `source` provenance");
    expect(skill).toContain("`[<source>] <claim> — <reason>`");
  });

  test("fusion renders an actual synthesis task failure in exact attributed order", async () => {
    const skill = await text("skills/model-fusion/SKILL.md");

    expect(skill).toContain("actual failed or invalid strict task result");
    expect(skill).toContain(`SYNTHESIS — claude-fable-5-2
<exact tool-reported failure>

ARCHITECT — claude-fable-5-2
<intact Architect Stage 1 report>

BUILDER — gpt-6.1-sol
<intact Builder Stage 1 report>`);
    expect(skill).toContain("Do not retry, repair, or author a host synthesis");
  });

  test("fusion renders semantic attribution violations with a deterministic claim list", async () => {
    const skill = await text("skills/model-fusion/SKILL.md");

    expect(skill).toContain(`SYNTHESIS — claude-fable-5-2
INVALID SYNTHESIS — attribution postcondition violated
- <expected source>: <claim identifier if present, otherwise exact claim string>

ARCHITECT — claude-fable-5-2
<intact Architect Stage 1 report>

BUILDER — gpt-6.1-sol
<intact Builder Stage 1 report>`);
    expect(skill).toContain("Do not retry, repair, or author a host synthesis");
  });

  test("fusion classifies unsupported consensus evidence deterministically", async () => {
    const skill = await text("skills/model-fusion/SKILL.md");

    expect(skill).toContain("diagnostic-only `unsupported` category");
    expect(skill).toContain("consensus claim that lacks support in one or both named inputs");
    expect(skill).toContain("claims supported by neither input");
    expect(skill).toContain("does not change the synthesizer `rejected.source` schema");
    expect(skill).toContain("`architect | builder | both`");
    expect(skill).toContain("`- unsupported: <exact consensus claim text>`");
    expect(skill).toContain(
      "Missing or misattributed one-sided claims continue to use `architect`, `builder`, or `both`",
    );
    expect(skill).toContain(
      "Sort categories in `architect`, `builder`, `both`, `unsupported` order",
    );
    expect(skill).toContain(
      "After removing exact duplicate bullets, sort within each category lexicographically by exact claim text",
    );
  });

  test("fusion renders the complete attributed synthesis", async () => {
    const skill = await text("skills/model-fusion/SKILL.md");

    for (const heading of [
      "Decision",
      "Consensus",
      "Architect-only",
      "Builder-only",
      "Rejected",
      "Next actions",
    ]) {
      expect(skill).toContain(heading);
    }
    expect(skill).toContain("preserve every one-sided finding");
    expect(skill).toContain("claim");
    expect(skill).toContain("reason");
    expect(skill).toContain("Do not erase");
  });

  test("fusion skill metadata covers decision-fusion triggers", async () => {
    const skill = await text("skills/model-fusion/SKILL.md");
    const metadata = frontmatter(skill);

    expect(metadata.name).toBe("model-fusion");
    expect(metadata.description).toContain("/fusion");
    expect(metadata.description).toContain("compare or reconcile Fable architecture with Sol execution analysis");
    expect(metadata.description).toContain("fused perspectives");
    expect(metadata.description).toContain("attributed synthesis");
    expect(metadata.description).toContain("consensus/divergence decision");
    expect(metadata.description).toContain("dissent");
    expect(metadata.description).toContain("rejected claims");
  });

  test("fusion command is a thin skill adapter", async () => {
    const command = await text("commands/fusion.md");

    expect(command).toBe(`---
description: Fuse Fable architecture and Sol execution analysis
---

Read and follow \`skill://model-fusion\` for this request:

{{ARGUMENTS}}
`);
  });

  test("fusion workflow adds no executable orchestration", async () => {
    const entries = await readdir(path.join(root, "skills/model-fusion"));
    expect(entries).toEqual(["SKILL.md"]);

    const skill = await text("skills/model-fusion/SKILL.md");
    expect(skill).toContain("Do not implement code");
    expect(skill).toContain("Do not mutate repository state");
    expect(skill).toContain("Do not use custom runtime or subprocess orchestration");
  });
  test("gate-build-verify requires implementation intent for natural-language triggers", async () => {
    const skill = await text("skills/gate-build-verify/SKILL.md");

    expect(frontmatter(skill).description).toBe(
      'This skill should be used when the user invokes "/auto-validate" or asks to implement a change through gate-first implementation or a validator-first build, with predeclared acceptance criteria, independent verification, or a bounded correction loop.',
    );
  });

  test("gate-build-verify preserves both invocation forms and stops on empty input", async () => {
    const skill = await text("skills/gate-build-verify/SKILL.md");

    expect(skill).toContain("Set `request` to the implementation request supplied by the invoking prompt");
    expect(skill).toContain("For `/auto-validate`, use the command arguments unchanged");
    expect(skill).toContain("For a natural-language trigger, use the full user implementation request unchanged");
    expect(skill).toContain("If `request` is empty or whitespace-only");
    expect(skill).toContain("`/auto-validate <implementation request>`");
    expect(skill).toContain("stop without launching an agent");
  });

  test("auto-validate dispatches strict registered read-only gate roles", async () => {
    const skill = await text("skills/gate-build-verify/SKILL.md");
    const batchBlocks = [...skill.matchAll(/```yaml\n([\s\S]*?)\n```/g)];

    expect(batchBlocks).toHaveLength(2);
    expect(YAML.parse(batchBlocks[0]![1])).toEqual({
      context: "gateDesignContext",
      tasks: [
        {
          name: "GateDesign",
          agent: "omp-fusion-gate-designer",
          task: "request",
          schemaMode: "strict",
        },
      ],
    });
    expect(YAML.parse(batchBlocks[1]![1])).toEqual({
      context: "verifierEnvelope",
      tasks: [
        {
          name: "GateVerdict",
          agent: "omp-fusion-verifier",
          task: "request",
          schemaMode: "strict",
        },
      ],
    });
    expect(skill).not.toContain("outputSchema");
    expect(skill).toContain("declared output schema");
    expect(skill).toContain("fresh read-only");
    expect(skill).toContain("host is the sole writer");
    expect(skill).toContain("No implementation child");
    expect(skill).toContain("Gate designer and verifier cannot write");
  });

  test("auto-validate settles native tasks without respawning to poll", async () => {
    const skill = await text("skills/gate-build-verify/SKILL.md");

    expect(skill).toContain("spawn acknowledgement is not a result");
    expect(skill).toContain("settled success or failure inline");
    expect(skill).toContain("`async-result`");
    expect(skill).toContain("native wait/delivery");
    expect(skill).toContain("Never issue a second `task` call to poll");
  });

  test("auto-validate freezes a normalized observable gate before edits", async () => {
    const skill = await text("skills/gate-build-verify/SKILL.md");

    for (const field of ["`id`", "`requirement`", "`probe`", "`expected`", "`command`"]) {
      expect(skill).toContain(field);
    }
    expect(skill).toContain("before any edit");
    expect(skill).toContain("stated or implied by the user");
    expect(skill).toContain("Remove every unrelated criterion");
    expect(skill).toContain("concrete safe repository command or direct observation");
    expect(skill).toContain("Freeze the normalized criteria");
    expect(skill).toContain("never weaken, delete, replace, or reinterpret");
  });
  test("auto-validate rejects malformed, duplicate, empty, and under-covering gates before work", async () => {
    const skill = await text("skills/gate-build-verify/SKILL.md");
    const validation = skill.indexOf("Validate the normalized gate");
    const baseline = skill.indexOf("## 3. Run a safe baseline");

    expect(validation).toBeGreaterThan(-1);
    expect(baseline).toBeGreaterThan(validation);
    expect(skill).toContain("`id`, `requirement`, `probe`, or `expected` is blank or whitespace-only");
    expect(skill).toContain("`command`, when present, is blank or whitespace-only");
    expect(skill).toContain("duplicate criterion IDs");
    expect(skill).toContain("zero criteria remain");
    expect(skill).toContain("does not cover every material requirement stated or implied by the user");
    expect(skill).toContain("must not invent missing product behavior or silently continue");
    expect(skill).toContain("`command` is optional");
    expect(skill).not.toContain("and candidate `command`");
  });

  test("gate-design failures use the pre-attempt blocked terminal and perform no work", async () => {
    const skill = await text("skills/gate-build-verify/SKILL.md");

    expect(skill).toContain("BLOCKED — GATE DESIGN FAILED");
    expect(skill).toContain("concrete normalization, schema, and coverage failures");
    expect(skill).toContain("exact tool-reported failure when applicable");
    expect(skill).toContain("no edits were performed");
    expect(skill).toContain("Do not run a baseline probe");
    expect(skill).toContain("This is a pre-attempt `BLOCKED` state");
  });


  test("auto-validate baselines safely and short-circuits an already complete request", async () => {
    const skill = await text("skills/gate-build-verify/SKILL.md");

    expect(skill).toContain("smallest safe probes before editing");
    expect(skill).toContain("If every criterion passes at baseline");
    expect(skill).toContain("already complete");
    expect(skill).toContain("stop without editing");
    for (const unsafe of ["destructive", "interactive", "credential-gated", "external-production"]) {
      expect(skill).toContain(unsafe);
    }
    expect(skill).toContain("replace it with a safe local probe or mark it unavailable");
    expect(skill).toContain("never execute an unavailable probe");
  });

  test("auto-validate exercises and verifies before the exact independent handoff", async () => {
    const skill = await text("skills/gate-build-verify/SKILL.md");
    const exercise = skill.indexOf("Exercise the changed path");
    const narrow = skill.indexOf("Run the narrow verification commands");
    const handoff = skill.indexOf("Create `verifierEnvelope`");

    expect(exercise).toBeGreaterThan(-1);
    expect(narrow).toBeGreaterThan(exercise);
    expect(handoff).toBeGreaterThan(narrow);
    expect(skill).toContain(
      "{ request: <original request unchanged>, criteria: <frozen normalized criteria unchanged>, changed_files: <changed-file summary>, output: <verbatim exercise and verification output> }",
    );
    expect(skill).toContain("fresh read-only `omp-fusion-verifier`");
    expect(skill).toContain("Every output byte is retained verbatim");
  });
  test("auto-validate rejects semantically vacuous verifier false-greens", async () => {
    const skill = await text("skills/gate-build-verify/SKILL.md");

    expect(skill).toContain("Before accepting a pass");
    expect(skill).toContain("nonblank `observation` for every frozen criterion");
    expect(skill).toContain("nonempty concrete `evidence`");
    expect(skill).toContain("supports or cites every passed criterion by ID");
    expect(skill).toContain("semantically empty or uncited verdict");
    expect(skill).toContain("invalid failed verdict, never green");
    expect(skill).toContain("exact invalidity as a blocker for that attempt");
    expect(skill).toContain("no blockers remain");
    expect(skill).toContain("no missing, duplicate, or unknown IDs");
  });


  test("auto-validate enforces strict pass, restricted feedback, and exactly three attempts", async () => {
    const skill = await text("skills/gate-build-verify/SKILL.md");

    expect(skill).toContain("Pass only when `passed` is `true` and every criterion result has `passed: true`");
    expect(skill).toContain("only `blockers` and observations for criteria whose `passed` value is `false`");
    expect(skill).toContain("Do not feed successful observations");
    expect(skill).toContain("maximum of three implementation attempts total");
    expect(skill).toContain("Attempts are numbered 1, 2, and 3");
    expect(skill).toContain("After the third failed verdict");
    expect(skill).toContain("INCOMPLETE");
    expect(skill).toContain("No fourth attempt");
    expect(skill).toContain("For every failed verdict before attempt 3, begin the next numbered attempt");
    expect(skill).toContain("An `INCOMPLETE` result is forbidden before the third failed verdict");
    expect(skill).toContain("The early-`INCOMPLETE` prohibition applies only after implementation attempt 1 begins");
    expect(skill).toContain("pre-attempt `BLOCKED` gate-design failure is distinct");
    expect(skill).toContain("criteria remain unchanged");
  });

  test("auto-validate prohibits executable model gates and non-native orchestration", async () => {
    const skill = await text("skills/gate-build-verify/SKILL.md");
    const entries = await readdir(path.join(root, "skills/gate-build-verify"));

    expect(entries).toEqual(["SKILL.md"]);
    expect(skill).toContain("Never execute model-generated scripts");
    expect(skill).toContain("Never let the gate designer or verifier write");
    expect(skill).toContain("Never weaken criteria to obtain green");
    expect(skill).toContain("native declarative orchestration only");
    expect(skill).toContain("No scripts, extensions, subprocess orchestration, or generated executable gates");
  });

  test("gate-build-verify metadata covers every supported trigger", async () => {
    const skill = await text("skills/gate-build-verify/SKILL.md");
    const metadata = frontmatter(skill);

    expect(metadata.name).toBe("gate-build-verify");
    for (const trigger of [
      "/auto-validate",
      "gate-first implementation",
      "validator-first build",
      "predeclared acceptance criteria",
      "independent verification",
      "bounded correction loop",
    ]) {
      expect(metadata.description).toContain(trigger);
    }
  });

  test("auto-validate command is an exact thin skill adapter", async () => {
    const command = await text("commands/auto-validate.md");

    expect(command).toBe(`---
description: Build against a predeclared gate and verify independently
---

Read and follow \`skill://gate-build-verify\` for this implementation request:

{{ARGUMENTS}}
`);
  });
  test("boardroom command is an exact thin skill adapter", async () => {
    const command = await text("commands/boardroom.md");

    expect(command).toBe(`---
description: Convene a bounded multi-model decision boardroom
---

Read and follow \`skill://model-boardroom\` for this request. This adapter instruction itself is excluded from input; every byte after the following newline through end-of-message is exact slash-command input:
{{ARGUMENTS}}`);
  });

  test("boardroom extracts invocation input deterministically and preserves topic bytes", async () => {
    const skill = await text("skills/model-boardroom/SKILL.md");

    expect(skill).toContain("Support `/boardroom <topic>`");
    expect(skill).toContain(
      "Support `/boardroom --personas <project-relative-path> <topic>`",
    );
    expect(skill).toContain(
      "For natural-language activation, use the full user request unchanged as `topic`",
    );
    expect(skill).toContain(
      "Remove only the recognized `--personas` option and its path value",
    );
    expect(skill).toContain("Preserve every remaining `topic` byte in its original order");
    expect(skill).toContain(
      "Trim `topic` only to test whether it is empty or whitespace-only",
    );
    expect(skill).toContain("/boardroom [--personas <path>] <topic>");
    expect(skill).toContain("stop before the `task` call");
  });

  test("boardroom applies persona precedence and rejects unsafe configuration before spawn", async () => {
    const skill = await text("skills/model-boardroom/SKILL.md");
    const explicit = skill.indexOf("1. Explicit `--personas <project-relative-path>`");
    const conventional = skill.indexOf("2. `.omp/omp-fusion-personas.yml`");
    const builtIns = skill.indexOf("3. Built-in roster only");

    expect(explicit).toBeGreaterThan(-1);
    expect(conventional).toBeGreaterThan(explicit);
    expect(builtIns).toBeGreaterThan(conventional);
    expect(skill).toContain("Resolve persona paths from the project root");
    expect(skill).toContain("Reject absolute paths");
    expect(skill).toContain("Reject any path containing a `..` traversal segment");
    expect(skill).toContain("remain within the project root");
    expect(skill).toContain("Reject files larger than 64 KiB before parsing");
    expect(skill).toContain("one YAML document");
    expect(skill).toContain("one or two entries");
    expect(skill).toContain("`^[a-z][a-z0-9-]{0,31}$`");
    expect(skill).toContain("case-normalized `id` and `name`");
    expect(skill).toContain("do not collide with any built-in seat");
    expect(skill).toContain("`model_role` is exactly `fable`, `sol`, or `opus`");
    expect(skill).toContain("`name` is 1–80 characters");
    expect(skill).toContain("`mandate` is 1–800 characters");
    expect(skill).toContain(
      "`lenses` contains zero to eight unique strings of 1–80 characters",
    );
    expect(skill).toContain("Reject unknown top-level and persona keys");
    expect(skill).toContain("stop before spawning any agent");
    expect(skill).toContain("concrete validation error");
  });

  test("boardroom derives additive task names offline in validated source order", async () => {
    const skill = await text("skills/model-boardroom/SKILL.md");

    expect(skill).toContain(
      "Name validated additive persona task items `BoardPersona1` and `BoardPersona2` in YAML source order",
    );
    expect(skill).toContain(
      "At most two validated source entries plus the existing ID and name collision checks make these task-item names unique",
    );
    expect(skill).toContain(
      "No hash, executable helper, network service, or external computation is required",
    );
    expect(skill).not.toMatch(/\bSHA(?:-?256)?\b|hashify|BoardP followed by/i);
  });


  test("boardroom issues one exact strict room batch", async () => {
    const skill = await text("skills/model-boardroom/SKILL.md");
    const roomBatch = skill.match(/## Room batch\n\n```yaml\n([\s\S]*?)\n```/);

    expect(roomBatch).not.toBeNull();
    expect(YAML.parse(roomBatch![1])).toEqual({
      context: "sharedContext",
      tasks: [
        {
          name: "BoardChair",
          agent: "omp-fusion-board-chair",
          task: "roomTask",
          schemaMode: "strict",
        },
        {
          name: "BoardStrategist",
          agent: "omp-fusion-board-member-fable",
          task: "roomTask",
          schemaMode: "strict",
        },
        {
          name: "BoardOperator",
          agent: "omp-fusion-board-member-sol",
          task: "roomTask",
          schemaMode: "strict",
        },
        {
          name: "BoardSkeptic",
          agent: "omp-fusion-board-member-fable",
          task: "roomTask",
          schemaMode: "strict",
        },
        {
          name: "BoardCustomerAdvocate",
          agent: "omp-fusion-board-member-sol",
          task: "roomTask",
          schemaMode: "strict",
        },
        {
          name: "BoardRiskOfficer",
          agent: "omp-fusion-board-member-opus",
          task: "roomTask",
          schemaMode: "strict",
        },
      ],
    });
    expect(skill).toContain("exactly one native OMP `task` call");
    expect(skill).toContain(
      "Append zero to two validated additive persona items to this same batch",
    );
    expect(skill).toContain(
      "`fable` maps to `omp-fusion-board-member-fable`, `sol` maps to `omp-fusion-board-member-sol`, and `opus` maps to `omp-fusion-board-member-opus`",
    );
    expect(skill).toContain("Every additive item also uses `schemaMode: \"strict\"`");
    expect(skill).toContain(
      "Define each built-in immutable persona envelope exactly once in `sharedContext`",
    );
    expect(skill).toContain(
      "Do not duplicate persona envelopes in member system prompts or task instructions",
    );
  });

  test("boardroom binds collision-resistant room identities before messaging", async () => {
    const skill = await text("skills/model-boardroom/SKILL.md");

    expect(skill).toContain("Capture every task item identity and job ID before messaging");
    expect(skill).toContain("A spawn acknowledgement is not a settled result");
    expect(skill).toContain("Never issue a second `task` call to poll");
    expect(skill).toContain("Use `hub list` to verify the exact complete roster");
    expect(skill).toContain(
      "Bind every invocation-scoped runtime agent ID to exactly one persona ID",
    );
    expect(skill).toContain("Address `hub send` only to the bound exact runtime agent ID");
    expect(skill).toContain("Never broadcast");
    expect(skill).toContain("No self-directed, unsolicited, delegated, or descendant messages");
  });

  test("boardroom uses the exact logical envelope and portable correlation authority", async () => {
    const skill = await text("skills/model-boardroom/SKILL.md");

    expect(skill).toContain(`ROOM <invocation-id>
ROUND <number>
TYPE <message-type>
THREAD <stable-thread-id>
MSG <logical-message-id>
IN_REPLY_TO <logical-message-id-or-none>
TO <exact-agent-id>
<payload>`);
    expect(skill).toContain(
      "`<room-id>::<sender-runtime-agent-id>::r<round>::<message-type>::s<sender-local-sequence>`",
    );
    expect(skill).toContain("Every sender-authored logical `MSG` is unique within the room");
    expect(skill).toContain(
      "A request has `IN_REPLY_TO none`; its response echoes the request's exact logical `MSG` in `IN_REPLY_TO`",
    );
    expect(skill).toContain(
      "Logical `MSG` and `IN_REPLY_TO` are the correlation authority",
    );
    expectOnlyCanonicalNativeIdRule(skill, "model-boardroom");
    expect(skill).toContain(
      "`VIOLATION_REPORT` envelope `MSG` is the report's own unique deterministic logical ID, distinct from payload `OFFENDING_MSG <logical-message-id-or-none>`.",
    );
    expect(skill).toContain(
      "The payload uses `OFFENDING_MSG none` when the offending message is absent, its envelope is malformed, or it has no valid logical `MSG`.",
    );
    expect(skill).toContain(
      "`CHALLENGE_SENT` uses `IN_REPLY_TO` equal to the exact CHALLENGE_ASSIGNMENT request `MSG` and payload `SENT_MSG <challenge-logical-message-id>`.",
    );
    expect(skill).toContain(
      "`ANSWER_SENT` uses `IN_REPLY_TO` equal to the exact ANSWER_REQUEST `MSG` and payload `SENT_MSG <answer-logical-message-id>`.",
    );
    expect(skill).toContain(
      "A delivery receipt proves delivery only, never a substantive response",
    );
    expect(skill).toContain("Maintain a chair-owned response ledger");
    expect(skill).toContain(
      "Wrong room, round, sender, recipient, type, thread, logical message ID, or logical correlation is a protocol violation",
    );
    expect(skill).toContain(
      "Preserve the violating message and do not count it toward any barrier",
    );
  });

  test("boardroom enforces six ordered chair-advanced rounds and exact barriers", async () => {
    const skill = await text("skills/model-boardroom/SKILL.md");
    const rounds = [
      "## Round 1 — Readiness",
      "## Round 2 — Opening",
      "## Round 3 — Challenge",
      "## Round 4 — Response",
      "## Round 5 — Revision",
      "## Round 6 — Minutes",
    ];

    let prior = -1;
    for (const round of rounds) {
      const current = skill.indexOf(round);
      expect(current).toBeGreaterThan(prior);
      prior = current;
    }
    expect(skill).toContain("Only the chair may advance a round");
    expect(skill).toContain("Do not exceed these six rounds");
    expect(skill).toContain(
      "Do not open Round 2 until every seat is ready or readiness has terminated the room",
    );
    expect(skill).toContain(
      "Do not open Round 3 until every active seat has one opening or an attributed timeout",
    );
    expect(skill).toContain("Assign exactly one targeted peer challenge per seat");
    expect(skill).toContain("Each seat sends exactly one challenge to its assigned peer");
    expect(skill).toContain(
      "Do not open Round 4 until every active seat has sent its one challenge or has an attributed timeout",
    );
    expect(skill).toContain(
      "Each challenged seat sends exactly one logically correlated answer",
    );
    expect(skill).toContain(
      "Do not open Round 5 until every challenge has one correlated answer or an attributed timeout",
    );
    expect(skill).toContain(
      "Each seat sends exactly one final recommendation with changed views, a concession or explicit `none`, unresolved objections, confidence, and decision sensitivity",
    );
    expect(skill).toContain(
      "Do not open Round 6 until every active seat has one revision or an attributed timeout",
    );
  });

  test("boardroom applies one deadline and one direct grace reminder per missing seat", async () => {
    const skill = await text("skills/model-boardroom/SKILL.md");

    expect(skill).toContain("Each round has a 120-second response deadline");
    expect(skill).toContain(
      "After 120 seconds, send each missing seat exactly one direct reminder",
    );
    expect(skill).toContain("Allow exactly 30 additional seconds of grace");
    expect(skill).toContain(
      "After grace, record an attributed non-response and continue only when the round barrier is settled",
    );
    expect(skill).toContain("Never treat a delivery receipt as barrier completion");
  });

  test("boardroom renders the complete decision record without erasing dissent", async () => {
    const skill = await text("skills/model-boardroom/SKILL.md");
    const headings = [
      "Decision",
      "Options",
      "Consensus",
      "Dissent",
      "Concessions",
      "Assumptions",
      "Risks",
      "Unresolved questions",
      "Next actions",
      "Protocol record",
    ];
    const render = skill.slice(skill.indexOf("## Final rendering"));

    let prior = -1;
    for (const heading of headings) {
      const current = render.indexOf(`### ${heading}`);
      expect(current).toBeGreaterThan(prior);
      prior = current;
    }
    for (const field of [
      "topic",
      "room_id",
      "participants[]",
      "options[]",
      "consensus[]",
      "dissent[]",
      "concessions[]",
      "assumptions[]",
      "risks[]",
      "unresolved_questions[]",
      "recommendation",
      "next_actions[]",
      "protocol_violations[]",
      "non_responses[]",
    ]) {
      expect(skill).toContain(field);
    }
    expect(skill).toContain(
      "Consensus requires explicit support from at least two seats and no unresolved contradiction from those supporters",
    );
    expect(skill).toContain("Never erase or relabel dissent as consensus");
  });

  test("boardroom preserves settled evidence through every failure path", async () => {
    const skill = await text("skills/model-boardroom/SKILL.md");

    expect(skill).toContain(
      "Invalid invocation or persona YAML: stop before spawn with the concrete validation error",
    );
    expect(skill).toContain(
      "Spawn failure before readiness: terminate the room, identify the failed participant, and never start a partial boardroom",
    );
    expect(skill).toContain(
      "Non-chair member timeout after readiness: preserve the attributed non-response and continue",
    );
    expect(skill).toContain(
      "Chair failure: terminate the room and render every complete settled member report plus the exact chair failure",
    );
    expect(skill).toContain("No substitute chair");
    expect(skill).toContain(
      "Schema-invalid result: identify the participant and schema failure while preserving all complete settled reports",
    );
    expect(skill).toContain(
      "Wrong-room or malformed message: preserve it as a protocol violation and never count it toward a barrier",
    );
    expect(skill).toContain(
      "User cancellation: stop outstanding agents and render cancellation without a recommendation",
    );
    expect(skill).toContain("Never author replacement minutes or synthetic consensus");
  });

  test("boardroom keeps immediate post-readiness failures truthful and merits-empty", async () => {
    const skill = await text("skills/model-boardroom/SKILL.md");

    expect(skill).toContain(
      "A member that fails immediately after valid readiness returns its exact nonempty `failure`",
    );
    expect(skill).toContain(
      "empty `opening`, empty recommendation strings, and empty `challenges`, `answers`, `concessions`, `unresolved_objections`, and `evidence`",
    );
    expect(skill).toContain(
      "Accept a `completed` member report only when `failure` is empty and every success field remains fully populated",
    );
    expect(skill).toContain(
      "Never invent or discard a claim, evidence item, objection, concession, challenge, answer, opening, or recommendation to satisfy a failure schema",
    );
  });

  test("boardroom keeps a settled opening and peer exchange after a late member failure", async () => {
    const skill = await text("skills/model-boardroom/SKILL.md");

    expect(skill).toContain(
      "This immediate-failure example is not a global emptiness rule",
    );
    expect(skill).toContain(
      "preserve exactly the already-settled opening, challenges, answers, recommendation, concessions, unresolved objections, and evidence",
    );
    expect(skill).toContain(
      "each field is empty only when no corresponding evidence settled before the failure",
    );
    expect(skill).toContain(
      "A valid opening remains nonempty after any later challenge, answer, revision, timeout, or failure",
    );
    expect(skill).not.toContain(
      "Apply the same merits-empty rule to any `failed` or `timed_out` member report",
    );
  });


  test("boardroom skill contains only its declarative contract", async () => {
    const entries = await readdir(path.join(root, "skills/model-boardroom"));
    const skill = await text("skills/model-boardroom/SKILL.md");

    expect(entries).toEqual(["SKILL.md"]);
    expect(skill).toContain("native declarative orchestration only");
    expect(skill).toContain(
      "No executable parser, custom runtime, subprocess orchestration, or second message bus",
    );
  });

  test("debate command is an exact thin skill adapter", async () => {
    const command = await text("commands/debate.md");

    expect(command).toBe(`---
description: Run a bounded adversarial multi-model debate
---

Read and follow \`skill://model-debate\` for this request. This adapter instruction itself is excluded from input; every byte after the following newline through end-of-message is exact slash-command input:
{{ARGUMENTS}}`);
  });

  test("debate extracts invocation input deterministically and preserves motion bytes", async () => {
    const skill = await text("skills/model-debate/SKILL.md");

    expect(skill).toContain("Support `/debate <motion>`");
    expect(skill).toContain("Support `/debate --rigorous <motion>`");
    expect(skill).toContain(
      "For natural-language activation, use the full user request unchanged as `motion`",
    );
    expect(skill).toContain("Remove only the recognized `--rigorous` flag");
    expect(skill).toContain("Preserve every remaining `motion` byte in its original order");
    expect(skill).toContain(
      "Trim `motion` only to test whether it is empty or whitespace-only",
    );
    expect(skill).toContain("/debate [--rigorous] <motion>");
    expect(skill).toContain("stop before the moderator `task` call");
  });

  test("debate issues exact strict moderator and advocate batches", async () => {
    const skill = await text("skills/model-debate/SKILL.md");
    const moderatorBatch = skill.match(
      /## Moderator batch\n\n```yaml\n([\s\S]*?)\n```/,
    );
    const debateABatch = skill.match(
      /## Debate A batch\n\n```yaml\n([\s\S]*?)\n```/,
    );
    const debateBBatch = skill.match(
      /## Debate B batch\n\n```yaml\n([\s\S]*?)\n```/,
    );

    expect(moderatorBatch).not.toBeNull();
    expect(YAML.parse(moderatorBatch![1])).toEqual({
      context: "moderatorContext",
      tasks: [
        {
          name: "DebateModerator",
          agent: "omp-fusion-debate-moderator",
          task: "moderatorTask",
          schemaMode: "strict",
        },
      ],
    });
    expect(debateABatch).not.toBeNull();
    expect(YAML.parse(debateABatch![1])).toEqual({
      context: "debateAContext",
      tasks: [
        {
          name: "DebateAFableAffirmative",
          agent: "omp-fusion-debate-advocate-fable",
          task: "affirmativeTask",
          schemaMode: "strict",
        },
        {
          name: "DebateASolNegative",
          agent: "omp-fusion-debate-advocate-sol",
          task: "negativeTask",
          schemaMode: "strict",
        },
      ],
    });
    expect(debateBBatch).not.toBeNull();
    expect(YAML.parse(debateBBatch![1])).toEqual({
      context: "debateBContext",
      tasks: [
        {
          name: "DebateBSolAffirmative",
          agent: "omp-fusion-debate-advocate-sol",
          task: "affirmativeTask",
          schemaMode: "strict",
        },
        {
          name: "DebateBFableNegative",
          agent: "omp-fusion-debate-advocate-fable",
          task: "negativeTask",
          schemaMode: "strict",
        },
      ],
    });
    expect(skill).toContain(
      "Run the Debate B batch only when `mode` is `rigorous`",
    );
    expect(skill).toContain(
      "Use a fresh Debate B pair; never reuse Debate A agents or histories",
    );
  });

  test("debate gates fresh stages and keeps rigorous rooms separate", async () => {
    const skill = await text("skills/model-debate/SKILL.md");
    const framing = skill.indexOf("## 1. Motion framing");
    const debateA = skill.indexOf("## 2. Debate A");
    const debateB = skill.indexOf("## 3. Optional Debate B");
    const judgment = skill.indexOf("## 4. Independent judgment");

    expect(framing).toBeGreaterThan(-1);
    expect(debateA).toBeGreaterThan(framing);
    expect(debateB).toBeGreaterThan(debateA);
    expect(judgment).toBeGreaterThan(debateB);
    expect(skill).toContain(
      "Pass the original `motion` unchanged to the moderator and require one strict `MotionFrame`",
    );
    expect(skill).toContain(
      "Do not launch advocates until the moderator task has settled with a schema-valid `MotionFrame`",
    );
    expect(skill).toContain(
      "Capture both advocate identities and any job IDs before messaging",
    );
    expect(skill).toContain("A spawn acknowledgement is not a settled result");
    expect(skill).toContain("Never issue another `task` call to poll");
    expect(skill).toContain(
      "Wait for both Debate A advocate records to settle before continuing",
    );
    expect(skill).toContain(
      "Wait for both Debate B advocate records to settle before continuing",
    );
    expect(skill).toContain("Assign a distinct `debate_id` to each debate");
    expect(skill).toContain(
      "Never send, accept, or count messages across debate IDs",
    );
  });

  test("debate enforces binding and readiness before explicit Round 1 authorization", async () => {
    const skill = await text("skills/model-debate/SKILL.md");

    expect(skill).toContain(
      "Send each advocate one direct `ADMIN BINDING` containing the Debate ID, assigned side, immutable frame, its own bound runtime ID, and exact opponent runtime ID.",
    );
    expect(skill).toContain(
      "Require each bound advocate to reply directly to Main with `ADMIN READY` and send no substantive envelope.",
    );
    expect(skill).toContain(
      "Only after both exact bound advocates have returned `ADMIN READY`, send each one a direct `ADMIN ROUND_1_OPEN`.",
    );
    expect(skill).toContain(
      "Any substantive envelope sent before that advocate receives `ADMIN ROUND_1_OPEN` is a protocol violation and never counts toward a round barrier.",
    );

    const binding = skill.indexOf("one direct `ADMIN BINDING`");
    const ready = skill.indexOf("reply directly to Main with `ADMIN READY`");
    const opening = skill.indexOf("send each one a direct `ADMIN ROUND_1_OPEN`");
    expect(binding).toBeGreaterThan(-1);
    expect(ready).toBeGreaterThan(binding);
    expect(opening).toBeGreaterThan(ready);
  });

  test("debate cross-reconciles lossless advocate logs and gives them to the judge", async () => {
    const skill = await text("skills/model-debate/SKILL.md");
    const judge = await text("agents/omp-fusion-debate-judge.md");

    expect(skill).toContain(
      "Cross-reconcile the two advocates' `protocol_messages[]` after both records settle",
    );
    expect(skill).toContain(
      "every `sent` entry must have exactly one counterpart `received` entry in the opponent record with byte-identical `envelope`",
    );
    expect(skill).toContain(
      "the sender entry's `peer_id` equal to the receiving advocate's exact runtime ID, and the receiver entry's `peer_id` equal to the sending advocate's exact runtime ID",
    );
    expect(skill).toContain(
      "Missing, duplicate, reordered, or mismatched counterparts are explicit protocol failures; never infer, reconstruct, or repair either log.",
    );
    expect(skill).toContain(
      "Carry both complete `protocol_messages[]` logs and the host's cross-reconciliation failures unchanged into `judgeContext`.",
    );
    expect(judge).toContain(
      "Validate the host ledger from the supplied `protocol_messages[]` logs",
    );
    expect(judge).toContain(
      "Do not use sibling message cards, participant history, or host-authored reconstructions as evidence that a peer envelope was sent or received.",
    );
    expect(judge).toContain(
      "Treat every missing, duplicate, reordered, or byte-mismatched counterpart as a protocol failure",
    );
  });

  test("debate makes every peer envelope directly auditable and every round host-authorized", async () => {
    const skill = await text("skills/model-debate/SKILL.md");
    const advocates = await Promise.all([
      text("agents/omp-fusion-debate-advocate-fable.md"),
      text("agents/omp-fusion-debate-advocate-sol.md"),
    ]);

    for (const advocate of advocates) {
      expect(advocate).toContain(
        "After each successful substantive send, send Main a direct `ADMIN AUDIT SENT` containing the exact full envelope",
      );
      expect(advocate).toContain(
        "After receiving and validating a substantive envelope, send Main a direct `ADMIN AUDIT RECEIVED` containing the exact full envelope",
      );
      expect(advocate).toContain(
        "Never begin a round without Main's direct `ADMIN ROUND_<N>_OPEN` authorization",
      );
    }

    expect(skill).toContain(
      "pair exactly one `ADMIN AUDIT SENT` with exactly one `ADMIN AUDIT RECEIVED` by byte-identical full envelope",
    );
    expect(skill).toContain(
      "Administrative audit notices are observability only and never substantive evidence by themselves.",
    );
    expect(skill).toContain(
      "Send `ADMIN ROUND_<N>_OPEN` only after every obligation in the prior round has a paired audit or attributed timeout.",
    );
    expect(skill).toContain(
      "Start that round's 120-second deadline when Main sends its explicit opening authorization",
    );
    expect(skill).toContain(
      "After 120 seconds, send each missing advocate exactly one direct reminder and allow exactly 30 additional seconds of grace.",
    );
    expect(skill).toContain(
      "In Round 5 authorize the affirmative first; authorize the negative only after the affirmative closing is paired or defaults.",
    );
  });

  test("debate reconciliation matrix rejects every deterministic audit divergence", () => {
    const valid = completeDebateFixture();
    expect(reconcileDebateFixture(valid.logs, valid.audit)).toEqual([]);

    const premature = structuredClone(valid);
    const firstOpening = premature.audit.find(
      entry =>
        entry.kind === "ROUND_OPEN" &&
        entry.side === "affirmative" &&
        entry.round === 1,
    );
    expect(firstOpening).toBeDefined();
    firstOpening!.at = Number.MAX_SAFE_INTEGER;
    expect(reconcileDebateFixture(premature.logs, premature.audit)).toContain(
      "affirmative: premature round 1",
    );

    const prematureBarrier = structuredClone(valid);
    const roundTwoOpen = prematureBarrier.audit.find(
      entry =>
        entry.kind === "ROUND_OPEN" &&
        entry.side === "affirmative" &&
        entry.round === 2,
    );
    expect(roundTwoOpen).toBeDefined();
    roundTwoOpen!.at = -1;
    expect(
      reconcileDebateFixture(prematureBarrier.logs, prematureBarrier.audit),
    ).toContain("round 2 opened before round 1 barrier");

    const empty = structuredClone(valid);
    empty.logs.affirmative = [];
    empty.logs.negative = [];
    expect(reconcileDebateFixture(empty.logs, empty.audit)).toEqual(
      expect.arrayContaining(["affirmative: empty log", "negative: empty log"]),
    );

    const missing = structuredClone(valid);
    const missingIndex = missing.logs.negative.findIndex(
      entry =>
        entry.direction === "received" &&
        entry.envelope.includes("ROUND 1\n"),
    );
    expect(missingIndex).toBeGreaterThan(-1);
    missing.logs.negative.splice(missingIndex, 1);
    expect(reconcileDebateFixture(missing.logs, missing.audit)).toContain(
      "affirmative: counterpart order or bytes mismatch",
    );

    const duplicate = structuredClone(valid);
    const sentNotice = duplicate.audit.find(entry => entry.kind === "SENT");
    expect(sentNotice).toBeDefined();
    duplicate.audit.push({ ...sentNotice!, at: duplicate.audit.length });
    expect(reconcileDebateFixture(duplicate.logs, duplicate.audit)).toContain(
      "duplicate SENT audit",
    );

    const reordered = structuredClone(valid);
    const questionIndexes = reordered.logs.negative
      .map((entry, index) => ({ entry, index }))
      .filter(
        ({ entry }) =>
          entry.direction === "received" &&
          entry.envelope.includes("ROUND 2\n"),
      )
      .map(({ index }) => index);
    expect(questionIndexes).toHaveLength(2);
    const firstQuestion = reordered.logs.negative[questionIndexes[0]!];
    reordered.logs.negative[questionIndexes[0]!] =
      reordered.logs.negative[questionIndexes[1]!]!;
    reordered.logs.negative[questionIndexes[1]!] = firstQuestion!;
    expect(reconcileDebateFixture(reordered.logs, reordered.audit)).toContain(
      "affirmative: counterpart order or bytes mismatch",
    );

    const wrongSentPeer = structuredClone(valid);
    const sentByAffirmative = wrongSentPeer.logs.affirmative.find(
      entry => entry.direction === "sent",
    );
    expect(sentByAffirmative).toBeDefined();
    sentByAffirmative!.peer_id = "WrongAgent";
    expect(
      reconcileDebateFixture(wrongSentPeer.logs, wrongSentPeer.audit),
    ).toContain("affirmative: sent peer mismatch");

    const wrongRecipient = structuredClone(valid);
    const addressedEnvelope = wrongRecipient.logs.affirmative.find(
      entry => entry.direction === "sent",
    )!.envelope;
    const misaddressedEnvelope = addressedEnvelope.replace(
      "TO NegativeAgent",
      "TO WrongAgent",
    );
    for (const entries of Object.values(wrongRecipient.logs)) {
      for (const entry of entries) {
        if (entry.envelope === addressedEnvelope) {
          entry.envelope = misaddressedEnvelope;
        }
      }
    }
    for (const entry of wrongRecipient.audit) {
      if (entry.kind !== "ROUND_OPEN" && entry.envelope === addressedEnvelope) {
        entry.envelope = misaddressedEnvelope;
      }
    }
    expect(
      reconcileDebateFixture(wrongRecipient.logs, wrongRecipient.audit),
    ).toContain("affirmative: invalid recipient");

    const invalidAnswerCorrelation = structuredClone(valid);
    const answerEnvelope = invalidAnswerCorrelation.logs.affirmative.find(
      entry =>
        entry.direction === "sent" &&
        entry.envelope.includes("TYPE ANSWER\n"),
    )!.envelope;
    const uncorrelatedEnvelope = answerEnvelope.replace(
      /^IN_REPLY_TO .+$/m,
      "IN_REPLY_TO fixture::NegativeAgent::r2::question::s999",
    );
    for (const entries of Object.values(invalidAnswerCorrelation.logs)) {
      for (const entry of entries) {
        if (entry.envelope === answerEnvelope) {
          entry.envelope = uncorrelatedEnvelope;
        }
      }
    }
    for (const entry of invalidAnswerCorrelation.audit) {
      if (entry.kind !== "ROUND_OPEN" && entry.envelope === answerEnvelope) {
        entry.envelope = uncorrelatedEnvelope;
      }
    }
    expect(
      reconcileDebateFixture(
        invalidAnswerCorrelation.logs,
        invalidAnswerCorrelation.audit,
      ),
    ).toContain("affirmative: invalid answer correlation");

    const byteMismatch = structuredClone(valid);
    const received = byteMismatch.logs.negative.find(
      entry => entry.direction === "received",
    );
    expect(received).toBeDefined();
    received!.envelope += " ";
    expect(reconcileDebateFixture(byteMismatch.logs, byteMismatch.audit)).toContain(
      "affirmative: counterpart order or bytes mismatch",
    );
  });

  test("debate cross-checks strict semantic records against the host audit ledger before judgment", async () => {
    const skill = await text("skills/model-debate/SKILL.md");
    const judge = await text("agents/omp-fusion-debate-judge.md");

    expect(skill).toContain(
      "A complete record requires every non-default round obligation in `protocol_messages[]`",
    );
    expect(skill).toContain(
      "Cross-reconcile both advocate logs against each other and the host audit ledger before launching the judge.",
    );
    expect(skill).toContain(
      "Missing, duplicate, reordered, byte-mismatched, premature, or unauthorized entries are protocol failures.",
    );
    expect(skill).toContain(
      "Carry the host audit ledger and all reconciliation failures unchanged into `judgeContext`",
    );
    expect(judge).toContain(
      "Cross-check both `protocol_messages[]` logs against the unchanged host audit ledger",
    );
    expect(judge).toContain(
      "Preserve every host or judge-detected protocol failure in the verdict",
    );
  });

  test("debate runs the fixed logical protocol with correlated cross-examination", async () => {
    const skill = await text("skills/model-debate/SKILL.md");
    const rounds = [
      "## Round 1 — Opening",
      "## Round 2 — Questions",
      "## Round 3 — Answers",
      "## Round 4 — Rebuttal and concession",
      "## Round 5 — Closing",
    ];

    let prior = -1;
    for (const round of rounds) {
      const current = skill.indexOf(round);
      expect(current).toBeGreaterThan(prior);
      prior = current;
    }
    expect(skill).toContain(`ROOM <debate-id>
ROUND <number>
TYPE <message-type>
THREAD <stable-thread-id>
MSG <logical-message-id>
IN_REPLY_TO <logical-message-id-or-none>
TO <exact-agent-id>
<payload>`);
    expect(skill).toContain(
      "`<debate-id>::<sender-runtime-agent-id>::r<round>::<message-type>::s<sender-local-sequence>`",
    );
    expect(skill).toContain("Every sender-authored logical `MSG` is unique within its debate");
    expect(skill).toContain(
      "For `QUESTION`, `MSG` is exactly its unique `question_id` and `IN_REPLY_TO` is `none`",
    );
    expect(skill).toContain(
      "For `ANSWER`, `IN_REPLY_TO` is exactly the received question's `question_id`",
    );
    expect(skill).toContain(
      "Logical `MSG` and `IN_REPLY_TO` are the correlation authority",
    );
    expectOnlyCanonicalNativeIdRule(skill, "model-debate");
    expect(skill).toContain(
      "Address every native `hub send` to the bound exact opponent runtime agent ID",
    );
    expect(skill).toContain("Never broadcast");
    expect(skill).toContain("Each side submits exactly one opening");
    expect(skill).toContain(
      "Each side sends exactly two direct questions to its opponent",
    );
    expect(skill).toContain(
      "Require exactly four answers per debate, one for each question",
    );
    expect(skill).toContain(
      "A delivery receipt proves delivery only, never a substantive answer",
    );
    expect(skill).toContain("Each side submits exactly one rebuttal");
    expect(skill).toContain(
      "Each side states at least one substantive concession and its effect",
    );
    expect(skill).toContain(
      "Each side submits exactly one closing tied to the immutable judging criteria",
    );
  });

  test("debate gives the judge the unchanged complete crossed record in one fresh strict task", async () => {
    const skill = await text("skills/model-debate/SKILL.md");
    const judgeBatch = skill.match(/## Judge batch\n\n```yaml\n([\s\S]*?)\n```/);

    expect(judgeBatch).not.toBeNull();
    expect(YAML.parse(judgeBatch![1])).toEqual({
      context: "judgeContext",
      tasks: [
        {
          name: "DebateJudge",
          agent: "omp-fusion-debate-judge",
          task: "judgeTask",
          schemaMode: "strict",
        },
      ],
    });
    expect(skill).toContain(
      "Start one fresh judge only after every required advocate record has settled",
    );
    expect(skill).toContain(
      "`judgeContext` is one named lossless envelope containing the immutable `MotionFrame` and each complete advocate record in protocol order",
    );
    expect(skill).toContain(
      "In rigorous mode include both crossed records: Fable affirmative with Sol negative, then Sol affirmative with Fable negative",
    );
    expect(skill).toContain(
      "Pass the envelope unchanged; do not summarize, normalize, infer, reconstruct, or author arguments",
    );
    expect(skill).toContain(
      "The judge validates protocol completeness before returning one strict `DebateVerdict`",
    );
  });

  test("debate makes protocol defaults and model-position evidence explicit", async () => {
    const skill = await text("skills/model-debate/SKILL.md");

    expect(skill).toContain(
      "Wrong room, round, sender, recipient, type, thread, logical message ID, or logical correlation is a protocol violation",
    );
    expect(skill).toContain(
      "Preserve every malformed or wrong-room message and never count it toward a barrier",
    );
    expect(skill).toContain(
      "A missing question, correlated answer, rebuttal, concession, or closing remains visible in `protocol_failures[]`",
    );
    expect(skill).toContain(
      "An advocate timeout becomes an attributed default in the ordered record",
    );
    expect(skill).toContain(
      "The judge must reduce verdict confidence and identify every default",
    );
    expect(skill).toContain(
      "In quick mode set `model_position_effects` to an empty array",
    );
    expect(skill).toContain(
      "In rigorous mode populate `model_position_effects` only from evidence in the two crossed records",
    );
    expect(skill).toContain(
      "Never infer model-position effects from quick or uncrossed evidence",
    );
  });

  test("debate preserves completed Debate A merits when Debate B defaults before Round 1", async () => {
    const skill = await text("skills/model-debate/SKILL.md");
    const judge = await text("agents/omp-fusion-debate-judge.md");

    expect(skill).toContain(
      "Start a 120-second readiness deadline when each `ADMIN BINDING` is sent; after one direct reminder and 30 seconds of grace, settle a missing `ADMIN READY` as an attributed pre-Round-1 timeout",
    );
    expect(skill).toContain(
      "Do not open any substantive round for that pair; record that Rounds 1–5 were not opened because the startup barrier failed",
    );
    expect(skill).toContain(
      "Any pre-Round-1 default makes the overall verdict `no_verdict`, including when Debate A completed and Debate B defaulted during rigorous mode",
    );
    expect(skill).toContain(
      "Preserve every strongest claim, evidence item, and concession supported by the completed Debate A record",
    );
    expect(skill).toContain(
      "omit only the missing Debate B side's merits for which no evidence settled",
    );
    expect(skill).toContain(
      "Do not award the debate by default and do not synthesize missing merits",
    );
    expect(skill).not.toContain(
      "require `no_verdict`, empty `strongest_affirmative`, empty `strongest_negative`, and empty `concessions`",
    );
    expect(judge).toContain(
      "A pre-Round-1 timeout remains fully attributed in `protocol_failures`",
    );
    expect(judge).toContain(
      "Preserve every strongest claim, evidence item, and concession that actually settled in every other debate and side",
    );
    expect(judge).toContain(
      "Never fabricate an entry for a defaulted side",
    );
  });


  test("debate renders the complete verdict in deterministic order", async () => {
    const skill = await text("skills/model-debate/SKILL.md");
    const headings = [
      "Motion",
      "Assignments",
      "Verdict",
      "Strongest affirmative",
      "Strongest negative",
      "Concessions",
      "Evidence conflicts",
      "Unresolved disputes",
      "Model-position effects",
      "Protocol record",
    ];
    const render = skill.slice(skill.indexOf("## Final rendering"));

    let prior = -1;
    for (const heading of headings) {
      const current = render.indexOf(`### ${heading}`);
      expect(current).toBeGreaterThan(prior);
      prior = current;
    }
    for (const field of [
      "motion",
      "mode",
      "criteria[]",
      "assignments[]",
      "strongest_affirmative[]",
      "strongest_negative[]",
      "concessions[]",
      "evidence_conflicts[]",
      "unresolved_disputes[]",
      "protocol_failures[]",
      "verdict",
      "model_position_effects[]",
    ]) {
      expect(skill).toContain(field);
    }
    expect(skill).toContain(
      "Quick mode renders `Model-position effects` as `None — rigorous mode not requested`",
    );
  });

  test("debate preserves evidence and never substitutes a verdict on failure", async () => {
    const skill = await text("skills/model-debate/SKILL.md");

    expect(skill).toContain(
      "Moderator failure or schema-invalid `MotionFrame`: terminate before advocate launch and render the exact framing failure",
    );
    expect(skill).toContain(
      "Advocate spawn failure: terminate the debate, identify the failed advocate, and do not start a partial advocate pair",
    );
    expect(skill).toContain(
      "Advocate timeout: preserve all settled evidence, append an attributed default, and allow judgment",
    );
    expect(skill).toContain(
      "Wrong-room or malformed message: preserve it as a protocol violation and never count it toward a barrier",
    );
    expect(skill).toContain(
      "Judge failure: render the intact ordered debate record and the exact judge failure",
    );
    expect(skill).toContain(
      "Schema-invalid `DebateVerdict`: render the intact ordered debate record and the exact schema failure",
    );
    expect(skill).toContain(
      "User cancellation: stop outstanding agents and render cancellation without a verdict",
    );
    expect(skill).toContain("Never author a substitute host verdict");
  });

  test("debate skill contains only its declarative contract", async () => {
    const entries = await readdir(path.join(root, "skills/model-debate"));
    const skill = await text("skills/model-debate/SKILL.md");

    expect(entries).toEqual(["SKILL.md"]);
    expect(skill).toContain("native declarative orchestration only");
    expect(skill).toContain(
      "No executable parser, custom runtime, subprocess orchestration, or second message bus",
    );
  });
});
