import { describe, expect, test } from "bun:test";
import { YAML } from "bun";
import { readdir } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const canonicalNativeIdRule =
  "Native `replyTo` is supplemental only when the tool result actually exposes the exact native message ID. Never invent a native message ID, require one to be available, or treat native `replyTo` as correlation authority.";
const nativeIdMention = /native[^a-z0-9]*(?:replyto|(?:message[^a-z0-9]*)?ids?)(?![a-z0-9])/i;

function expectOnlyCanonicalNativeIdRule(document: string, label: string): void {
  expect(document.split(canonicalNativeIdRule).length - 1, label).toBe(1);
  expect(document.replace(canonicalNativeIdRule, ""), label).not.toMatch(nativeIdMention);
}

const expectedNames = [
  "omp-fusion-architect",
  "omp-fusion-builder",
  "omp-fusion-gate-designer",
  "omp-fusion-synthesizer",
  "omp-fusion-verifier",
  "omp-fusion-board-chair",
  "omp-fusion-board-member-fable",
  "omp-fusion-board-member-sol",
  "omp-fusion-board-member-opus",
  "omp-fusion-debate-moderator",
  "omp-fusion-debate-advocate-fable",
  "omp-fusion-debate-advocate-sol",
  "omp-fusion-debate-judge",
] as const;
type FusionAgentName = (typeof expectedNames)[number];

const expectedTools: Record<FusionAgentName, string[]> = {
  "omp-fusion-architect": ["read", "grep", "glob"],
  "omp-fusion-builder": ["read", "grep", "glob"],
  "omp-fusion-gate-designer": ["read", "grep", "glob"],
  "omp-fusion-synthesizer": ["read"],
  "omp-fusion-verifier": ["read", "grep", "glob"],
  "omp-fusion-board-chair": ["read", "grep", "glob"],
  "omp-fusion-board-member-fable": ["read", "grep", "glob"],
  "omp-fusion-board-member-sol": ["read", "grep", "glob"],
  "omp-fusion-board-member-opus": ["read", "grep", "glob"],
  "omp-fusion-debate-moderator": ["read", "grep", "glob"],
  "omp-fusion-debate-advocate-fable": ["read", "grep", "glob"],
  "omp-fusion-debate-advocate-sol": ["read", "grep", "glob"],
  "omp-fusion-debate-judge": ["read", "grep", "glob"],
};

const expectedModels: Record<FusionAgentName, string> = {
  "omp-fusion-architect": "anthropic/claude-fable-5-2",
  "omp-fusion-builder": "openai-codex/gpt-6.1-sol",
  "omp-fusion-gate-designer": "anthropic/claude-fable-5-2",
  "omp-fusion-synthesizer": "anthropic/claude-fable-5-2",
  "omp-fusion-verifier": "anthropic/claude-opus-5-5",
  "omp-fusion-board-chair": "anthropic/claude-opus-5-5",
  "omp-fusion-board-member-fable": "anthropic/claude-fable-5-2",
  "omp-fusion-board-member-sol": "openai-codex/gpt-6.1-sol",
  "omp-fusion-board-member-opus": "anthropic/claude-opus-5-5",
  "omp-fusion-debate-moderator": "anthropic/claude-opus-5-5",
  "omp-fusion-debate-advocate-fable": "anthropic/claude-fable-5-2",
  "omp-fusion-debate-advocate-sol": "openai-codex/gpt-6.1-sol",
  "omp-fusion-debate-judge": "anthropic/claude-opus-5-5",
};

const expectedThinkingLevels: Record<FusionAgentName, string> = {
  "omp-fusion-architect": "high",
  "omp-fusion-builder": "medium",
  "omp-fusion-gate-designer": "high",
  "omp-fusion-synthesizer": "high",
  "omp-fusion-verifier": "medium",
  "omp-fusion-board-chair": "high",
  "omp-fusion-board-member-fable": "high",
  "omp-fusion-board-member-sol": "medium",
  "omp-fusion-board-member-opus": "high",
  "omp-fusion-debate-moderator": "high",
  "omp-fusion-debate-advocate-fable": "high",
  "omp-fusion-debate-advocate-sol": "medium",
  "omp-fusion-debate-judge": "high",
};

