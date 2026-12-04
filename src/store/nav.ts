// Which view the left nav has open in the main panel. Saved like the panel
// layout, so the app reopens where you left it; Gateway is the default.
import { create } from "zustand";

export const NAV_VIEWS = ["gateway", "notifications", "configuration", "routing"] as const;
export type NavView = (typeof NAV_VIEWS)[number];

const STORAGE_KEY = "compass.nav";

function isNavView(value: unknown): value is NavView {
  return typeof value === "string" && (NAV_VIEWS as readonly string[]).includes(value);
}

function load(): NavView {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return isNavView(saved) ? saved : "gateway";
  } catch {
    return "gateway";
  }
}

interface NavState {
  view: NavView;
  setView: (view: NavView) => void;
}

export const useNav = create<NavState>((set) => ({
  view: load(),
  setView: (view) => {
    try {
      localStorage.setItem(STORAGE_KEY, view);
    } catch {
      /* storage unavailable: still switch views */
    }
    set({ view });
  },
}));

/** Re-reads the saved view (for tests and app start). */
export function reloadNav() {
  useNav.setState({ view: load() });
}
