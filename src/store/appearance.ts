// Theme, saved per machine (typography lives in Voltron's shared store). Themes come from Voltron UI's shared
// catalog (the old light/dark choice is a catalog id, so it carries over).
import { applyTheme, findTheme, injectThemeStyles } from "@jordanpapaleo/voltron-ui";
import { create } from "zustand";

const THEME_KEY = "compass-theme";

interface AppearanceStore {
  themeId: string;
  /** Applies the current theme to the document. */
  apply: () => void;
  setTheme: (id: string) => void;
}

function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Appearance still applies when storage is unavailable. */
  }
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function createAppearanceStore() {
  return create<AppearanceStore>((set, get) => ({
    themeId: findTheme(read(THEME_KEY)).id,
    apply: () => {
      injectThemeStyles();
      applyTheme(findTheme(get().themeId));
    },
    setTheme: (id) => {
      const themeId = findTheme(id).id;
      set({ themeId });
      save(THEME_KEY, themeId);
      get().apply();
    },
  }));
}

export const useAppearance = createAppearanceStore();
