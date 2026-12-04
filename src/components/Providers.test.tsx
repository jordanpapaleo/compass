import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GATEWAY_URL, type ProviderInfo } from "../lib/gateway";
import { ProvidersSection } from "./Providers";

const PROVIDERS: ProviderInfo[] = [
  { name: "anthropic", label: "Anthropic", configured: true, custom: false, field: "api_key" },
  { name: "openai", label: "OpenAI", configured: false, custom: false, field: "api_key" },
  {
    name: "groq",
    label: "Groq",
    configured: true,
    custom: true,
    field: "api_key",
    models: ["llama-3.3-70b"],
  },
];

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => ({ providers: PROVIDERS }),
  }));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const requests = (method: string) =>
  fetchMock.mock.calls
    .filter(([, init]) => (init?.method ?? "GET") === method)
    .map(([url, init]) => ({ url, body: init?.body }));

async function rowFor(name: string) {
  const title = await screen.findByText(name);
  return title.closest("li") as HTMLElement;
}

it("shows a green dot and quiet 'Configured' text instead of a badge", async () => {
  render(<ProvidersSection />);
  const row = await rowFor("Anthropic (Claude)");
  expect(within(row).getByText("Configured")).toBeInTheDocument();
  expect(row.querySelector(".vt-status-dot.vt-status-ok")).toBeInTheDocument();
  expect(row.querySelector(".badge")).toBeNull();
  expect(within(row).queryByText(/✓|configured$/)).toBeNull();

  const unset = await rowFor("OpenAI (GPT)");
  expect(within(unset).getByText("Not set")).toBeInTheDocument();
  expect(unset.querySelector(".vt-status-dot.vt-status-neutral")).toBeInTheDocument();
});

it("a configured provider has labelled Edit key and Remove key icon buttons", async () => {
  render(<ProvidersSection />);
  const row = await rowFor("Anthropic (Claude)");
  const edit = within(row).getByRole("button", { name: "Edit key" });
  const remove = within(row).getByRole("button", { name: "Remove key" });
  expect(edit).toHaveAttribute("title", "Edit key");
  expect(remove).toHaveAttribute("title", "Remove key");
  expect(edit.textContent).toBe("");
  expect(within(row).queryByRole("button", { name: "Change" })).toBeNull();

  await userEvent.click(edit);
  const input = within(row).getByPlaceholderText("paste API key");
  await userEvent.type(input, "sk-new{Enter}");
  expect(requests("PUT")).toEqual([
    { url: `${GATEWAY_URL}/v1/providers/anthropic`, body: JSON.stringify({ value: "sk-new" }) },
  ]);

  await userEvent.click(
    within(await rowFor("Anthropic (Claude)")).getByRole("button", { name: "Remove key" }),
  );
  expect(requests("DELETE")).toEqual([
    { url: `${GATEWAY_URL}/v1/providers/anthropic`, body: undefined },
  ]);
});

it("an unset provider offers Add key and no Remove key", async () => {
  render(<ProvidersSection />);
  const row = await rowFor("OpenAI (GPT)");
  expect(within(row).getByRole("button", { name: "Add key" })).toBeInTheDocument();
  expect(within(row).queryByRole("button", { name: "Remove key" })).toBeNull();
});

it("a custom provider is removed with a labelled trash button", async () => {
  render(<ProvidersSection />);
  const row = await rowFor("Groq");
  await userEvent.click(within(row).getByRole("button", { name: "Remove Groq" }));
  expect(requests("DELETE")).toEqual([
    { url: `${GATEWAY_URL}/v1/custom-providers/groq`, body: undefined },
  ]);
});
