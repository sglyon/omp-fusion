import { describe, expect, test } from "bun:test";

import fusionPanels from "../extensions/fusion-panels";

type Handler = (event: unknown, context: FakeContext) => void;
type BusHandler = (payload: unknown) => void;
type WidgetFactory = () => { render(width: number): readonly string[] };

class FakeEventBus {
  readonly listeners = new Map<string, Set<BusHandler>>();

  on(channel: string, handler: BusHandler): () => void {
    let handlers = this.listeners.get(channel);
    if (!handlers) {
      handlers = new Set();
      this.listeners.set(channel, handlers);
    }
    handlers.add(handler);
    return () => handlers.delete(handler);
  }

  emit(channel: string, payload: unknown): void {
    for (const handler of this.listeners.get(channel) ?? []) handler(payload);
  }

  count(): number {
    return [...this.listeners.values()].reduce((total, handlers) => total + handlers.size, 0);
  }
}

interface FakeTimer {
  callback: () => void;
  repeat: boolean;
}

class FakeContext {
  readonly hasUI = true;
  readonly mode = "tui";
  readonly widgets = new Map<string, WidgetFactory>();
  readonly removedWidgets: string[] = [];
  readonly timers = new Set<FakeTimer>();
  readonly ui = {
    setWidget: (key: string, content: WidgetFactory | undefined): void => {
      if (content) {
        this.widgets.set(key, content);
        return;
      }
      this.widgets.delete(key);
      this.removedWidgets.push(key);
    },
  };

  setInterval(callback: () => void): FakeTimer {
    const timer = { callback, repeat: true };
    this.timers.add(timer);
    return timer;
  }

  setTimeout(callback: () => void): FakeTimer {
    const timer = { callback, repeat: false };
    this.timers.add(timer);
    return timer;
  }

  clearTimer(timer: FakeTimer): void {
    this.timers.delete(timer);
  }

  tickIntervals(): void {
    for (const timer of [...this.timers]) {
      if (timer.repeat) timer.callback();
    }
  }

  runTimeouts(): void {
    for (const timer of [...this.timers]) {
      if (timer.repeat) continue;
      this.timers.delete(timer);
      timer.callback();
    }
  }
}

function setup() {
  const bus = new FakeEventBus();
  const handlers = new Map<string, Handler[]>();
  const pi = {
    events: bus,
    on(event: string, handler: Handler): void {
      const current = handlers.get(event) ?? [];
      current.push(handler);
      handlers.set(event, current);
    },
  };
  fusionPanels(pi as never);

  return {
    bus,
    emitSession(event: string, context: FakeContext): void {
      for (const handler of handlers.get(event) ?? []) handler({}, context);
    },
  };
}

function lifecycle(
  bus: FakeEventBus,
  id: string,
  agent: string,
  parentToolCallId: string | undefined,
  index: number,
  status: "started" | "completed" | "failed" | "aborted",
): void {
  bus.emit("task:subagent:lifecycle", {
    id,
    agent,
    parentToolCallId,
    index,
    status,
  });
}

function delta(
  bus: FakeEventBus,
  id: string,
  type: "text_delta" | "thinking_delta",
  value: string,
): void {
  bus.emit("task:subagent:event", {
    id,
    event: {
      type: "message_update",
      assistantMessageEvent: { type, delta: value },
    },
  });
}

function render(context: FakeContext, invocation: string, width = 120): string {
  const factory = context.widgets.get(`omp-fusion-panels:${invocation}`);
  expect(factory).toBeDefined();
  if (!factory) throw new Error(`Missing widget for invocation ${invocation}`);
  return factory().render(width).join("\n");
}

