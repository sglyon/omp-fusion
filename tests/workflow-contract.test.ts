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

Read and follow \`skill://model-boardroom\` for this request:

{{ARGUMENTS}}
`);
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
          agent: "omp-fusion-fable-member",
          task: "roomTask",
          schemaMode: "strict",
        },
        {
          name: "BoardOperator",
          agent: "omp-fusion-sol-member",
          task: "roomTask",
          schemaMode: "strict",
        },
        {
          name: "BoardSkeptic",
          agent: "omp-fusion-fable-member",
          task: "roomTask",
          schemaMode: "strict",
        },
        {
          name: "BoardCustomerAdvocate",
          agent: "omp-fusion-sol-member",
          task: "roomTask",
          schemaMode: "strict",
        },
        {
          name: "BoardRiskOfficer",
          agent: "omp-fusion-opus-member",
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
      "`fable` maps to `omp-fusion-fable-member`, `sol` maps to `omp-fusion-sol-member`, and `opus` maps to `omp-fusion-opus-member`",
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
    expect(skill).not.toMatch(/to:\s*["']all["']/);
    expect(skill).toContain("No self-directed, unsolicited, delegated, or descendant messages");
  });

  test("boardroom uses the exact message envelope and native reply correlation", async () => {
    const skill = await text("skills/model-boardroom/SKILL.md");

    expect(skill).toContain(`ROOM <invocation-id>
ROUND <number>
TYPE <message-type>
THREAD <stable-thread-id>
TO <exact-agent-id>

<body>`);
    expect(skill).toContain("native `replyTo` is authoritative");
    expect(skill).toContain(
      "A delivery receipt proves delivery only, never a substantive response",
    );
    expect(skill).toContain("Maintain a chair-owned response ledger");
    expect(skill).toContain(
      "Wrong room, round, sender, recipient, type, or thread is a protocol violation",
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
      "Each challenged seat sends exactly one answer with native `replyTo`",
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

  test("boardroom skill contains only its declarative contract", async () => {
    const entries = await readdir(path.join(root, "skills/model-boardroom"));
    const skill = await text("skills/model-boardroom/SKILL.md");

    expect(entries).toEqual(["SKILL.md"]);
    expect(skill).toContain("native declarative orchestration only");
    expect(skill).toContain(
      "No executable parser, custom runtime, subprocess orchestration, or second message bus",
    );
  });
});
