import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "./App";
import { compassLayout } from "./store/layout";

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new Error("gateway offline"))),
  );
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 1440 });
  localStorage.clear();
  compassLayout.setOpen("left", true);
  compassLayout.setOpen("right", false);
});

afterEach(() => vi.unstubAllGlobals());

it("puts the header controls in the shared toolbar, with both panel toggles", async () => {
  render(<App />);
  const toolbar = screen.getByRole("toolbar", { name: "Workspace" });
  for (const name of [
    "Toggle chat",
    "Optimization suggestions",
    "Toggle left panel",
    "Toggle right panel",
  ]) {
    expect(within(toolbar).getByRole("button", { name })).toBeInTheDocument();
  }
  expect(await within(toolbar).findByText(/gateway offline/)).toBeInTheDocument();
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

it("opens chat in a resizable right panel from either toggle", async () => {
  render(<App />);
  expect(screen.queryByRole("complementary", { name: "Chat" })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Toggle chat" }));
  expect(screen.getByRole("complementary", { name: "Chat" })).toBeInTheDocument();
  expect(screen.getByRole("separator", { name: "Resize right panel" })).toBeInTheDocument();
  expect(document.getElementById("vt-panel-right")).toHaveStyle({ width: "400px" });
  expect(screen.getByRole("button", { name: "Toggle right panel" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await userEvent.click(screen.getByRole("button", { name: "Toggle right panel" }));
  expect(screen.queryByRole("complementary", { name: "Chat" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Toggle chat" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});

it("closes chat from its own close button and starts fresh when reopened", async () => {
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Toggle chat" }));
  const chat = screen.getByRole("complementary", { name: "Chat" });
  const input = within(chat).getByRole("textbox");
  await userEvent.type(input, "draft question");
  await userEvent.click(within(chat).getByRole("button", { name: "Close chat" }));
  expect(screen.queryByRole("complementary", { name: "Chat" })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Toggle chat" }));
  expect(
    within(screen.getByRole("complementary", { name: "Chat" })).getByRole("textbox"),
  ).toHaveValue("");
});

it("collapses the left panel to its rail and hides chat below 900px", async () => {
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Toggle chat" }));
  act(() => {
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 899 });
    window.dispatchEvent(new Event("resize"));
  });
  expect(screen.queryByRole("navigation", { name: "Navigation" })).not.toBeInTheDocument();
  expect(screen.getByRole("navigation", { name: "Navigation rail" })).toBeInTheDocument();
  expect(screen.queryByRole("complementary", { name: "Chat" })).not.toBeInTheDocument();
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
