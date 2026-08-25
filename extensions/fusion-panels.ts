import type { ExtensionAPI, ExtensionContext } from "@oh-my-pi/pi-coding-agent";

const EVENT_CHANNEL = "task:subagent:event";
const PROGRESS_CHANNEL = "task:subagent:progress";
const LIFECYCLE_CHANNEL = "task:subagent:lifecycle";
const AGENT_PREFIX = "omp-fusion-";
const WIDGET_PREFIX = "omp-fusion-panels:";
const REFRESH_MS = 150;
const FINAL_PANEL_MS = 1_200;
const MIN_COLUMN_WIDTH = 34;
const PANEL_ROWS = 8;
const MAX_VISIBLE_AGENTS = 5;
const STREAM_BUFFER_CHARS = 8_192;

type TerminalStatus = "completed" | "failed" | "aborted";
type RunStatus = "pending" | "running" | TerminalStatus;
type ExtensionTimer = Parameters<ExtensionContext["clearTimer"]>[0];

interface AgentPanel {
  id: string;
  agent: string;
  index: number;
  status: RunStatus;
  model?: string;
  currentTool?: string;
  currentToolArgs?: string;
  recentOutput: string[];
  streamText: string;
  streamThinking: string;
  tokens: number;
  cost: number;
  durationMs: number;
}

interface InvocationPanel {
  id: string;
  agents: Map<string, AgentPanel>;
  removalTimer?: ExtensionTimer;
}

