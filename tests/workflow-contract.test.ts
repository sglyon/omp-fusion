import { describe, expect, test } from "bun:test";
import { YAML } from "bun";
import { readdir } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const text = (relative: string) => Bun.file(path.join(root, relative)).text();

function frontmatter(document: string): Record<string, unknown> {
  const match = document.match(/^---\n([\s\S]*?)\n---\n/);
  expect(match).not.toBeNull();
  return YAML.parse(match![1]) as Record<string, unknown>;
}

describe("fusion workflows", () => {
  test("opinion issues one exact two-item task batch", async () => {
    const skill = await text("skills/model-opinion/SKILL.md");
    const batchBlock = /```yaml\n([\s\S]*?)\n```/.exec(skill);

    expect(batchBlock).not.toBeNull();
    expect(YAML.parse(batchBlock![1])).toEqual({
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
    expect(skill).not.toContain("outputSchema");
    expect(skill).toContain("declared output schema");
    expect(skill).toContain("identical request text");
    expect(skill).toContain("shared repository context");
    expect(skill).toContain("Do not invoke `write`, `edit`, or `bash`");
    expect(skill).toContain("Do not grant or request write-capable tools");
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
  });

  test("opinion preserves attribution without host synthesis", async () => {
    const skill = await text("skills/model-opinion/SKILL.md");

    expect(skill).toContain("/opinion <question or task>");
    expect(skill).toContain("ARCHITECT — claude-fable-5");
    expect(skill).toContain("BUILDER — gpt-5.6-sol");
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
    expect(skill).toContain(`SYNTHESIS — claude-fable-5
<exact tool-reported failure>

ARCHITECT — claude-fable-5
<intact Architect Stage 1 report>

BUILDER — gpt-5.6-sol
<intact Builder Stage 1 report>`);
    expect(skill).toContain("Do not retry, repair, or author a host synthesis");
  });

  test("fusion renders semantic attribution violations with a deterministic claim list", async () => {
    const skill = await text("skills/model-fusion/SKILL.md");

    expect(skill).toContain(`SYNTHESIS — claude-fable-5
INVALID SYNTHESIS — attribution postcondition violated
- <expected source>: <claim identifier if present, otherwise exact claim string>

ARCHITECT — claude-fable-5
<intact Architect Stage 1 report>

BUILDER — gpt-5.6-sol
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
});
