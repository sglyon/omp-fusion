import { describe, expect, test } from "bun:test";
import { YAML } from "bun";
import { readdir } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const mutating = new Set(["edit", "write", "bash", "ast_edit", "memory_edit"]);

async function agentDocs() {
  const names = (await readdir(path.join(root, "agents"))).filter(name => name.endsWith(".md"));
  return Promise.all(names.map(async file => {
    const text = await Bun.file(path.join(root, "agents", file)).text();
    const match = /^---\n([\s\S]*?)\n---\n([\s\S]+)$/.exec(text);
    expect(match, file).not.toBeNull();
    return { file, frontmatter: YAML.parse(match![1]) as Record<string, unknown>, body: match![2] };
  }));
}

describe("fusion agents", () => {
  test("pin the intended models and expose structured output", async () => {
    const docs = await agentDocs();
    const byName = new Map(docs.map(doc => [doc.frontmatter.name, doc]));
    expect(byName.get("fusion-architect")?.frontmatter.model).toBe("anthropic/claude-fable-5");
    expect(byName.get("fusion-builder")?.frontmatter.model).toBe("openai-codex/gpt-5.6-sol");
    expect(byName.get("fusion-synthesizer")?.frontmatter.model).toBe("anthropic/claude-fable-5");
    expect(byName.get("fusion-gate-designer")?.frontmatter.model).toBe("anthropic/claude-fable-5");
    expect(byName.get("fusion-verifier")?.frontmatter.model).toBe("anthropic/claude-opus-4-8");
    expect(byName.get("fusion-architect")?.frontmatter["thinking-level"]).toBe("high");
    expect(byName.get("fusion-builder")?.frontmatter["thinking-level"]).toBe("medium");
    expect(byName.get("fusion-synthesizer")?.frontmatter["thinking-level"]).toBe("high");
    expect(byName.get("fusion-gate-designer")?.frontmatter["thinking-level"]).toBe("high");
    expect(byName.get("fusion-verifier")?.frontmatter["thinking-level"]).toBe("medium");
    for (const doc of docs) expect(doc.frontmatter.output, doc.file).toBeDefined();
  });

  test("grant no mutating tools", async () => {
    for (const doc of await agentDocs()) {
      const tools = String(doc.frontmatter.tools ?? "").split(",").map(tool => tool.trim()).filter(Boolean);
      expect(tools.filter(tool => mutating.has(tool)), doc.file).toEqual([]);
    }
  });
});
