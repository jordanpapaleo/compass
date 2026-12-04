import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({ invoke }));
vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn(async () => () => {}) }));
vi.mock("@tauri-apps/api/path", () => ({ homeDir: vi.fn(async () => "/Users/me") }));
// The real xterm runs here (it lives in Voltron's dependencies); give jsdom what it needs.
window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener() {},
  removeListener() {},
  addEventListener() {},
  removeEventListener() {},
  dispatchEvent: () => false,
})) as unknown as typeof window.matchMedia;

import App from "./App";
import { resetChats } from "./lib/chat";
import { GATEWAY_URL } from "./lib/gateway";
import { reportPanelError, usePanelErrors } from "./store/errors";
import "./lib/icons";
import { compassLayout, compassLeftDock, compassRightDock } from "./store/layout";
import { navHistory, reloadNav, useNav } from "./store/nav";
import { useSettingsOpen } from "./store/settings-open";
import { resetHomeLookup } from "./tools";

/** The right panel, where "+" adds Chat and Terminal (the left dock has its own). */
const rightPanel = () => within(document.getElementById("vt-panel-right") as HTMLElement);

const CHAT = {
  id: "c1",
  scope: "compass",
  title: "New chat",
  runtime: "claude-code",
  runtimeSessionId: null,
  model: null,
  connection: null,
  status: "idle",
  primaryFolder: "/Users/me",
  folders: [],
  updatedAt: "2026-12-03T09:00:00Z",
  extra: {},
};

/** The chat plugin's commands, answered like the engine would. */
function answerPlugins() {
  invoke.mockReset();
  invoke.mockImplementation(async (cmd: string) => {
    switch (cmd) {
      case "plugin:voltron-chat|chat_create":
      case "plugin:voltron-chat|chat_get":
        return CHAT;
      case "plugin:voltron-chat|agents_status":
        return {
          claude: { installed: false, path: null, version: null, loggedIn: false },
          codex: { installed: false, version: null, signedIn: false, plan: null, models: [] },
        };
      case "plugin:voltron-terminal|open":
        return { id: "t1", title: "zsh" };
      default:
        return cmd.endsWith("|list") || cmd.endsWith("_events")
          ? []
          : cmd.includes("|chat_") || cmd.includes("connections")
            ? []
            : "";
    }
  });
}
/** Answers the gateway's HTTP API as if it is running; `routes` maps "METHOD /path" or "/path" to a JSON body. */
function gatewayOnline(routes: Record<string, unknown> = {}) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const path = url.replace(GATEWAY_URL, "").split("?")[0];
    const body =
      path === "/health"
        ? { status: "ok", service: "compass", providers: [] }
        : (routes[`${init?.method ?? "GET"} ${path}`] ?? routes[path] ?? {});
    return { ok: true, status: 200, json: async () => body } as Response;
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const INSIGHT = {
  id: "i1",
  severity: "suggestion",
  title: "Send reviews to Sonnet",
  detail: "Your review requests succeed more often there.",
  action: { type: "override", intent: "review", provider: "anthropic", model: "claude-sonnet" },
};

const calls = (cmd: string) => invoke.mock.calls.filter((c) => c[0] === cmd).map((c) => c[1]);

beforeEach(() => {
  answerPlugins();
  resetChats();
  resetHomeLookup();
  usePanelErrors.setState({ message: null });
  useSettingsOpen.setState({ open: false, section: null });
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new Error("gateway offline"))),
  );
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 1440 });
  localStorage.clear();
  navHistory.reset("gateway");
  compassLayout.setOpen("left", true);
  compassLayout.setOpen("right", false);
  // Back to the starting dock: one Chat tab (saved the old way, with no chat).
  for (const group of Object.values(compassRightDock.getState().groups)) {
    for (const tab of group.tabs) compassRightDock.closeTab(tab.id);
  }
  compassRightDock.openTool({ id: "chat", multiple: true });
});

afterEach(() => vi.unstubAllGlobals());

it("keeps the toolbar to panel toggles, back/forward and the shared gateway status", async () => {
  render(<App />);
  const toolbar = screen.getByRole("toolbar", { name: "Workspace" });
  expect(
    within(toolbar)
      .getAllByRole("button")
      .map((b) => b.getAttribute("aria-label")),
  ).toEqual(["Toggle left panel", "Back", "Forward", "Toggle right panel"]);
  const status = await within(toolbar).findByText("Inactive");
  expect(status).toHaveClass("vt-status-pill");
  expect(status.querySelector(".vt-status-error")).toBeInTheDocument();
});

