import { act, render, screen, within } from "@testing-library/react";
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
import { reportPanelError, usePanelErrors } from "./store/errors";
import { compassLayout, compassRightDock } from "./store/layout";
import { useSettingsOpen } from "./store/settings-open";
import { resetHomeLookup } from "./tools";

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
  compassLayout.setOpen("left", true);
  compassLayout.setOpen("right", false);
  // Back to the starting dock: one Chat tab (saved the old way, with no chat).
  for (const group of Object.values(compassRightDock.getState().groups)) {
    for (const tab of group.tabs) compassRightDock.closeTab(tab.id);
  }
  compassRightDock.openTool({ id: "chat", multiple: true });
});

afterEach(() => vi.unstubAllGlobals());

it("keeps the toolbar to panel toggles and the shared gateway status", async () => {
  render(<App />);
  const toolbar = screen.getByRole("toolbar", { name: "Workspace" });
  expect(
    within(toolbar)
      .getAllByRole("button")
      .map((b) => b.getAttribute("aria-label")),
  ).toEqual(["Toggle left panel", "Toggle right panel"]);
  const status = await within(toolbar).findByText(/gateway offline/);
  expect(status).toHaveClass("vt-status-pill");
  expect(status.querySelector(".vt-status-error")).toBeInTheDocument();
});

it("lists notifications in the left nav, and the rail's bell opens the nav", async () => {
  render(<App />);
  const nav = screen.getByRole("navigation", { name: "Navigation" });
  expect(within(nav).getByText("Notifications")).toBeInTheDocument();
  expect(await within(nav).findByText("You're all caught up.")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Toggle left panel" }));
  const rail = screen.getByRole("navigation", { name: "Navigation rail" });
  await userEvent.click(within(rail).getByRole("button", { name: "Notifications" }));
  expect(screen.getByRole("navigation", { name: "Navigation" })).toBeInTheDocument();
});

it("has Settings in the left panel and on its rail, which stays when narrow", async () => {
  render(<App />);
  const nav = screen.getByRole("navigation", { name: "Navigation" });
  expect(within(nav).getByRole("button", { name: "Settings" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Toggle left panel" }));
  const rail = screen.getByRole("navigation", { name: "Navigation rail" });
  expect(within(rail).getByRole("button", { name: "Settings" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Toggle left panel" }));
  act(() => {
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 899 });
    window.dispatchEvent(new Event("resize"));
  });
  expect(screen.getByRole("navigation", { name: "Navigation rail" })).toBeInTheDocument();
});

it("Settings opens the shared Settings window with Typography and Themes", async () => {
  render(<App />);
  expect(screen.queryByRole("button", { name: "Toggle theme" })).not.toBeInTheDocument();
  const nav = screen.getByRole("navigation", { name: "Navigation" });
  await userEvent.click(within(nav).getByRole("button", { name: "Settings" }));
  const dialog = screen.getByRole("dialog", { name: "Settings" });
  expect(
    within(dialog)
      .getAllByRole("tab")
      .map((t) => t.textContent),
  ).toEqual(["Typography", "Themes", "Models", "Terminal"]);
  expect(within(dialog).getByRole("slider", { name: "Text size" })).toBeInTheDocument();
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
  await userEvent.click(screen.getByRole("button", { name: "Add tool" }));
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
  await userEvent.click(screen.getByRole("button", { name: "Add tool" }));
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

it("Settings has Models and Terminal after Typography and Themes", async () => {
  render(<App />);
  const nav = screen.getByRole("navigation", { name: "Navigation" });
  await userEvent.click(within(nav).getByRole("button", { name: "Settings" }));
  const dialog = screen.getByRole("dialog", { name: "Settings" });
  expect(
    within(dialog)
      .getAllByRole("tab")
      .map((t) => t.textContent),
  ).toEqual(["Typography", "Themes", "Models", "Terminal"]);
});

it("collapses the left panel to its rail and hides chat below 900px", async () => {
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Toggle right panel" }));
  expect(await screen.findByRole("tab", { name: "New chat" })).toBeInTheDocument();
  act(() => {
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 899 });
    window.dispatchEvent(new Event("resize"));
  });
  expect(screen.queryByRole("navigation", { name: "Navigation" })).not.toBeInTheDocument();
  expect(screen.getByRole("navigation", { name: "Navigation rail" })).toBeInTheDocument();
  expect(screen.queryByRole("tab", { name: /chat/i })).not.toBeInTheDocument();
  expect(screen.getByRole("main")).toBeInTheDocument();
});

it("shows the app name at the top of the left nav", () => {
  render(<App />);
  const nav = screen.getByRole("navigation", { name: "Navigation" });
  expect(within(nav).getByText("Compass")).toHaveClass("font-semibold", "px-2", "py-2");
});

it("shows the gateway console as one pane with its actions off", async () => {
  render(<App />);
  const pane = screen.getByRole("region", { name: "Gateway" });
  expect(await within(pane).findByText("offline")).toBeInTheDocument();
  for (const name of ["Split right", "Split down", "Expand pane", "Close pane"]) {
    expect(within(pane).getByRole("button", { name })).toBeDisabled();
  }
});

it("offers Chat and Terminal in the right panel, and Terminal opens a shell", async () => {
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Toggle right panel" }));
  await userEvent.click(await screen.findByRole("button", { name: "Add tool" }));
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
  const nav = screen.getByRole("navigation", { name: "Navigation" });
  await userEvent.click(within(nav).getByRole("button", { name: "Settings" }));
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
