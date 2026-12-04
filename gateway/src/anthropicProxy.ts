/**
 * Anthropic Messages API (/v1/messages) support — the "Claude Code" endpoint.
 *
 * Claude Code and Anthropic-SDK clients speak Anthropic's protocol, not the
 * OpenAI one. This endpoint lets them route through Compass: it detects intent,
 * routes among Claude models by tier/preference, and proxies the request **raw**
 * to api.anthropic.com — so tools, thinking, and streaming keep full fidelity.
 *
 * Cross-protocol routing (Anthropic request → a non-Anthropic provider) would
 * require translating tool use and is out of scope; /v1/messages stays on Claude
 * models. The router still picks WHICH Claude model by intent + your sliders.
 */

import { TIER_MODELS } from "./config.ts";
import type { ChatMessage, RoutingDecision } from "./types.ts";

interface AnthropicTextBlock {
  type: string;
  text?: string;
  content?: unknown;
}

/** Extract plain text from an Anthropic content value (string or block array). */
function blockText(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .map((b) => {
      const block = b as AnthropicTextBlock;
      if (block.type === "text" && typeof block.text === "string") return block.text;
      // tool_result content can itself be a string or blocks
      if (block.type === "tool_result") return blockText(block.content);
      return "";
    })
    .filter(Boolean)
    .join("\n");
}

/**
 * Reduce an Anthropic request to Compass's simple {role, content} messages for
 * intent detection (system prompt included as a system message).
 */
export function anthropicToText(
  system: unknown,
  messages: Array<{ role: string; content: unknown }>,
): ChatMessage[] {
  const out: ChatMessage[] = [];
  const sys = blockText(system);
  if (sys) out.push({ role: "system", content: sys });
  for (const m of messages) {
    const role = m.role === "assistant" ? "assistant" : "user";
    out.push({ role, content: blockText(m.content) });
  }
  // Never hand back an empty array — intent detection needs at least one turn.
  return out.length ? out : [{ role: "user", content: "" }];
}

/** Which Claude model to actually call, given a routing decision. */
export function pickAnthropicModel(decision: RoutingDecision): string {
  // Passthrough / override / tier pick that already landed on Anthropic: honor it.
  if (decision.provider === "anthropic" && /^claude-/i.test(decision.model)) return decision.model;
  // Intent-routed to a non-Anthropic provider: use the Claude model for that tier.
  return TIER_MODELS.anthropic[decision.tier ?? "balanced"];
}

/** The model id that asks Compass to route by intent. */
export const AUTO_MODEL = "compass/auto";

/** "claude-opus-4-8" → "Claude Opus 4.8". */
export function claudeDisplayName(id: string): string {
  const words = id.split("-");
  const firstNum = words.findIndex((w) => /^\d+$/.test(w));
  const name = (firstNum < 0 ? words : words.slice(0, firstNum)).map(
    (w) => w.charAt(0).toUpperCase() + w.slice(1),
  );
  const version = firstNum < 0 ? [] : [words.slice(firstNum).join(".")];
  return [...name, ...version].join(" ");
}

/**
 * The Anthropic-format model list (`GET /anthropic/v1/models`): the routed
 * choice first, then every enabled Claude model — the only models this
 * endpoint can run. Empty while Compass has no Anthropic key, so a client
 * offers nothing that would fail.
 */
export function anthropicModelListing(
  models: Array<{ model: string; provider: string; enabled: boolean }>,
  anthropicConfigured: boolean,
) {
  const data = !anthropicConfigured
    ? []
    : [
        { type: "model", id: AUTO_MODEL, display_name: "Auto (Compass routes by intent)" },
        ...models
          .filter((m) => m.provider === "anthropic" && m.enabled)
          .map((m) => ({ type: "model", id: m.model, display_name: claudeDisplayName(m.model) })),
      ];
  return {
    data,
    has_more: false,
    first_id: data[0]?.id ?? null,
    last_id: data.at(-1)?.id ?? null,
  };
}

export interface StreamUsage {
  inputTokens: number;
  outputTokens: number;
  stopReason: string | null;
}

/**
 * Passes an Anthropic SSE stream through unchanged while reading its usage
 * (`message_start` carries input tokens, `message_delta` the running output
 * count). `onDone` runs once when the stream ends or the client stops
 * reading, with null when no usage came.
 */
export function usageTap(
  onDone: (usage: StreamUsage | null) => Promise<void>,
): TransformStream<Uint8Array, Uint8Array> {
  const decoder = new TextDecoder();
  let buffer = "";
  let usage: StreamUsage | null = null;
  let done = false;
  const finish = async () => {
    if (done) return;
    done = true;
    await onDone(usage);
  };
  const read = (line: string) => {
    if (!line.startsWith("data:")) return;
    let event: {
      type?: string;
      message?: { usage?: { input_tokens?: number; output_tokens?: number } };
      usage?: { output_tokens?: number };
      delta?: { stop_reason?: string | null };
    };
    try {
      event = JSON.parse(line.slice(5).trim());
    } catch {
      return;
    }
    if (event.type === "message_start" && event.message?.usage) {
      usage = {
        inputTokens: event.message.usage.input_tokens ?? 0,
        outputTokens: event.message.usage.output_tokens ?? 0,
        stopReason: null,
      };
    } else if (event.type === "message_delta" && usage) {
      if (typeof event.usage?.output_tokens === "number")
        usage.outputTokens = event.usage.output_tokens;
      if (event.delta?.stop_reason) usage.stopReason = event.delta.stop_reason;
    }
  };
  return new TransformStream({
    transform(chunk, controller) {
      controller.enqueue(chunk);
      buffer += decoder.decode(chunk, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) read(line.trimEnd());
    },
    async flush() {
      buffer += decoder.decode();
      if (buffer) read(buffer.trimEnd());
      await finish();
    },
    // The client stopped reading (a stopped chat): log what was used so far.
    async cancel() {
      await finish();
    },
  });
}
