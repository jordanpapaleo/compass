// Which view the left nav has open in the main panel. Saved like the panel
// layout, so the app reopens where you left it; Gateway is the default.
import { createHistory } from "@jordanpapaleo/voltron-ui";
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

function save(view: NavView) {
  try {
    localStorage.setItem(STORAGE_KEY, view);
  } catch {
    /* storage unavailable: still switch views */
  }
}

/** Back/forward steps through the views visited this session (not persisted). */
export const navHistory = createHistory<NavView>({ initial: load() });

export const useNav = create<NavState>(() => ({
  view: navHistory.getState().current,
  setView: (view) => {
    navHistory.push(view);
  },
}));

// The history is the source of truth: push, back and forward all land here,
// so the saved view and the rendered view follow every step.
navHistory.subscribe(() => {
  const view = navHistory.getState().current;
  save(view);
  useNav.setState({ view });
});

/** Re-reads the saved view and restarts history there (for tests and app start). */
export function reloadNav() {
  const view = load();
  navHistory.reset(view);
  useNav.setState({ view });
}