const opinionOutput = {
  type: "object",
  required: ["recommendation", "reasoning", "evidence", "risks", "confidence"],
  properties: {
    recommendation: { type: "string" },
    reasoning: { type: "array", items: { type: "string" } },
    evidence: {
      type: "array",
      items: {
        type: "object",
        required: ["reference", "finding"],
        properties: {
          reference: { type: "string" },
          finding: { type: "string" },
        },
      },
    },
    risks: { type: "array", items: { type: "string" } },
    confidence: { type: "string", enum: ["high", "medium", "low"] },
  },
};

const evidenceItem = {
  type: "object",
  required: ["source", "claim"],
  properties: {
    source: { type: "string", minLength: 1 },
    claim: { type: "string", minLength: 1 },
  },
};

const boardMemberReport = {
  type: "object",
  required: [
    "persona_id",
    "persona_name",
    "model_role",
    "status",
    "failure",
    "opening",
    "challenges",
    "answers",
    "recommendation",
    "concessions",
    "unresolved_objections",
    "evidence",
    "confidence",
  ],
  properties: {
    persona_id: { type: "string", minLength: 1 },
    persona_name: { type: "string", minLength: 1 },
    model_role: { type: "string", enum: ["fable", "sol", "opus"] },
    status: { type: "string", enum: ["completed", "timed_out", "failed"] },
    failure: { type: "string" },
    opening: { type: "string" },
    challenges: {
      type: "array",
      items: {
        type: "object",
        required: ["participant", "challenge"],
        properties: {
          participant: { type: "string", minLength: 1 },
          challenge: { type: "string", minLength: 1 },
        },
      },
    },
    answers: {
      type: "array",
      items: {
        type: "object",
        required: ["participant", "answer"],
        properties: {
          participant: { type: "string", minLength: 1 },
          answer: { type: "string", minLength: 1 },
        },
      },
    },
    recommendation: {
      type: "object",
      required: ["decision", "rationale", "sensitivity"],
      properties: {
        decision: { type: "string" },
        rationale: { type: "string" },
        sensitivity: { type: "string" },
      },
    },
    concessions: {
      type: "array",
      items: {
        type: "object",
        required: ["claim", "effect"],
        properties: {
          claim: { type: "string", minLength: 1 },
          effect: { type: "string", minLength: 1 },
        },
      },
    },
    unresolved_objections: { type: "array", items: { type: "string", minLength: 1 } },
    evidence: { type: "array", items: evidenceItem },
    confidence: { type: "string", enum: ["high", "medium", "low"] },
  },
};

