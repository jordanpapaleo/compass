// Side panels (open/width), shared Voltron state. The right panel holds Chat.
import { createPaneLayout, createPanelLayout, singlePane } from "@jordanpapaleo/voltron-ui";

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
