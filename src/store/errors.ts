// Errors from the right panel's tools (Chat), shown as a dismissible alert
// above the dock. Compass has no toasts; its errors are inline text.
import { create } from "zustand";

interface PanelErrors {
  message: string | null;
  dismiss: () => void;
}

export const usePanelErrors = create<PanelErrors>((set) => ({
  message: null,
  dismiss: () => set({ message: null }),
}));

/** Show `what` (and the reason, when there is one) in the right panel. */
export function reportPanelError(what: string, error?: unknown) {
  const reason = error instanceof Error ? error.message : error === undefined ? "" : String(error);
  usePanelErrors.setState({ message: reason ? `${what}: ${reason}` : what });
}