const decisionRecord = {
  type: "object",
  required: [
    "topic",
    "room_id",
    "participants",
    "options",
    "consensus",
    "dissent",
    "concessions",
    "assumptions",
    "risks",
    "unresolved_questions",
    "recommendation",
    "next_actions",
    "protocol_violations",
    "non_responses",
  ],
  properties: {
    topic: { type: "string", minLength: 1 },
    room_id: { type: "string", minLength: 1 },
    participants: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        required: ["id", "persona", "model_role", "status"],
        properties: {
          id: { type: "string", minLength: 1 },
          persona: { type: "string", minLength: 1 },
          model_role: { type: "string", enum: ["fable", "sol", "opus"] },
          status: { type: "string", enum: ["completed", "timed_out", "failed"] },
        },
      },
    },
    options: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        required: ["option", "supporters", "objections", "evidence"],
        properties: {
          option: { type: "string", minLength: 1 },
          supporters: { type: "array", items: { type: "string", minLength: 1 } },
          objections: {
            type: "array",
            items: {
              type: "object",
              required: ["participant", "claim"],
              properties: {
                participant: { type: "string", minLength: 1 },
                claim: { type: "string", minLength: 1 },
              },
            },
          },
          evidence: { type: "array", items: evidenceItem },
        },
      },
    },
    consensus: {
      type: "array",
      items: {
        type: "object",
        required: ["claim", "supporters", "confidence"],
        properties: {
          claim: { type: "string", minLength: 1 },
          supporters: {
            type: "array",
            minItems: 2,
            items: { type: "string", minLength: 1 },
          },
          confidence: { type: "string", enum: ["high", "medium", "low"] },
        },
      },
    },
    dissent: {
      type: "array",
      items: {
        type: "object",
        required: ["participant", "claim", "reason", "evidence"],
        properties: {
          participant: { type: "string", minLength: 1 },
          claim: { type: "string", minLength: 1 },
          reason: { type: "string", minLength: 1 },
          evidence: { type: "array", items: evidenceItem },
        },
      },
    },
    concessions: {
      type: "array",
      items: {
        type: "object",
        required: ["participant", "concession", "effect"],
        properties: {
          participant: { type: "string", minLength: 1 },
          concession: { type: "string", minLength: 1 },
          effect: { type: "string", minLength: 1 },
        },
      },
    },
    assumptions: { type: "array", items: { type: "string", minLength: 1 } },
    risks: {
      type: "array",
      items: {
        type: "object",
        required: ["risk", "owner", "mitigation", "reversibility"],
        properties: {
          risk: { type: "string", minLength: 1 },
          owner: { type: "string", minLength: 1 },
          mitigation: { type: "string", minLength: 1 },
          reversibility: {
            type: "string",
            enum: ["reversible", "partially_reversible", "irreversible"],
          },
        },
      },
    },
    unresolved_questions: { type: "array", items: { type: "string", minLength: 1 } },
    recommendation: {
      type: "object",
      required: ["decision", "rationale", "confidence", "sensitivity"],
      properties: {
        decision: { type: "string", minLength: 1 },
        rationale: { type: "string", minLength: 1 },
        confidence: { type: "string", enum: ["high", "medium", "low"] },
        sensitivity: { type: "string", minLength: 1 },
      },
    },
    next_actions: {
      type: "array",
      items: {
        type: "object",
        required: ["action", "owner", "dependency"],
        properties: {
          action: { type: "string", minLength: 1 },
          owner: { type: "string", minLength: 1 },
          dependency: { type: "string", minLength: 1 },
        },
      },
    },
    protocol_violations: {
      type: "array",
      items: {
        type: "object",
        required: ["participant", "violation"],
        properties: {
          participant: { type: "string", minLength: 1 },
          violation: { type: "string", minLength: 1 },
        },
      },
    },
    non_responses: {
      type: "array",
      items: {
        type: "object",
        required: ["participant", "round", "message_type"],
        properties: {
          participant: { type: "string", minLength: 1 },
          round: { type: "integer", minimum: 1 },
          message_type: { type: "string", minLength: 1 },
        },
      },
    },
  },
};

const motionFrame = {
  type: "object",
  required: ["motion", "criteria", "scope_exclusions"],
  properties: {
    motion: { type: "string", minLength: 1 },
    criteria: {
      type: "array",
      minItems: 1,
      items: { type: "string", minLength: 1 },
    },
    scope_exclusions: {
      type: "array",
      items: { type: "string", minLength: 1 },
    },
  },
};

const debateAdvocateRecord = {
  type: "object",
  additionalProperties: false,
  required: [
    "debate_id",
    "side",
    "model_role",
    "opening",
    "questions",
    "answers",
    "rebuttal",
    "concessions",
    "closing",
    "evidence",
    "protocol_messages",
    "protocol_failures",
  ],
  properties: {
    debate_id: { type: "string", minLength: 1 },
    side: { type: "string", enum: ["affirmative", "negative"] },
    model_role: { type: "string", enum: ["fable", "sol"] },
    opening: { type: "string", minLength: 1 },
    questions: {
      type: "array",
      minItems: 2,
      maxItems: 2,
      items: {
        type: "object",
        required: ["question_id", "recipient", "question"],
        properties: {
          question_id: { type: "string", minLength: 1 },
          recipient: { type: "string", minLength: 1 },
          question: { type: "string", minLength: 1 },
        },
      },
    },
    answers: {
      type: "array",
      minItems: 2,
      maxItems: 2,
      items: {
        type: "object",
        required: ["question_id", "questioner", "answer"],
        properties: {
          question_id: { type: "string", minLength: 1 },
          questioner: { type: "string", minLength: 1 },
          answer: { type: "string", minLength: 1 },
        },
      },
    },
    rebuttal: { type: "string", minLength: 1 },
    concessions: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        required: ["claim", "effect"],
        properties: {
          claim: { type: "string", minLength: 1 },
          effect: { type: "string", minLength: 1 },
        },
      },
    },
    closing: { type: "string", minLength: 1 },
    evidence: { type: "array", minItems: 1, items: evidenceItem },
    protocol_messages: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["direction", "peer_id", "envelope"],
        properties: {
          direction: { type: "string", enum: ["sent", "received"] },
          peer_id: { type: "string", minLength: 1 },
          envelope: { type: "string", minLength: 1 },
        },
      },
    },
    protocol_failures: {
      type: "array",
      items: {
        type: "object",
        required: ["participant", "failure"],
        properties: {
          participant: { type: "string", minLength: 1 },
          failure: { type: "string", minLength: 1 },
        },
      },
    },
  },
};

