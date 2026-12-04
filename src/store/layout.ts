// Side panels (open/width), shared Voltron state. The right panel holds Chat.
import {
  createDock,
  createPaneLayout,
  createPanelLayout,
  emptyDock,
  openTab,
  singlePane,
  stackLayout,
} from "@jordanpapaleo/voltron-ui";
import { LEFT_HEADER, LEFT_NAV, LEFT_TOOL_IDS } from "../tools/left";

export { LEFT_HEADER };

export const compassLayout = createPanelLayout({
  storageKey: "compass.panels",
  left: {},
  right: { bounds: { initial: 400 }, open: false },
});

/** The center pane workspace. One pane for now; splitting arrives per content type. */
export const compassPanes = createPaneLayout({
  storageKey: "compass.panes",
  initial: singlePane("main"),
});

/** The right panel: a Dock of tools (see src/tools). It starts with one Chat. */
export const compassRightDock = createDock({
  storageKey: "compass.dock.right",
  initial: openTab(emptyDock("main"), { id: "chat-1", tool: "chat" }),
});

/**
 * A left Dock: the locked header over the nav, top to bottom. A saved dock that
 * names a tool Compass no longer offers loads with that window dropped.
 */
export function createLeftDock() {
  const dock = createDock({
    storageKey: "compass.dock.left",
    initial: stackLayout([LEFT_HEADER, LEFT_NAV], [1, 6]),
    locked: [LEFT_HEADER],
  });
  for (const group of Object.values(dock.getState().groups)) {
    for (const tab of group.tabs) if (!LEFT_TOOL_IDS.includes(tab.tool)) dock.closeTab(tab.id);
  }
  return dock;
}

/** The left panel's Dock. */
export const compassLeftDock = createLeftDock();