function object(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function number(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function sanitize(value: string): string {
  let result = "";
  for (let index = 0; index < value.length; ) {
    const code = value.charCodeAt(index);
    if (code === 27) {
      const marker = value[index + 1];
      if (marker === "[") {
        index += 2;
        while (index < value.length) {
          const sequenceCode = value.charCodeAt(index);
          index += 1;
          if (sequenceCode >= 0x40 && sequenceCode <= 0x7e) break;
        }
        continue;
      }
      if (marker === "]") {
        index += 2;
        while (index < value.length) {
          const sequenceCode = value.charCodeAt(index);
          if (sequenceCode === 7) {
            index += 1;
            break;
          }
          if (sequenceCode === 27 && value[index + 1] === "\\") {
            index += 2;
            break;
          }
          index += 1;
        }
        continue;
      }
      index += 1;
      continue;
    }
    if (code === 9) {
      result += "  ";
    } else if (code === 10 || (code >= 32 && code !== 127)) {
      result += value[index];
    } else {
      result += " ";
    }
    index += 1;
  }
  return result;
}

function charWidth(char: string): number {
  const code = char.codePointAt(0) ?? 0;
  if (/\p{Mark}/u.test(char) || code === 0x200d || (code >= 0xfe00 && code <= 0xfe0f)) {
    return 0;
  }
  if (
    code >= 0x1100 &&
    (code <= 0x115f ||
      code === 0x2329 ||
      code === 0x232a ||
      (code >= 0x2e80 && code <= 0xa4cf && code !== 0x303f) ||
      (code >= 0xac00 && code <= 0xd7a3) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xfe10 && code <= 0xfe19) ||
      (code >= 0xfe30 && code <= 0xfe6f) ||
      (code >= 0xff00 && code <= 0xff60) ||
      (code >= 0xffe0 && code <= 0xffe6) ||
      (code >= 0x1f300 && code <= 0x1faff) ||
      (code >= 0x20000 && code <= 0x3fffd))
  ) {
    return 2;
  }
  return 1;
}

function visibleWidth(value: string): number {
  let width = 0;
  for (const char of value) width += charWidth(char);
  return width;
}

function truncate(value: string, width: number): string {
  const safe = sanitize(value.replace(/\s+/g, " ").trim());
  if (width <= 0) return "";
  if (visibleWidth(safe) <= width) return safe;

  const target = Math.max(0, width - 1);
  let result = "";
  let used = 0;
  for (const char of safe) {
    const next = charWidth(char);
    if (used + next > target) break;
    result += char;
    used += next;
  }
  return `${result}…`;
}

function pad(value: string, width: number): string {
  const fitted = truncate(value, width);
  return `${fitted}${" ".repeat(Math.max(0, width - visibleWidth(fitted)))}`;
}

function labelFor(agent: string): string {
  return agent.slice(AGENT_PREFIX.length).replace(/-/g, " ").toUpperCase();
}

function streamLines(agent: AgentPanel): string[] {
  const source = agent.streamText || agent.streamThinking;
  if (source) {
    const prefix = agent.streamText ? "> " : "think> ";
    return sanitize(source)
      .split("\n")
      .filter((line) => line.trim())
      .slice(-3)
      .map((line) => `${prefix}${line}`);
  }
  return agent.recentOutput.slice(-3).map((line) => `> ${line}`);
}

function renderAgent(agent: AgentPanel, width: number): string[] {
  const tool = agent.currentTool
    ? `tool: ${agent.currentTool}${agent.currentToolArgs ? ` ${agent.currentToolArgs}` : ""}`
    : "tool: —";
  const tokens =
    agent.tokens >= 1_000_000
      ? `${(agent.tokens / 1_000_000).toFixed(1)}m`
      : agent.tokens >= 1_000
        ? `${(agent.tokens / 1_000).toFixed(1)}k`
        : String(Math.max(0, Math.round(agent.tokens)));
  const duration =
    agent.durationMs >= 60_000
      ? `${(agent.durationMs / 60_000).toFixed(1)}m`
      : `${(agent.durationMs / 1_000).toFixed(1)}s`;
  const metrics = `${tokens} tok | $${agent.cost.toFixed(4)} | ${duration}`;
  const output = streamLines(agent);
  const rows = [
    `[${labelFor(agent.agent)}] ${agent.status}`,
    agent.model ?? "model: resolving",
    tool,
    metrics,
    "─".repeat(Math.max(1, width)),
    ...(output.length > 0 ? output : ["waiting for output…"]),
  ];
  while (rows.length < PANEL_ROWS) rows.push("");
  return rows.slice(0, PANEL_ROWS).map((line) => truncate(line, width));
}

function renderInvocation(invocation: InvocationPanel, width: number): readonly string[] {
  const agents = [...invocation.agents.values()]
    .sort((left, right) => left.index - right.index || left.id.localeCompare(right.id))
    .slice(0, MAX_VISIBLE_AGENTS);
  if (agents.length === 0 || width <= 0) return [];

  const gutter = " │ ";
  const columnWidth = Math.floor((width - gutter.length * (agents.length - 1)) / agents.length);
  if (columnWidth >= MIN_COLUMN_WIDTH) {
    const columns = agents.map((agent) => renderAgent(agent, columnWidth));
    const rows = Array.from({ length: PANEL_ROWS }, (_, row) =>
      columns
        .map((column, index) =>
          index === columns.length - 1
            ? truncate(column[row] ?? "", columnWidth)
            : pad(column[row] ?? "", columnWidth),
        )
        .join(gutter),
    );
    if (invocation.agents.size > agents.length) {
      rows.push(truncate(`+${invocation.agents.size - agents.length} more agents`, width));
    }
    return rows;
  }

  const rows = agents.flatMap((agent) => {
    const outputLines = streamLines(agent);
    const output = outputLines[outputLines.length - 1] ?? "waiting for output…";
    const tool = agent.currentTool ? ` | ${agent.currentTool}` : "";
    return [
      truncate(`[${labelFor(agent.agent)}] ${agent.status}${tool}`, width),
      truncate(output, width),
    ];
  });
  if (invocation.agents.size > agents.length) {
    rows.push(truncate(`+${invocation.agents.size - agents.length} more agents`, width));
  }
  return rows;
}

class FusionPanelController {
  readonly #invocations = new Map<string, InvocationPanel>();
  readonly #agentInvocations = new Map<string, string>();
  readonly #unsubscribe: Array<() => void> = [];
  #context?: ExtensionContext;
  #refreshTimer?: ExtensionTimer;
  #closed = false;

  constructor(pi: ExtensionAPI) {
    this.#unsubscribe.push(
      pi.events.on(LIFECYCLE_CHANNEL, (payload) => this.#onLifecycle(payload)),
      pi.events.on(PROGRESS_CHANNEL, (payload) => this.#onProgress(payload)),
      pi.events.on(EVENT_CHANNEL, (payload) => this.#onEvent(payload)),
    );
  }

  attach(context: ExtensionContext): void {
    if (this.#closed) return;
    if (this.#context && this.#context !== context) this.#reset(this.#context);
    this.#context = context;
  }

  reset(): void {
    if (this.#context) this.#reset(this.#context);
  }

  shutdown(): void {
    if (this.#closed) return;
    this.#closed = true;
    this.reset();
    for (const unsubscribe of this.#unsubscribe.splice(0)) unsubscribe();
    this.#context = undefined;
  }

  #interactiveContext(): ExtensionContext | undefined {
    const context = this.#context;
    return !this.#closed && context?.hasUI === true && context.mode === "tui" ? context : undefined;
  }

  #onLifecycle(payload: unknown): void {
    const context = this.#interactiveContext();
    if (!context) return;
    const value = object(payload);
    const id = text(value?.id);
    const agent = text(value?.agent);
    const parentToolCallId = text(value?.parentToolCallId);
    const status = text(value?.status);
    const index = number(value?.index);
    if (!id || !agent || !parentToolCallId || index === undefined || !status) return;

    if (status === "started") {
      if (!agent.startsWith(AGENT_PREFIX)) return;
      const previousInvocationId = this.#agentInvocations.get(id);
      if (previousInvocationId && previousInvocationId !== parentToolCallId) {
        const previousInvocation = this.#invocations.get(previousInvocationId);
        previousInvocation?.agents.delete(id);
        if (previousInvocation?.agents.size === 0) {
          this.#removeInvocation(previousInvocationId);
        }
      }
      let invocation = this.#invocations.get(parentToolCallId);
      if (!invocation) {
        invocation = { id: parentToolCallId, agents: new Map() };
        this.#invocations.set(parentToolCallId, invocation);
      }
      if (invocation.removalTimer) {
        context.clearTimer(invocation.removalTimer);
        invocation.removalTimer = undefined;
      }
      invocation.agents.set(id, {
        id,
        agent,
        index,
        status: "running",
        recentOutput: [],
        streamText: "",
        streamThinking: "",
        tokens: 0,
        cost: 0,
        durationMs: 0,
      });
      this.#agentInvocations.set(id, parentToolCallId);
      this.#startRefresh();
      this.#render(parentToolCallId);
      return;
    }

    if (status !== "completed" && status !== "failed" && status !== "aborted") return;
    const invocationId = this.#agentInvocations.get(id);
    if (invocationId !== parentToolCallId) return;
    const invocation = this.#invocations.get(invocationId);
    const panel = invocation?.agents.get(id);
    if (!invocation || !panel || panel.agent !== agent) return;
    panel.status = status;
    this.#render(invocationId);
    if (
      [...invocation.agents.values()].every(
        (item) =>
          item.status === "completed" || item.status === "failed" || item.status === "aborted",
      )
    ) {
      this.#scheduleRemoval(invocation);
    }
  }

  #onProgress(payload: unknown): void {
    if (!this.#interactiveContext()) return;
    const value = object(payload);
    const parentToolCallId = text(value?.parentToolCallId);
    const agent = text(value?.agent);
    const progress = object(value?.progress);
    const id = text(progress?.id);
    if (!parentToolCallId || !agent || !id) return;
    if (this.#agentInvocations.get(id) !== parentToolCallId) return;
    const panel = this.#invocations.get(parentToolCallId)?.agents.get(id);
    if (!panel || panel.agent !== agent) return;

    const status = text(progress?.status);
    if (
      status === "pending" ||
      status === "running" ||
      status === "completed" ||
      status === "failed" ||
      status === "aborted"
    ) {
      panel.status = status;
    }
    panel.model = text(progress?.resolvedModel) ?? panel.model;
    panel.currentTool = text(progress?.currentTool);
    panel.currentToolArgs = text(progress?.currentToolArgs);
    panel.tokens = number(progress?.tokens) ?? panel.tokens;
    panel.cost = number(progress?.cost) ?? panel.cost;
    panel.durationMs = number(progress?.durationMs) ?? panel.durationMs;
    if (Array.isArray(progress?.recentOutput)) {
      panel.recentOutput = progress.recentOutput
        .filter((line): line is string => typeof line === "string")
        .slice(0, 8)
        .reverse();
    }
  }

  #onEvent(payload: unknown): void {
    if (!this.#interactiveContext()) return;
    const value = object(payload);
    const id = text(value?.id);
    if (!id) return;
    const invocationId = this.#agentInvocations.get(id);
    const panel = invocationId ? this.#invocations.get(invocationId)?.agents.get(id) : undefined;
    if (!panel) return;

    const event = object(value?.event);
    if (event?.type === "message_end") {
      panel.streamText = "";
      panel.streamThinking = "";
      return;
    }
    if (event?.type !== "message_update") return;
    const update = object(event.assistantMessageEvent);
    const updateType = text(update?.type);
    if (updateType === "text_start") panel.streamText = "";
    if (updateType === "thinking_start") panel.streamThinking = "";
    if (updateType === "text_delta") {
      panel.streamText = this.#append(panel.streamText, text(update?.delta));
    }
    if (updateType === "thinking_delta") {
      panel.streamThinking = this.#append(panel.streamThinking, text(update?.delta));
    }
  }

  #append(current: string, delta: string | undefined): string {
    if (!delta) return current;
    const buffer = `${current}${delta}`.slice(-STREAM_BUFFER_CHARS);
    const firstCodeUnit = buffer.charCodeAt(0);
    return firstCodeUnit >= 0xdc00 && firstCodeUnit <= 0xdfff ? buffer.slice(1) : buffer;
  }

  #startRefresh(): void {
    const context = this.#interactiveContext();
    if (this.#refreshTimer || !context) return;
    this.#refreshTimer = context.setInterval(() => this.#renderAll(), REFRESH_MS);
  }

  #renderAll(): void {
    for (const invocationId of [...this.#invocations.keys()]) this.#render(invocationId);
  }

  #render(invocationId: string): void {
    const context = this.#interactiveContext();
    if (!context) return;
    const invocation = this.#invocations.get(invocationId);
    if (!invocation) return;
    try {
      context.ui.setWidget(
        `${WIDGET_PREFIX}${invocationId}`,
        () => ({ render: (width: number) => renderInvocation(invocation, width) }),
        { placement: "aboveEditor" },
      );
    } catch {
      this.#removeInvocation(invocationId);
    }
  }

  #scheduleRemoval(invocation: InvocationPanel): void {
    const context = this.#interactiveContext();
    if (!context || invocation.removalTimer) return;
    invocation.removalTimer = context.setTimeout(
      () => this.#removeInvocation(invocation.id),
      FINAL_PANEL_MS,
    );
  }

  #removeInvocation(invocationId: string): void {
    const invocation = this.#invocations.get(invocationId);
    if (!invocation) return;
    if (invocation.removalTimer && this.#context) {
      this.#context.clearTimer(invocation.removalTimer);
    }
    try {
      this.#context?.ui.setWidget(`${WIDGET_PREFIX}${invocationId}`, undefined, {
        placement: "aboveEditor",
      });
    } catch {
      // Widget teardown is best-effort; state cleanup below is authoritative.
    }
    for (const id of invocation.agents.keys()) {
      if (this.#agentInvocations.get(id) === invocationId) {
        this.#agentInvocations.delete(id);
      }
    }
    this.#invocations.delete(invocationId);
    if (this.#invocations.size === 0 && this.#refreshTimer && this.#context) {
      this.#context.clearTimer(this.#refreshTimer);
      this.#refreshTimer = undefined;
    }
  }

  #reset(context: ExtensionContext): void {
    if (this.#refreshTimer) {
      context.clearTimer(this.#refreshTimer);
      this.#refreshTimer = undefined;
    }
    for (const invocation of this.#invocations.values()) {
      if (invocation.removalTimer) context.clearTimer(invocation.removalTimer);
      try {
        context.ui.setWidget(`${WIDGET_PREFIX}${invocation.id}`, undefined, {
          placement: "aboveEditor",
        });
      } catch {
        // Continue tearing down the remaining invocation state.
      }
    }
    this.#invocations.clear();
    this.#agentInvocations.clear();
  }
}

export default function fusionPanels(pi: ExtensionAPI): void {
  const controller = new FusionPanelController(pi);
  pi.on("session_start", (_event, context) => controller.attach(context));
  pi.on("session_before_switch", () => controller.reset());
  pi.on("session_switch", (_event, context) => controller.attach(context));
  pi.on("session_shutdown", () => controller.shutdown());
}
