// Side panels (open/width), shared Voltron state. The right panel holds Chat.
import {
  createDock,
  createPaneLayout,
  createPanelLayout,
  emptyDock,
  openTab,
  singlePane,
} from "@jordanpapaleo/voltron-ui";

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

/** The right panel: a Dock of tools. Chat is the only tool for now; it starts with one Chat. */
export const COMPASS_TOOLS = [{ id: "chat", label: "Chat", multiple: true }];
export const compassRightDock = createDock({
  storageKey: "compass.dock.right",
  initial: openTab(emptyDock("main"), { id: "chat-1", tool: "chat" }),
});
