import { describe, expect, test } from "bun:test";
import { YAML } from "bun";
import { readdir } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const expectedNames = [
  "omp-fusion-architect",
  "omp-fusion-builder",
  "omp-fusion-gate-designer",
  "omp-fusion-synthesizer",
  "omp-fusion-verifier",
] as const;
type FusionAgentName = (typeof expectedNames)[number];

const expectedTools: Record<FusionAgentName, string[]> = {
  "omp-fusion-architect": ["read", "grep", "glob"],
  "omp-fusion-builder": ["read", "grep", "glob"],
  "omp-fusion-gate-designer": ["read", "grep", "glob"],
  "omp-fusion-synthesizer": ["read"],
  "omp-fusion-verifier": ["read", "grep", "glob"],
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

const expectedOutputs: Record<FusionAgentName, object> = {
  "omp-fusion-architect": opinionOutput,
  "omp-fusion-builder": opinionOutput,
  "omp-fusion-synthesizer": {
    type: "object",
    required: ["decision", "consensus", "architect_only", "builder_only", "rejected", "next_actions"],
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
};

async function agentDocs() {
  const names = (await readdir(path.join(root, "agents"))).filter(name => name.endsWith(".md"));
  return Promise.all(names.map(async file => {
    const text = await Bun.file(path.join(root, "agents", file)).text();
    const match = /^---\n([\s\S]*?)\n---\n([\s\S]+)$/.exec(text);
    expect(match, file).not.toBeNull();
    return { file, frontmatter: YAML.parse(match![1]) as Record<string, unknown>, body: match![2] };
  }));
}

function tools(frontmatter: Record<string, unknown>) {
  expect(frontmatter.tools).toBeDefined();
  return String(frontmatter.tools).split(",").map(tool => tool.trim()).filter(Boolean);
}

describe("fusion agents", () => {
  test("contain exactly the five named agent documents", async () => {
    const docs = await agentDocs();
    const names = docs.map(doc => doc.frontmatter.name);

    expect(docs).toHaveLength(5);
    expect(new Set(names).size).toBe(5);
    expect([...names].sort()).toEqual([...expectedNames].sort());
    for (const doc of docs) {
      expect(doc.frontmatter.name, doc.file).toBe(path.parse(doc.file).name);
    }
  });

  test("pin the intended models and thinking levels", async () => {
    const docs = await agentDocs();
    const byName = new Map(docs.map(doc => [doc.frontmatter.name, doc]));
    expect(byName.get("omp-fusion-architect")?.frontmatter.model).toBe("anthropic/claude-fable-5");
    expect(byName.get("omp-fusion-builder")?.frontmatter.model).toBe("openai-codex/gpt-5.6-sol");
    expect(byName.get("omp-fusion-synthesizer")?.frontmatter.model).toBe("anthropic/claude-fable-5");
    expect(byName.get("omp-fusion-gate-designer")?.frontmatter.model).toBe("anthropic/claude-fable-5");
    expect(byName.get("omp-fusion-verifier")?.frontmatter.model).toBe("anthropic/claude-opus-4-8");
    expect(byName.get("omp-fusion-architect")?.frontmatter["thinking-level"]).toBe("high");
    expect(byName.get("omp-fusion-builder")?.frontmatter["thinking-level"]).toBe("medium");
    expect(byName.get("omp-fusion-synthesizer")?.frontmatter["thinking-level"]).toBe("high");
    expect(byName.get("omp-fusion-gate-designer")?.frontmatter["thinking-level"]).toBe("high");
    expect(byName.get("omp-fusion-verifier")?.frontmatter["thinking-level"]).toBe("medium");
  });

  test("grant each role only its exact read-only tool set", async () => {
    for (const doc of await agentDocs()) {
      const name = doc.frontmatter.name as FusionAgentName;
      expect(tools(doc.frontmatter), doc.file).toEqual(expectedTools[name]);
    }
  });

  test("declare each role's complete structured output contract", async () => {
    for (const doc of await agentDocs()) {
      const name = doc.frontmatter.name as FusionAgentName;
      expect(doc.frontmatter.output, doc.file).toEqual(expectedOutputs[name]);
    }
  });
});
