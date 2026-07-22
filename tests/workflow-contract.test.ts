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
  test("opinion fans out to two read-only model roles", async () => {
    const skill = await text("skills/model-opinion/SKILL.md");

    expect(skill).toContain("fusion-architect");
    expect(skill).toContain("fusion-builder");
    expect(skill).toContain("one task batch");
    expect(skill).toContain("identical request text");
    expect(skill).toContain("shared repository context");
    expect(skill.match(/schemaMode: "strict"/g)).toHaveLength(2);
    expect(skill.match(/^\s+task: request$/gm)).toHaveLength(2);
    expect(skill).toContain("Do not invoke `write`, `edit`, or `bash`");
    expect(skill).toContain("Do not grant or request write-capable tools");

    for (const field of ["recommendation", "reasoning", "evidence", "risks", "confidence"]) {
      expect(skill).toContain(field);
    }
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
    expect(skill).toContain("exact string equality");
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
