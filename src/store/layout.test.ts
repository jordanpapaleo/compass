import { emptyDock, openTab, stackLayout } from "@jordanpapaleo/voltron-ui";
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/path", () => ({ homeDir: vi.fn(async () => "/Users/me") }));

import { createLeftDock, LEFT_HEADER } from "./layout";

const toolsOf = (dock: ReturnType<typeof createLeftDock>) =>
  Object.values(dock.getState().groups).flatMap((g) => g.tabs.map((t) => t.tool));

beforeEach(() => localStorage.clear());

const topToBottom = (dock: ReturnType<typeof createLeftDock>) => {
  const { root } = dock.getState().layout;
  if (root.type !== "split") throw new Error("expected a split");
  return { direction: root.direction, ids: root.children.map((c) => c.id), sizes: root.sizes };
};

it("starts as the header over the nav, top to bottom, with the header locked", () => {
  const dock = createLeftDock();
  const stack = topToBottom(dock);
  expect(stack.direction).toBe("column");
  expect(stack.ids).toEqual(["header", "nav"]);
  expect(stack.sizes[0]).toBeLessThan(stack.sizes[1]);
  expect(toolsOf(dock)).toEqual(["header", "nav"]);
  expect(dock.isLocked("header")).toBe(true);
  expect(dock.isLocked("nav")).toBe(false);
});

it("a saved dock naming an unoffered tool loads without it", () => {
  const saved = openTab(
    stackLayout([LEFT_HEADER, { id: "nav", tool: "nav" }, { id: "old", tool: "sessions" }]),
    { id: "x", tool: "files" },
    "nav",
  );
  localStorage.setItem("compass.dock.left", JSON.stringify(saved));
  expect(toolsOf(createLeftDock()).sort()).toEqual(["header", "nav"]);
});

it("a saved dock without the header gets it back at the top", () => {
  localStorage.setItem(
    "compass.dock.left",
    JSON.stringify(openTab(emptyDock("main"), { id: "nav", tool: "nav" })),
  );
  const dock = createLeftDock();
  expect(topToBottom(dock).direction).toBe("column");
  const first = topToBottom(dock).ids[0];
  expect(dock.getState().groups[first].tabs[0].tool).toBe("header");
  expect(toolsOf(dock).sort()).toEqual(["header", "nav"]);
});