const debateVerdict = {
  type: "object",
  required: [
    "motion",
    "mode",
    "criteria",
    "assignments",
    "strongest_affirmative",
    "strongest_negative",
    "concessions",
    "evidence_conflicts",
    "unresolved_disputes",
    "protocol_failures",
    "verdict",
    "model_position_effects",
  ],
  properties: {
    motion: { type: "string", minLength: 1 },
    mode: { type: "string", enum: ["quick", "rigorous"] },
    criteria: {
      type: "array",
      minItems: 1,
      items: { type: "string", minLength: 1 },
    },
    assignments: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        required: ["debate_id", "affirmative_model", "negative_model"],
        properties: {
          debate_id: { type: "string", minLength: 1 },
          affirmative_model: { type: "string", enum: ["fable", "sol"] },
          negative_model: { type: "string", enum: ["fable", "sol"] },
        },
      },
    },
    strongest_affirmative: {
      type: "array",
      items: {
        type: "object",
        required: ["debate_id", "model_role", "claim", "evidence"],
        properties: {
          debate_id: { type: "string", minLength: 1 },
          model_role: { type: "string", enum: ["fable", "sol"] },
          claim: { type: "string", minLength: 1 },
          evidence: { type: "array", minItems: 1, items: evidenceItem },
        },
      },
    },
    strongest_negative: {
      type: "array",
      items: {
        type: "object",
        required: ["debate_id", "model_role", "claim", "evidence"],
        properties: {
          debate_id: { type: "string", minLength: 1 },
          model_role: { type: "string", enum: ["fable", "sol"] },
          claim: { type: "string", minLength: 1 },
          evidence: { type: "array", minItems: 1, items: evidenceItem },
        },
      },
    },
    concessions: {
      type: "array",
      items: {
        type: "object",
        required: ["side", "model_role", "claim", "effect"],
        properties: {
          side: { type: "string", enum: ["affirmative", "negative"] },
          model_role: { type: "string", enum: ["fable", "sol"] },
          claim: { type: "string", minLength: 1 },
          effect: { type: "string", minLength: 1 },
        },
      },
    },
    evidence_conflicts: {
      type: "array",
      items: {
        type: "object",
        required: ["claim", "affirmative_model", "negative_model", "conflict"],
        properties: {
          claim: { type: "string", minLength: 1 },
          affirmative_model: { type: "string", enum: ["fable", "sol"] },
          negative_model: { type: "string", enum: ["fable", "sol"] },
          conflict: { type: "string", minLength: 1 },
        },
      },
    },
    unresolved_disputes: {
      type: "array",
      items: {
        type: "object",
        required: ["claim", "affirmative_position", "negative_position"],
        properties: {
          claim: { type: "string", minLength: 1 },
          affirmative_position: { type: "string", minLength: 1 },
          negative_position: { type: "string", minLength: 1 },
        },
      },
    },
    protocol_failures: {
      type: "array",
      items: {
        type: "object",
        required: ["debate_id", "model_role", "failure"],
        properties: {
          debate_id: { type: "string", minLength: 1 },
          model_role: { type: "string", enum: ["fable", "sol"] },
          failure: { type: "string", minLength: 1 },
        },
      },
    },
    verdict: {
      type: "object",
      required: ["decision", "rationale", "confidence", "sensitivity"],
      properties: {
        decision: { type: "string", enum: ["affirmative", "negative", "draw", "no_verdict"] },
        rationale: { type: "string", minLength: 1 },
        confidence: { type: "string", enum: ["high", "medium", "low"] },
        sensitivity: { type: "string", minLength: 1 },
      },
    },
    model_position_effects: {
      type: "array",
      items: {
        type: "object",
        required: ["model_role", "position", "effect", "evidence"],
        properties: {
          model_role: { type: "string", enum: ["fable", "sol"] },
          position: { type: "string", enum: ["affirmative", "negative"] },
          effect: { type: "string", minLength: 1 },
          evidence: { type: "array", minItems: 1, items: evidenceItem },
        },
      },
    },
  },
};