it("says Active in the toolbar while the gateway is running", async () => {
  gatewayOnline();
  render(<App />);
  const toolbar = screen.getByRole("toolbar", { name: "Workspace" });
  const status = await within(toolbar).findByText("Active");
  expect(status.querySelector(".vt-status-ok")).toBeInTheDocument();
  expect(within(toolbar).queryByText(/gateway/i)).not.toBeInTheDocument();
});

it("the left nav lists Gateway, Notifications, Configuration and Routing as rows", () => {
  render(<App />);
  const nav = screen.getByRole("navigation", { name: "Navigation" });
  const rows = within(nav)
    .getAllByRole("button")
    .filter((b) => b.classList.contains("vt-nav-row"));
  expect(rows.map((r) => r.textContent)).toEqual([
    "Gateway",
    "Notifications0",
    "Configuration",
    "Routing",
  ]);
  // Helm's and Judgement's row: a 16px uil icon, then the label.
  for (const row of rows) expect(row.querySelector("svg.h-4.w-4")).not.toBeNull();
  expect(within(nav).getByRole("button", { name: "Gateway" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

it("each nav row opens its own view in the main panel, and the choice is saved", async () => {
  render(<App />);
  const nav = screen.getByRole("navigation", { name: "Navigation" });
  expect(screen.getByRole("region", { name: "Gateway" })).toBeInTheDocument();

  await userEvent.click(within(nav).getByRole("button", { name: /^Notifications/ }));
  expect(screen.getByRole("region", { name: "Notifications" })).toHaveTextContent(
    "You're all caught up.",
  );

  await userEvent.click(within(nav).getByRole("button", { name: "Configuration" }));
  const config = screen.getByRole("region", { name: "Configuration" });
  expect(within(config).getByRole("region", { name: "Providers & keys" })).toBeInTheDocument();
  expect(within(config).getByRole("region", { name: "Personalization" })).toBeInTheDocument();
  expect(within(config).queryByText("Routing log")).not.toBeInTheDocument();

  await userEvent.click(within(nav).getByRole("button", { name: "Routing" }));
  const routing = screen.getByRole("region", { name: "Routing" });
  expect(within(routing).getByRole("region", { name: "Routing log" })).toBeInTheDocument();
  expect(within(nav).getByRole("button", { name: "Routing" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(localStorage.getItem("compass.nav")).toBe("routing");

  // Reopening the app returns to the saved view.
  useNav.setState({ view: "gateway" });
  reloadNav();
  expect(useNav.getState().view).toBe("routing");
});

it("notifications show in the main panel with Apply; the nav row shows only the count", async () => {
  const fetchMock = gatewayOnline({ "/v1/insights": { insights: [INSIGHT], overrides: {} } });
  render(<App />);
  const nav = screen.getByRole("navigation", { name: "Navigation" });
  const row = await within(nav).findByRole("button", { name: "Notifications1" });
  expect(within(row).getByText("1")).toHaveClass("text-primary");
  expect(within(nav).queryByText(INSIGHT.title)).not.toBeInTheDocument();

  await userEvent.click(row);
  const pane = screen.getByRole("region", { name: "Notifications" });
  expect(await within(pane).findByText(INSIGHT.title)).toBeInTheDocument();
  await userEvent.click(within(pane).getByRole("button", { name: "Apply" }));
  const post = fetchMock.mock.calls.find(
    ([url, init]) => url === `${GATEWAY_URL}/v1/overrides` && init?.method === "POST",
  );
  expect(JSON.parse(String(post?.[1]?.body))).toEqual({ ...INSIGHT.action, source: "learned" });
});

it("the Gateway view shows the status dot and the routable models", async () => {
  gatewayOnline({
    "/v1/models": {
      models: [
        { model: "claude-sonnet", provider: "anthropic", enabled: true, configured: true },
        { model: "gpt-5", provider: "openai", enabled: true, configured: false },
      ],
    },
  });
  render(<App />);
  const pane = screen.getByRole("region", { name: "Gateway" });
  const status = within(pane).getByRole("region", { name: "Status" });
  await within(status).findByText("Active");
  expect(status.querySelector(".vt-status-dot.vt-status-ok")).toBeInTheDocument();
  const models = within(pane).getByRole("region", { name: "Routable models" });
  expect(await within(models).findByText("claude-sonnet")).toBeInTheDocument();
  expect(within(models).getByText(/1 of 1 routable/)).toBeInTheDocument();
  expect(models.querySelectorAll(".vt-status-dot")).toHaveLength(2);
  // Providers and Personalization moved to Configuration.
  expect(within(pane).queryByText("Providers & keys")).not.toBeInTheDocument();
});

it("the Routing view marks each request's status with a dot", async () => {
  gatewayOnline({
    "/v1/routing-log": {
      entries: [
        {
          id: "r1",
          ts: "2026-12-03T09:00:00Z",
          intent: "review",
          intent_source: "detected",
          provider: "anthropic",
          model: "claude-sonnet",
          rule: "intent",
          reason: ["review intent"],
          status: "ok",
          latency_ms: 120,
          input_tokens: 10,
          output_tokens: 20,
          cost_usd: 0.001,
          stream: false,
        },
        {
          id: "r2",
          ts: "2026-12-03T09:01:00Z",
          intent: "code",
          intent_source: "detected",
          provider: "openai",
          model: "gpt-5",
          rule: "intent",
          reason: ["code intent"],
          status: "error",
          error: "rate limited",
          latency_ms: 80,
          input_tokens: null,
          output_tokens: null,
          cost_usd: null,
          stream: false,
        },
      ],
    },
  });
  act(() => useNav.getState().setView("routing"));
  render(<App />);
  const log = screen.getByRole("region", { name: "Routing log" });
  await within(log).findByText("claude-sonnet");
  expect(log.querySelector(".vt-status-dot.vt-status-ok")).toBeInTheDocument();
  expect(log.querySelector(".vt-status-dot.vt-status-error")).toBeInTheDocument();
  expect(log.querySelector(".badge-success, .badge-error")).toBeNull();
});

it("the collapsed rail has one icon per view; a click reopens the panel on that view", async () => {
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Toggle left panel" }));
  const rail = screen.getByRole("navigation", { name: "Navigation rail" });
  for (const name of ["Gateway", "Notifications", "Configuration", "Routing"]) {
    expect(within(rail).getByRole("button", { name })).toBeInTheDocument();
  }
  await userEvent.click(within(rail).getByRole("button", { name: "Configuration" }));
  expect(screen.getByRole("region", { name: "Configuration" })).toBeInTheDocument();
  expect(screen.queryByRole("navigation", { name: "Navigation rail" })).not.toBeInTheDocument();
  const nav = screen.getByRole("navigation", { name: "Navigation" });
  expect(within(nav).getByRole("button", { name: "Configuration" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

it("a rail click focuses the Nav window when the panel reopens", async () => {
  render(<App />);
  compassLeftDock.activateTab("header");
  await userEvent.click(screen.getByRole("button", { name: "Toggle left panel" }));
  const rail = screen.getByRole("navigation", { name: "Navigation rail" });
  await userEvent.click(within(rail).getByRole("button", { name: "Routing" }));
  const { layout, groups } = compassLeftDock.getState();
  expect(groups[layout.activeId].tabs[0].tool).toBe("nav");
});

it("has Settings in the left panel and on its rail, which shows only while the panel is closed", async () => {
  render(<App />);
  const nav = screen.getByRole("navigation", { name: "Navigation" });
  expect(within(nav).queryByRole("button", { name: "Settings" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Settings" })).toBeInTheDocument();
  expect(screen.queryByRole("navigation", { name: "Navigation rail" })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Toggle left panel" }));
  const rail = screen.getByRole("navigation", { name: "Navigation rail" });
  expect(within(rail).getByRole("button", { name: "Settings" })).toBeInTheDocument();
});

it("Settings stays reachable after the Nav window is closed", async () => {
  render(<App />);
  act(() => compassLeftDock.closeTab("nav"));
  try {
    expect(screen.queryByRole("navigation", { name: "Navigation" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.getByRole("dialog", { name: "Settings" })).toBeInTheDocument();
  } finally {
    act(() => {
      compassLeftDock.openTab({ id: "nav", tool: "nav" });
    });
  }
});

it("Settings opens the shared Settings window on General, with Typography and Themes", async () => {
  render(<App />);
  expect(screen.queryByRole("button", { name: "Toggle theme" })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Settings" }));
  const dialog = screen.getByRole("dialog", { name: "Settings" });
  expect(
    within(dialog)
      .getAllByRole("tab")
      .map((t) => t.textContent),
  ).toEqual(["General", "Typography", "Themes", "Models", "Terminal"]);
  expect(within(dialog).getByText("About Compass")).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole("tab", { name: "Typography" }));
  expect(within(dialog).getByRole("slider", { name: "Font size" })).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole("tab", { name: "Themes" }));
  await userEvent.click(within(dialog).getByRole("radio", { name: "Nord" }));
  expect(document.documentElement.getAttribute("data-theme")).toBe("nord");
  await userEvent.click(within(dialog).getByRole("button", { name: "Close settings" }));
  expect(screen.queryByRole("dialog", { name: "Settings" })).not.toBeInTheDocument();
});

it("shows Chat as a tab in the right panel's dock, opened from the right toggle", async () => {
  render(<App />);
  expect(screen.queryByRole("tab", { name: /chat/i })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Toggle right panel" }));
  expect(await screen.findByRole("tab", { name: "New chat" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  expect(await screen.findByRole("textbox")).toBeInTheDocument();
  expect(screen.getByRole("separator", { name: "Resize right panel" })).toBeInTheDocument();
  expect(document.getElementById("vt-panel-right")).toHaveStyle({ width: "400px" });
  await userEvent.click(screen.getByRole("button", { name: "Toggle right panel" }));
  expect(screen.queryByRole("tab", { name: /chat/i })).not.toBeInTheDocument();
});

it("Chat under + is Voltron's chat, started in the home folder", async () => {
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Toggle right panel" }));
  // The old saved tab starts its own chat first.
  await vi.waitFor(() => expect(calls("plugin:voltron-chat|chat_create")).toHaveLength(1));
  await userEvent.click(rightPanel().getByRole("button", { name: "Add tool" }));
  await userEvent.click(screen.getByRole("menuitem", { name: "Chat" }));
  await vi.waitFor(() => expect(calls("plugin:voltron-chat|chat_create")).toHaveLength(2));
  for (const args of calls("plugin:voltron-chat|chat_create")) {
    expect(args).toEqual(expect.objectContaining({ scope: "compass", primary: "/Users/me" }));
  }
});

it("an old chat tab with no chatId opens exactly one new chat, with no error", async () => {
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Toggle right panel" }));
  await vi.waitFor(() => expect(calls("plugin:voltron-chat|chat_create")).toHaveLength(1));
  await screen.findByRole("tab", { name: "New chat" });
  expect(calls("plugin:voltron-chat|chat_create")).toHaveLength(1);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(screen.queryByText("Couldn't start a chat.")).not.toBeInTheDocument();
});

it("a Chat tab reopens its chat after remount", async () => {
  const first = render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Toggle right panel" }));
  await vi.waitFor(() => expect(calls("plugin:voltron-chat|chat_get")).toHaveLength(1));
  first.unmount();
  // Reopening the app: a fresh engine and store, the saved dock.
  resetChats();
  invoke.mockClear();
  render(<App />);
  await vi.waitFor(() => expect(calls("plugin:voltron-chat|chat_get")).toEqual([{ id: "c1" }]));
  expect(calls("plugin:voltron-chat|chat_create")).toHaveLength(0);
});

it("closes a chat from its tab", async () => {
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Toggle right panel" }));
  await userEvent.click(rightPanel().getByRole("button", { name: "Add tool" }));
  await userEvent.click(screen.getByRole("menuitem", { name: "Chat" }));
  await vi.waitFor(() => expect(screen.getAllByRole("tab", { name: "New chat" })).toHaveLength(2));
  await userEvent.click(screen.getAllByRole("button", { name: "Close New chat" })[0]);
  expect(screen.getAllByRole("tab", { name: "New chat" })).toHaveLength(1);
});

it("a failed home lookup still starts the chat, and shows the error", async () => {
  const path = await import("@tauri-apps/api/path");
  vi.mocked(path.homeDir).mockRejectedValueOnce(new Error("no home"));
  resetHomeLookup();
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Toggle right panel" }));
  await vi.waitFor(() => expect(calls("plugin:voltron-chat|chat_create")).toHaveLength(1));
  expect(calls("plugin:voltron-chat|chat_create")[0]).toEqual(
    expect.objectContaining({ primary: null }),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent("no home");
});

it("Typography changes in Settings are saved", async () => {
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Settings" }));
  const dialog = screen.getByRole("dialog", { name: "Settings" });
  await userEvent.click(within(dialog).getByRole("tab", { name: "Typography" }));
  fireEvent.change(within(dialog).getByRole("slider", { name: "Font size" }), {
    target: { value: "20" },
  });
  expect(JSON.parse(localStorage.getItem("voltron.typography") ?? "{}")).toMatchObject({
    fontSize: 20,
  });
  await userEvent.click(within(dialog).getByRole("button", { name: "Close settings" }));
  localStorage.removeItem("voltron.typography");
});

it("Settings lists General, Typography, Themes, Models, Terminal in that order", async () => {
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Settings" }));
  const dialog = screen.getByRole("dialog", { name: "Settings" });
  expect(
    within(dialog)
      .getAllByRole("tab")
      .map((t) => t.textContent),
  ).toEqual(["General", "Typography", "Themes", "Models", "Terminal"]);
});

it("a narrow window leaves both panels open", async () => {
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Toggle right panel" }));
  expect(await screen.findByRole("tab", { name: "New chat" })).toBeInTheDocument();
  act(() => {
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 899 });
    window.dispatchEvent(new Event("resize"));
  });
  expect(screen.getByRole("navigation", { name: "Navigation" })).toBeInTheDocument();
  expect(screen.queryByRole("navigation", { name: "Navigation rail" })).not.toBeInTheDocument();
  expect(screen.getByRole("tab", { name: "New chat" })).toBeInTheDocument();
  expect(screen.getByRole("main")).toBeInTheDocument();
});

it("the left panel is a Dock: a locked Compass header over the nav, with no controls on the header", () => {
  render(<App />);
  const title = screen.getByText("Compass");
  expect(title).toHaveClass("font-semibold", "px-2", "py-2");
  // The header window is locked: no tab strip and no controls of its own.
  const header = screen.getByRole("region", { name: "Compass" });
  expect(within(header).queryByRole("tablist")).not.toBeInTheDocument();
  expect(within(header).queryByRole("button")).not.toBeInTheDocument();
  const nav = screen.getByRole("navigation", { name: "Navigation" });
  expect(title.compareDocumentPosition(nav) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(within(nav).queryByText("Compass")).not.toBeInTheDocument();
});

it("shows the main area as one pane titled after the view, with its actions off", async () => {
  render(<App />);
  const pane = screen.getByRole("region", { name: "Gateway" });
  expect(await within(pane).findByText("Inactive")).toBeInTheDocument();
  const header = pane.querySelector("header");
  expect(header).not.toHaveTextContent(/online|offline/);
  // Hidden, not disabled: the main panel header keeps its title and no controls.
  expect(within(pane.querySelector("header") as HTMLElement).queryAllByRole("button")).toHaveLength(
    0,
  );
});

it("offers Chat and Terminal in the right panel, and Terminal opens a shell", async () => {
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Toggle right panel" }));
  await userEvent.click(await rightPanel().findByRole("button", { name: "Add tool" }));
  expect((await screen.findAllByRole("menuitem")).map((m) => m.textContent)).toEqual([
    "Chat",
    "Terminal",
  ]);
  await userEvent.click(screen.getByRole("menuitem", { name: "Terminal" }));
  await vi.waitFor(() =>
    expect(invoke).toHaveBeenCalledWith("plugin:voltron-terminal|open", {
      scope: "compass",
      cwd: null,
      command: null,
    }),
  );
  expect(await screen.findByRole("tab", { name: "zsh" })).toBeInTheDocument();
});

it("an error reported while Settings is open is visible", async () => {
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Settings" }));
  expect(screen.getByRole("dialog", { name: "Settings" })).toBeInTheDocument();
  act(() => reportPanelError("Couldn't save the connection", new Error("disk full")));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Couldn't save the connection: disk full",
  );
});

it("Settings opened on Models shows that section", async () => {
  const { openSettings } = await import("./store/settings-open");
  render(<App />);
  act(() => openSettings("models"));
  const dialog = screen.getByRole("dialog", { name: "Settings" });
  expect(within(dialog).getByRole("tab", { name: "Models" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

it("toolbar Back and Forward step through the visited nav views", async () => {
  render(<App />);
  const nav = screen.getByRole("navigation");
  const back = screen.getByRole("button", { name: "Back" });
  const forward = screen.getByRole("button", { name: "Forward" });
  expect(back).toBeDisabled();
  expect(forward).toBeDisabled();
  await userEvent.click(within(nav).getByRole("button", { name: "Routing" }));
  await userEvent.click(within(nav).getByRole("button", { name: "Configuration" }));
  await userEvent.click(back);
  expect(screen.getByRole("region", { name: "Routing" })).toBeInTheDocument();
  await userEvent.click(back);
  expect(back).toBeDisabled();
  await userEvent.click(forward);
  expect(screen.getByRole("region", { name: "Routing" })).toBeInTheDocument();
});

it("Cmd+Left navigates back, but not while typing in an input", async () => {
  render(<App />);
  act(() => useNav.getState().setView("routing"));
  const input = document.createElement("input");
  document.body.appendChild(input);
  input.focus();
  fireEvent.keyDown(input, { key: "ArrowLeft", metaKey: true });
  expect(useNav.getState().view).toBe("routing");
  input.remove();
  fireEvent.keyDown(document.body, { key: "ArrowLeft", metaKey: true });
  expect(useNav.getState().view).toBe("gateway");
});
