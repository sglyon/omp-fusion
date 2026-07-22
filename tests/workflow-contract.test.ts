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
});
