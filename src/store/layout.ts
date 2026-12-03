// Side panels (open/width), shared Voltron state. The right panel holds Chat.
import { createPanelLayout } from "@jordanpapaleo/voltron-ui";

export const compassLayout = createPanelLayout({
  storageKey: "compass.panels",
  left: {},
  right: { bounds: { initial: 400 }, open: false },
});