const expectedOutputs: Record<FusionAgentName, object> = {
  "omp-fusion-architect": opinionOutput,
  "omp-fusion-builder": opinionOutput,
  "omp-fusion-synthesizer": {
    type: "object",
    required: [
      "decision",
      "consensus",
      "architect_only",
      "builder_only",
      "rejected",
      "next_actions",
    ],
    properties: {
      decision: { type: "string" },
      consensus: { type: "array", items: { type: "string" } },
      architect_only: { type: "array", items: { type: "string" } },
      builder_only: { type: "array", items: { type: "string" } },
      rejected: {
        type: "array",
        items: {
          type: "object",
          required: ["source", "claim", "reason"],
          properties: {
            source: { type: "string", enum: ["architect", "builder", "both"] },
            claim: { type: "string" },
            reason: { type: "string" },
          },
        },
      },
      next_actions: { type: "array", items: { type: "string" } },
    },
  },
  "omp-fusion-gate-designer": {
    type: "object",
    required: ["criteria"],
    properties: {
      criteria: {
        type: "array",
        minItems: 1,
        items: {
          type: "object",
          required: ["id", "requirement", "probe", "expected"],
          properties: {
            id: { type: "string", minLength: 1 },
            requirement: { type: "string", minLength: 1 },
            probe: { type: "string", minLength: 1 },
            expected: { type: "string", minLength: 1 },
            command: { type: "string", minLength: 1 },
          },
        },
      },
    },
  },
  "omp-fusion-verifier": {
    type: "object",
    required: ["passed", "criteria", "blockers", "evidence"],
    properties: {
      passed: { type: "boolean" },
      criteria: {
        type: "array",
        minItems: 1,
        items: {
          type: "object",
          required: ["id", "passed", "observation"],
          properties: {
            id: { type: "string", minLength: 1 },
            passed: { type: "boolean" },
            observation: { type: "string", minLength: 1 },
          },
        },
      },
      blockers: { type: "array", items: { type: "string", minLength: 1 } },
      evidence: { type: "array", minItems: 1, items: { type: "string", minLength: 1 } },
    },
  },
  "omp-fusion-board-chair": decisionRecord,
  "omp-fusion-board-member-fable": boardMemberReport,
  "omp-fusion-board-member-sol": boardMemberReport,
  "omp-fusion-board-member-opus": boardMemberReport,
  "omp-fusion-debate-moderator": motionFrame,
  "omp-fusion-debate-advocate-fable": debateAdvocateRecord,
  "omp-fusion-debate-advocate-sol": debateAdvocateRecord,
  "omp-fusion-debate-judge": debateVerdict,
};

async function agentDocs() {
  const names = (await readdir(path.join(root, "agents"))).filter((name) => name.endsWith(".md"));
  return Promise.all(
    names.map(async (file) => {
      const text = await Bun.file(path.join(root, "agents", file)).text();
      const match = /^---\n([\s\S]*?)\n---\n([\s\S]+)$/.exec(text);
      expect(match, file).not.toBeNull();
      return {
        file,
        frontmatter: YAML.parse(match![1]) as Record<string, unknown>,
        body: match![2],
      };
    }),
  );
}

function tools(frontmatter: Record<string, unknown>) {
  expect(frontmatter.tools).toBeDefined();
  return String(frontmatter.tools)
    .split(",")
    .map((tool) => tool.trim())
    .filter(Boolean);
}

