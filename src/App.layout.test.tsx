import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({ invoke }));
vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn(async () => () => {}) }));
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
import { compassLayout, compassRightDock } from "./store/layout";

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new Error("gateway offline"))),
  );
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 1440 });
  localStorage.clear();
  compassLayout.setOpen("left", true);
  compassLayout.setOpen("right", false);
  // Back to the starting dock: one Chat tab.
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
  ).toEqual(["Typography", "Themes"]);
  expect(within(dialog).getByRole("slider", { name: "Text size" })).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole("tab", { name: "Themes" }));
  await userEvent.click(within(dialog).getByRole("radio", { name: "Nord" }));
  expect(document.documentElement.getAttribute("data-theme")).toBe("nord");
  await userEvent.click(within(dialog).getByRole("button", { name: "Close settings" }));
  expect(screen.queryByRole("dialog", { name: "Settings" })).not.toBeInTheDocument();
});

it("shows Chat as a tab in the right panel's dock, opened from the right toggle", async () => {
  render(<App />);
  expect(screen.queryByRole("tab", { name: "Chat" })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Toggle right panel" }));
  expect(screen.getByRole("tab", { name: "Chat" })).toHaveAttribute("aria-selected", "true");
  expect(screen.getByPlaceholderText("Type a message…")).toBeInTheDocument();
  expect(screen.getByRole("separator", { name: "Resize right panel" })).toBeInTheDocument();
  expect(document.getElementById("vt-panel-right")).toHaveStyle({ width: "400px" });
  await userEvent.click(screen.getByRole("button", { name: "Toggle right panel" }));
  expect(screen.queryByRole("tab", { name: "Chat" })).not.toBeInTheDocument();
});

it("opens another Chat from + and closes a chat from its tab", async () => {
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Toggle right panel" }));
  await userEvent.click(screen.getByRole("button", { name: "Add tool" }));
  await userEvent.click(screen.getByRole("menuitem", { name: "Chat" }));
  expect(screen.getAllByRole("tab", { name: "Chat" })).toHaveLength(2);
  await userEvent.click(screen.getAllByRole("button", { name: "Close Chat" })[0]);
  expect(screen.getAllByRole("tab", { name: "Chat" })).toHaveLength(1);
});

it("collapses the left panel to its rail and hides chat below 900px", async () => {
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Toggle right panel" }));
  expect(screen.getByRole("tab", { name: "Chat" })).toBeInTheDocument();
  act(() => {
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 899 });
    window.dispatchEvent(new Event("resize"));
  });
  expect(screen.queryByRole("navigation", { name: "Navigation" })).not.toBeInTheDocument();
  expect(screen.getByRole("navigation", { name: "Navigation rail" })).toBeInTheDocument();
  expect(screen.queryByRole("tab", { name: "Chat" })).not.toBeInTheDocument();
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
  invoke.mockImplementation(async (cmd: string) =>
    cmd === "plugin:voltron-terminal|open"
      ? { id: "t1", title: "zsh" }
      : cmd.endsWith("|list")
        ? []
        : "",
  );
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Toggle right panel" }));
  await userEvent.click(screen.getByRole("button", { name: "Add tool" }));
  expect(screen.getAllByRole("menuitem").map((m) => m.textContent)).toEqual(["Chat", "Terminal"]);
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