describe("fusion streaming panels", () => {
  test("keeps concurrent task invocations and exact agent streams isolated", () => {
    const { bus, emitSession } = setup();
    const context = new FakeContext();
    emitSession("session_start", context);

    lifecycle(bus, "architect-a", "omp-fusion-architect", "call-a", 0, "started");
    lifecycle(bus, "builder-a", "omp-fusion-builder", "call-a", 1, "started");
    lifecycle(bus, "verifier-b", "omp-fusion-verifier", "call-b", 0, "started");

    delta(bus, "architect-a", "text_delta", "architect stream");
    delta(bus, "verifier-b", "thinking_delta", "verifier thought");
    delta(bus, "unknown-agent", "text_delta", "must not appear");
    bus.emit("task:subagent:progress", {
      parentToolCallId: "call-a",
      agent: "omp-fusion-builder",
      progress: {
        id: "builder-a",
        status: "running",
        resolvedModel: "openai-codex/gpt-5.6-sol",
        currentTool: "read",
        recentOutput: ["builder output"],
        tokens: 1234,
        cost: 0.0123,
        durationMs: 2500,
      },
    });
    context.tickIntervals();

    const callA = render(context, "call-a");
    const callB = render(context, "call-b");
    expect(callA).toContain("architect stream");
    expect(callA).toContain("builder output");
    expect(callA).toContain("openai-codex/gpt-5.6-sol");
    expect(callA).not.toContain("verifier thought");
    expect(callA).not.toContain("must not appear");
    expect(callB).toContain("verifier thought");
    expect(callB).not.toContain("architect stream");
  });

  test("requires matching invocation correlation before accepting terminal events", () => {
    const { bus, emitSession } = setup();
    const context = new FakeContext();
    emitSession("session_start", context);

    lifecycle(bus, "architect", "omp-fusion-architect", "call", 0, "started");
    lifecycle(bus, "builder", "omp-fusion-builder", "call", 1, "started");
    lifecycle(bus, "architect", "omp-fusion-architect", "other-call", 0, "completed");
    lifecycle(bus, "builder", "omp-fusion-builder", "call", 1, "failed");
    context.runTimeouts();
    expect(context.widgets.has("omp-fusion-panels:call")).toBe(true);

    lifecycle(bus, "architect", "omp-fusion-architect", "call", 0, "completed");
    expect(context.widgets.has("omp-fusion-panels:call")).toBe(true);
    context.runTimeouts();
    expect(context.widgets.has("omp-fusion-panels:call")).toBe(false);
    expect(context.timers.size).toBe(0);
  });

  test("moves a reused agent id without letting old teardown erase new correlation", () => {
    const { bus, emitSession } = setup();
    const context = new FakeContext();
    emitSession("session_start", context);

    lifecycle(bus, "reused", "omp-fusion-architect", "old-call", 0, "started");
    lifecycle(bus, "reused", "omp-fusion-architect", "old-call", 0, "completed");
    lifecycle(bus, "reused", "omp-fusion-architect", "new-call", 0, "started");
    delta(bus, "reused", "text_delta", "new invocation stream");
    context.runTimeouts();

    expect(context.widgets.has("omp-fusion-panels:old-call")).toBe(false);
    expect(render(context, "new-call")).toContain("new invocation stream");

    lifecycle(bus, "reused", "omp-fusion-architect", "new-call", 0, "completed");
    context.runTimeouts();
    expect(context.widgets.has("omp-fusion-panels:new-call")).toBe(false);
  });

  test("reports hidden agents and preserves Unicode at the stream buffer boundary", () => {
    const { bus, emitSession } = setup();
    const context = new FakeContext();
    emitSession("session_start", context);

    for (let index = 0; index < 6; index += 1) {
      lifecycle(bus, `agent-${index}`, "omp-fusion-builder", "wide-call", index, "started");
    }
    delta(bus, "agent-0", "text_delta", `😀${"x".repeat(8191)}`);

    const output = render(context, "wide-call", 400);
    expect(output).toContain("+1 more agents");
    expect(output).not.toContain("\udc00");
  });

  test("ignores unrelated agents and calls without an invocation id", () => {
    const { bus, emitSession } = setup();
    const context = new FakeContext();
    emitSession("session_start", context);

    lifecycle(bus, "generic", "scout", "call", 0, "started");
    lifecycle(bus, "fusion", "omp-fusion-architect", undefined, 0, "started");

    expect(context.widgets.size).toBe(0);
    expect(context.timers.size).toBe(0);
  });

  test("clears widgets and timers on switch and unsubscribes on shutdown", () => {
    const { bus, emitSession } = setup();
    const first = new FakeContext();
    const second = new FakeContext();
    emitSession("session_start", first);
    lifecycle(bus, "first", "omp-fusion-architect", "first-call", 0, "started");

    emitSession("session_before_switch", first);
    expect(first.widgets.size).toBe(0);
    expect(first.timers.size).toBe(0);

    emitSession("session_switch", second);
    lifecycle(bus, "second", "omp-fusion-builder", "second-call", 0, "started");
    expect(second.widgets.size).toBe(1);
    expect(bus.count()).toBe(3);

    emitSession("session_shutdown", second);
    expect(second.widgets.size).toBe(0);
    expect(second.timers.size).toBe(0);
    expect(bus.count()).toBe(0);

    lifecycle(bus, "late", "omp-fusion-architect", "late-call", 0, "started");
    expect(second.widgets.size).toBe(0);
  });
});