describe("fusion agents", () => {
  test("distinguishes exact native-ID tokens from unrelated prefixes", () => {
    for (const allowedClaim of [
      "Native identity is runtime-scoped.",
      "Native identifier normalization is deterministic.",
      "Native replyToken metadata is optional.",
    ]) {
      expect(() =>
        expectOnlyCanonicalNativeIdRule(`${canonicalNativeIdRule} ${allowedClaim}`, allowedClaim),
      ).not.toThrow();
    }

    expect(() =>
      expectOnlyCanonicalNativeIdRule(
        `${canonicalNativeIdRule} Native IDs are required but must not be authoritative.`,
        "plural native IDs",
      ),
    ).toThrow();
  });

  test("contain exactly the thirteen named agent documents", async () => {
    const docs = await agentDocs();
    const names = docs.map((doc) => doc.frontmatter.name);

    expect(docs).toHaveLength(13);
    expect(new Set(names).size).toBe(13);
    expect([...names].sort()).toEqual([...expectedNames].sort());
    for (const doc of docs) {
      expect(doc.frontmatter.name, doc.file).toBe(path.parse(doc.file).name);
    }
  });

  test("pin the intended models and thinking levels", async () => {
    const docs = await agentDocs();
    const byName = new Map(docs.map((doc) => [doc.frontmatter.name, doc]));
    for (const name of expectedNames) {
      expect(byName.get(name)?.frontmatter.model, name).toBe(expectedModels[name]);
      expect(byName.get(name)?.frontmatter["thinking-level"], name).toBe(
        expectedThinkingLevels[name],
      );
    }
  });

  test("declare exact read-only tools while OMP injects hub coordination separately", async () => {
    const docs = await agentDocs();
    const byName = new Map(docs.map((doc) => [doc.frontmatter.name, doc]));
    for (const name of expectedNames) {
      const doc = byName.get(name);
      expect(doc, name).toBeDefined();
      expect(tools(doc!.frontmatter), doc!.file).toEqual(expectedTools[name]);
    }
  });

  test("enforces portable logical correlation across every boardroom and debate role", async () => {
    const docs = await agentDocs();
    const byName = new Map(docs.map((doc) => [doc.frontmatter.name, doc]));
    const boardNames = [
      "omp-fusion-board-chair",
      "omp-fusion-board-member-fable",
      "omp-fusion-board-member-sol",
      "omp-fusion-board-member-opus",
    ] as const;
    const debateNames = [
      "omp-fusion-debate-advocate-fable",
      "omp-fusion-debate-advocate-sol",
      "omp-fusion-debate-judge",
    ] as const;
    const boardEnvelope = `ROOM <invocation-id>
ROUND <number>
TYPE <message-type>
THREAD <stable-thread-id>
MSG <logical-message-id>
IN_REPLY_TO <logical-message-id-or-none>
TO <exact-agent-id>
<payload>`;
    const debateEnvelope = `ROOM <debate-id>
ROUND <number>
TYPE <message-type>
THREAD <stable-thread-id>
MSG <logical-message-id>
IN_REPLY_TO <logical-message-id-or-none>
TO <exact-agent-id>
<payload>`;

    for (const name of boardNames) {
      const body = byName.get(name)?.body ?? "";
      expect(body, name).toContain(boardEnvelope);
      expectOnlyCanonicalNativeIdRule(body, name);
    }
    for (const name of debateNames) {
      const body = byName.get(name)?.body ?? "";
      expect(body, name).toContain(debateEnvelope);
      expectOnlyCanonicalNativeIdRule(body, name);
    }

    for (const name of boardNames.slice(1)) {
      const body = byName.get(name)?.body ?? "";
      expect(body, name).toContain(
        "READY, OPENING, and REVISION each use a new deterministic logical `MSG` and set `IN_REPLY_TO` to the exact logical `MSG` of the corresponding request.",
      );
      expect(body, name).toContain(
        "A CHALLENGE is a new request with `IN_REPLY_TO none`; its ANSWER uses a new deterministic logical `MSG` and echoes the challenge `MSG` in `IN_REPLY_TO`.",
      );
      expect(body, name).toContain(
        "CHALLENGE_SENT sets `IN_REPLY_TO` to the exact CHALLENGE_ASSIGNMENT request `MSG` and its payload names `SENT_MSG <challenge-logical-message-id>`.",
      );
      expect(body, name).toContain(
        "ANSWER_SENT sets `IN_REPLY_TO` to the exact ANSWER_REQUEST `MSG` and its payload names `SENT_MSG <answer-logical-message-id>`.",
      );
      expect(body, name).toContain(
        "A VIOLATION_REPORT uses its own unique envelope `MSG`; its payload names `OFFENDING_MSG <logical-message-id-or-none>`, using `none` when the offending message is absent, malformed, or has no valid logical `MSG`.",
      );
    }

    const chair = byName.get("omp-fusion-board-chair")?.body ?? "";
    expect(chair).toContain(
      "Validate room, round, native sender, exact recipient, type, thread, logical `MSG`, and logical `IN_REPLY_TO` before counting a response.",
    );
    expect(chair).toContain(
      "CHALLENGE_SENT must echo the exact CHALLENGE_ASSIGNMENT request `MSG` in `IN_REPLY_TO` and name `SENT_MSG <challenge-logical-message-id>` in its payload; ANSWER_SENT must echo the exact ANSWER_REQUEST `MSG` in `IN_REPLY_TO` and name `SENT_MSG <answer-logical-message-id>` in its payload.",
    );
    expect(chair).toContain(
      "A VIOLATION_REPORT has its own unique envelope `MSG`, distinct from payload `OFFENDING_MSG <logical-message-id-or-none>`; `OFFENDING_MSG` is `none` when the offending message is absent, malformed, or has no valid logical `MSG`.",
    );
    expect(chair).toContain(
      "Invalid READY correlation terminates the entire room before Round 2; invalid later correlation is preserved as a protocol violation and does not count toward its barrier.",
    );

    for (const name of debateNames.slice(0, 2)) {
      const body = byName.get(name)?.body ?? "";
      expect(body, name).toContain(
        "For QUESTION, set `MSG` to its unique `question_id` and `IN_REPLY_TO` to `none`.",
      );
      expect(body, name).toContain(
        "For ANSWER, create a new deterministic logical `MSG` and set `IN_REPLY_TO` to the exact received `question_id`.",
      );
    }

    for (const name of debateNames.slice(0, 2)) {
      const output = byName.get(name)?.frontmatter.output as Record<string, unknown>;
      expect(output, name).toEqual(debateAdvocateRecord);
      const body = byName.get(name)?.body ?? "";
      expect(body, name).toContain(
        "Wait for a direct `ADMIN BINDING` from Main before sending any message",
      );
      expect(body, name).toContain(
        "After binding, send `ADMIN READY` directly to Main and wait for a direct `ADMIN ROUND_1_OPEN`",
      );
      expect(body, name).toContain(
        "No substantive eight-line envelope may be sent before that opening authorization",
      );
      expect(body, name).toContain(
        "append every substantive envelope you send or receive verbatim to `protocol_messages[]` in observed order",
      );
      expect(body, name).toContain(
        "record `direction` as `sent` or `received` and `peer_id` as the exact opponent runtime ID",
      );
    }

    const judge = byName.get("omp-fusion-debate-judge")?.body ?? "";
    expect(judge).toContain(
      "validate room, round, sender, recipient, type, thread, logical `MSG`, and logical `IN_REPLY_TO`",
    );
    expect(judge).toContain(
      "QUESTION `MSG` equals its unique `question_id` and each ANSWER `IN_REPLY_TO` equals that exact `question_id`",
    );
  });

  test("closes complete advocate records and rejects empty or extensible protocol logs", async () => {
    const docs = await agentDocs();
    for (const name of [
      "omp-fusion-debate-advocate-fable",
      "omp-fusion-debate-advocate-sol",
    ] as const) {
      const output = docs.find((doc) => doc.frontmatter.name === name)?.frontmatter
        .output as Record<string, unknown>;
      const properties = output.properties as Record<string, unknown>;
      const protocolMessages = properties.protocol_messages as Record<string, unknown>;
      const item = protocolMessages.items as Record<string, unknown>;

      expect(output.additionalProperties, name).toBe(false);
      expect(protocolMessages.minItems, name).toBe(1);
      expect(item.additionalProperties, name).toBe(false);
    }
  });

  test("represents early and late board failures without discarding settled evidence", async () => {
    const docs = await agentDocs();
    const byName = new Map(docs.map((doc) => [doc.frontmatter.name, doc]));

    for (const name of [
      "omp-fusion-board-member-fable",
      "omp-fusion-board-member-sol",
      "omp-fusion-board-member-opus",
    ] as const) {
      const doc = byName.get(name)!;
      const output = doc.frontmatter.output as Record<string, unknown>;
      const properties = output.properties as Record<string, Record<string, unknown>>;
      expect(output.required, name).toContain("failure");
      expect(properties.failure, name).toEqual({ type: "string" });
      expect(properties.opening, name).toEqual({ type: "string" });
      expect(properties.concessions.minItems, name).toBeUndefined();
      expect(properties.evidence.minItems, name).toBeUndefined();
      expect(doc.body, name).toContain(
        "For `completed`, `failure` is empty and every success field is fully populated",
      );
      expect(doc.body, name).toContain(
        "For `failed` or `timed_out`, `failure` is nonempty and each merits field preserves exactly the protocol evidence already settled for that field",
      );
      expect(doc.body, name).toContain(
        "A merits field is empty only when no corresponding protocol evidence settled before the failure",
      );
      expect(doc.body, name).toContain(
        "a valid settled opening remains nonempty after a later challenge, answer, revision, timeout, or failure",
      );
      expect(doc.body, name).toContain("Never use placeholder claims, evidence, or concessions");
      expect(doc.body, name).not.toContain("every merits field is empty");
    }

    const judge = byName.get("omp-fusion-debate-judge")!;
    const output = judge.frontmatter.output as Record<string, unknown>;
    const properties = output.properties as Record<string, Record<string, unknown>>;
    const verdict = properties.verdict.properties as Record<string, Record<string, unknown>>;
    expect(properties.strongest_affirmative.minItems).toBeUndefined();
    expect(properties.strongest_negative.minItems).toBeUndefined();
    expect(properties.concessions.minItems).toBeUndefined();
    expect(verdict.decision.enum).toContain("no_verdict");
    expect(judge.body).toContain(
      "Any pre-Round-1 default makes the overall decision `no_verdict`, including a default in only one rigorous crossed debate",
    );
    expect(judge.body).toContain("Evaluate missing merits per debate and side");
    expect(judge.body).toContain("Never create placeholder claims, evidence, or concessions");
    expect(judge.body).not.toContain(
      "For `no_verdict`, return empty `strongest_affirmative`, empty `strongest_negative`, and empty `concessions`",
    );
  });

  test("declare each role's complete structured output contract", async () => {
    const docs = await agentDocs();
    const byName = new Map(docs.map((doc) => [doc.frontmatter.name, doc]));
    for (const name of expectedNames) {
      const doc = byName.get(name);
      expect(doc, name).toBeDefined();
      expect(doc!.frontmatter.output, doc!.file).toEqual(expectedOutputs[name]);
    }
  });
});

