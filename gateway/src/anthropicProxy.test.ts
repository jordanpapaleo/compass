import { describe, expect, it, vi } from "vitest";
import { anthropicToText, pickAnthropicModel, usageTap } from "./anthropicProxy.ts";
import type { RoutingDecision } from "./types.ts";

const base: RoutingDecision = {
  intent: "coding",
  intent_source: "detected",
  provider: "openai",
  model: "gpt-5.4",
  rule: "intent-tier:coding→balanced",
  tier: "balanced",
  reason: [],
  estimated_input_tokens: 10,
};

describe("anthropicToText", () => {
  it("flattens string and block content, keeps system", () => {
    const msgs = anthropicToText("You are helpful", [
      { role: "user", content: "hello" },
      { role: "assistant", content: [{ type: "text", text: "hi there" }] },
      { role: "user", content: [{ type: "text", text: "write a commit message" }] },
    ]);
    expect(msgs[0]).toEqual({ role: "system", content: "You are helpful" });
    expect(msgs[3]).toEqual({ role: "user", content: "write a commit message" });
  });

  it("extracts text from tool_result blocks", () => {
    const msgs = anthropicToText(undefined, [
      { role: "user", content: [{ type: "tool_result", content: [{ type: "text", text: "42 tests passed" }] }] },
    ]);
    expect(msgs[0]?.content).toContain("42 tests passed");
  });

  it("never returns an empty array", () => {
    expect(anthropicToText(undefined, []).length).toBe(1);
  });
});

describe("pickAnthropicModel", () => {
  it("maps a non-anthropic tier pick to the Claude model for that tier", () => {
    expect(pickAnthropicModel(base)).toBe("claude-sonnet-5"); // balanced
    expect(pickAnthropicModel({ ...base, tier: "cheap" })).toBe("claude-haiku-4-5");
    expect(pickAnthropicModel({ ...base, tier: "premium" })).toBe("claude-opus-5");
  });

  it("honors an explicit Claude model (passthrough)", () => {
    expect(
      pickAnthropicModel({ ...base, provider: "anthropic", model: "claude-opus-4-8", rule: "passthrough" }),
    ).toBe("claude-opus-4-8");
  });

  it("defaults to balanced when tier is absent", () => {
    expect(pickAnthropicModel({ ...base, tier: undefined })).toBe("claude-sonnet-5");
  });
});

describe("usageTap", () => {
  const enc = new TextEncoder();
  const start =
    'data: {"type":"message_start","message":{"usage":{"input_tokens":50,"output_tokens":1}}}\n\n';

  it("reports usage once a stream ends, even split mid-line", async () => {
    let got: unknown = "not called";
    const tap = usageTap(async (u) => {
      got = u;
    });
    const out = new Response(
      new ReadableStream({
        start(c) {
          c.enqueue(enc.encode(start.slice(0, 30)));
          c.enqueue(enc.encode(start.slice(30)));
          c.enqueue(
            enc.encode('data: {"type":"message_delta","delta":{"stop_reason":"tool_use"},'),
          );
          c.enqueue(enc.encode('"usage":{"output_tokens":42}}\n\n'));
          c.close();
        },
      }).pipeThrough(tap),
    );
    expect(await out.text()).toContain("message_delta");
    expect(got).toEqual({ inputTokens: 50, outputTokens: 42, stopReason: "tool_use" });
  });

  it("still reports when the client stops reading (a stopped chat)", async () => {
    let got: unknown = "not called";
    const tap = usageTap(async (u) => {
      got = u;
    });
    const reader = new ReadableStream({
      start(c) {
        c.enqueue(enc.encode(start));
      },
    })
      .pipeThrough(tap)
      .getReader();
    await reader.read();
    await reader.cancel();
    await vi.waitFor(() =>
      expect(got).toEqual({ inputTokens: 50, outputTokens: 1, stopReason: null }),
    );
  });
});
