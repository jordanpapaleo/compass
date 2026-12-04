// The Anthropic-protocol endpoint under /anthropic: what the app's built-in
// "Compass gateway" chat connection (Claude Code with ANTHROPIC_BASE_URL)
// talks to. The upstream Anthropic API is a stubbed fetch.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Hono } from "hono";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const dataDir = mkdtempSync(join(tmpdir(), "compass-gw-test-"));
let app: Hono;
let readLog: (limit?: number) => Promise<Array<Record<string, unknown>>>;
let costUSD: (model: string, i: number, o: number, p?: string) => number | null;
const realFetch = globalThis.fetch;

beforeAll(async () => {
  // The data dir is read when the modules load.
  process.env.COMPASS_DATA_DIR = dataDir;
  const server = await import("./server.ts");
  ({ readLog } = (await import("./log.ts")) as never);
  ({ costUSD } = await import("./config.ts"));
  app = server.createApp();
});

afterAll(() => {
  rmSync(dataDir, { recursive: true, force: true });
});

beforeEach(() => {
  vi.stubEnv("ANTHROPIC_API_KEY", "sk-ant-test");
});

afterEach(() => {
  vi.unstubAllEnvs();
  globalThis.fetch = realFetch;
});

/** Stubs api.anthropic.com; records what it was sent. */
function stubUpstream(respond: () => Response) {
  const calls: Array<{ url: string; headers: Headers; body: Record<string, unknown> }> = [];
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(url),
      headers: new Headers(init?.headers),
      body: JSON.parse(String(init?.body)),
    });
    return respond();
  }) as typeof fetch;
  return calls;
}

/** An SSE body split mid-line, the way a network delivers it. */
function sse(text: string): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(text);
  const cut = [0, 37, 120, 260, bytes.length];
  let i = 0;
  return new ReadableStream({
    pull(controller) {
      if (i >= cut.length - 1) return controller.close();
      controller.enqueue(bytes.slice(cut[i], cut[i + 1]));
      i++;
    },
  });
}

const STREAM = [
  "event: message_start",
  'data: {"type":"message_start","message":{"id":"msg_1","type":"message","role":"assistant","content":[],"usage":{"input_tokens":1200,"output_tokens":1}}}',
  "",
  "event: content_block_delta",
  'data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"fix: null check"}}',
  "",
  "event: message_delta",
  'data: {"type":"message_delta","delta":{"stop_reason":"end_turn"},"usage":{"output_tokens":300}}',
  "",
  "event: message_stop",
  'data: {"type":"message_stop"}',
  "",
  "",
].join("\n");

const claudeCodeRequest = (body: Record<string, unknown>) =>
  new Request("http://localhost:4000/anthropic/v1/messages?beta=true", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": "unused",
      "anthropic-version": "2023-06-01",
      "anthropic-beta": "interleaved-thinking-2025-05-14,context-management-2025-06-27",
    },
    body: JSON.stringify(body),
  });

describe("GET /anthropic/v1/models", () => {
  it("lists the routed choice first, then the enabled Claude models", async () => {
    const res = await app.request("/anthropic/v1/models");
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      data: Array<{ id: string; display_name: string; type: string }>;
    };
    expect(body.data[0]).toMatchObject({ id: "compass/auto", type: "model" });
    expect(body.data[0]?.display_name).toMatch(/Auto/);
    const ids = body.data.map((m) => m.id);
    expect(ids).toContain("claude-sonnet-5");
    expect(ids.every((id) => id === "compass/auto" || id.startsWith("claude-"))).toBe(true);
    expect(body.data.find((m) => m.id === "claude-opus-4-8")?.display_name).toBe("Claude Opus 4.8");
  });

  it("leaves out a model switched off in Compass", async () => {
    await app.request("/v1/models/claude-opus-4-8", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ enabled: false }),
    });
    const body = (await (await app.request("/anthropic/v1/models")).json()) as {
      data: Array<{ id: string }>;
    };
    expect(body.data.map((m) => m.id)).not.toContain("claude-opus-4-8");
    await app.request("/v1/models/claude-opus-4-8", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ enabled: true }),
    });
  });

  it("lists nothing while Compass has no Anthropic key (nothing could run)", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const body = (await (await app.request("/anthropic/v1/models")).json()) as { data: unknown[] };
    expect(body.data).toEqual([]);
  });
});

describe("POST /anthropic/v1/messages", () => {
  it("routes compass/auto, forwards Claude Code's headers, streams through, and logs usage and cost", async () => {
    const calls = stubUpstream(
      () =>
        new Response(sse(STREAM), {
          status: 200,
          headers: { "content-type": "text/event-stream" },
        }),
    );
    const res = await app.fetch(
      claudeCodeRequest({
        model: "compass/auto",
        stream: true,
        max_tokens: 32000,
        messages: [
          {
            role: "user",
            content: [{ type: "text", text: "Write a commit message for: fixed null check" }],
          },
        ],
        tools: [{ name: "Bash", input_schema: { type: "object" } }],
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.text()).toBe(STREAM);

    expect(calls).toHaveLength(1);
    const [call] = calls;
    expect(call?.url).toBe("https://api.anthropic.com/v1/messages");
    expect(call?.headers.get("x-api-key")).toBe("sk-ant-test");
    expect(call?.headers.get("anthropic-beta")).toBe(
      "interleaved-thinking-2025-05-14,context-management-2025-06-27",
    );
    expect(call?.headers.get("anthropic-version")).toBe("2023-06-01");
    const model = call?.body.model as string;
    expect(model).toMatch(/^claude-/);
    expect(call?.body.tools).toEqual([{ name: "Bash", input_schema: { type: "object" } }]);

    const [entry] = await readLog(1);
    expect(entry).toMatchObject({
      model,
      provider: "anthropic",
      intent: "commit-message",
      status: "ok",
      stream: true,
      input_tokens: 1200,
      output_tokens: 300,
    });
    expect(entry?.cost_usd).toBe(costUSD(model, 1200, 300, "anthropic"));
  });

  it("passes an exact Claude model through, without streaming", async () => {
    const calls = stubUpstream(() =>
      Response.json({
        id: "msg_2",
        usage: { input_tokens: 10, output_tokens: 5 },
        stop_reason: "end_turn",
      }),
    );
    const res = await app.fetch(
      claudeCodeRequest({
        model: "claude-opus-4-8",
        max_tokens: 100,
        messages: [{ role: "user", content: "hi" }],
      }),
    );
    expect(res.status).toBe(200);
    expect(calls[0]?.body.model).toBe("claude-opus-4-8");
    const [entry] = await readLog(1);
    expect(entry).toMatchObject({
      model: "claude-opus-4-8",
      stream: false,
      input_tokens: 10,
      output_tokens: 5,
    });
  });

  it("an upstream error is passed through and logged as an error", async () => {
    stubUpstream(
      () =>
        new Response(
          '{"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}',
          {
            status: 529,
            headers: { "content-type": "application/json" },
          },
        ),
    );
    const res = await app.fetch(
      claudeCodeRequest({
        model: "compass/auto",
        stream: true,
        max_tokens: 100,
        messages: [{ role: "user", content: "hi" }],
      }),
    );
    expect(res.status).toBe(529);
    const [entry] = await readLog(1);
    expect(entry).toMatchObject({ status: "error", stream: true });
  });
});