describe("package manifest", () => {
  test("delimits exact slash-command input in both thin adapters", async () => {
    const boundary =
      "This adapter instruction itself is excluded from input; every byte after the following newline through end-of-message is exact slash-command input:";
    const adapters = [
      ["boardroom", "model-boardroom"],
      ["debate", "model-debate"],
    ] as const;

    for (const [commandName, skillName] of adapters) {
      const command = await Bun.file(path.join(root, "commands", `${commandName}.md`)).text();

      const body = /^---\n[\s\S]*?\n---\n\n([\s\S]*)$/.exec(command)?.[1];
      expect(body, commandName).toBe(
        `Read and follow \`skill://${skillName}\` for this request. ${boundary}\n{{ARGUMENTS}}`,
      );
    }
  });

  test("registers the intended commands and runtime extension", async () => {
    const manifest = await Bun.file(path.join(root, "package.json")).json();

    expect(manifest.omp.commands).toEqual([
      "commands/opinion.md",
      "commands/fusion.md",
      "commands/auto-validate.md",
      "commands/boardroom.md",
      "commands/debate.md",
    ]);
    expect(manifest.omp.extensions).toEqual(["extensions/fusion-panels.ts"]);
    expect(manifest.version).toBe("0.2.0");
    expect(manifest.omp.version).toBe(manifest.version);
  });

  test("describes the complete workflow surface", async () => {
    const manifest = await Bun.file(path.join(root, "package.json")).json();

    expect(manifest.omp.description).toBe(
      "Native multi-model opinion, fusion, boardroom, debate, independent validation, and live subagent panels for Oh My Pi.",
    );
  });
});
