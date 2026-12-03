// Theme and text size, saved per machine. Themes come from Voltron UI's shared
// catalog (the old light/dark choice is a catalog id, so it carries over).
import { applyTheme, clampWidth, findTheme, injectThemeStyles } from "@jordanpapaleo/voltron-ui";
import { create } from "zustand";

const THEME_KEY = "compass-theme";
const SIZE_KEY = "compass-text-size";
export const TEXT_SIZE = { min: 13, max: 19, initial: 16 };

interface AppearanceStore {
  themeId: string;
  textSize: number;
  /** Applies the current theme and text size to the document. */
  apply: () => void;
  setTheme: (id: string) => void;
  setTextSize: (px: number) => void;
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
    textSize: clampWidth(Number(read(SIZE_KEY) ?? Number.NaN), TEXT_SIZE),
    apply: () => {
      injectThemeStyles();
      applyTheme(findTheme(get().themeId));
      document.documentElement.style.fontSize = `${get().textSize}px`;
    },
    setTheme: (id) => {
      const themeId = findTheme(id).id;
      set({ themeId });
      save(THEME_KEY, themeId);
      get().apply();
    },
    setTextSize: (px) => {
      const textSize = clampWidth(px, TEXT_SIZE);
      set({ textSize });
      save(SIZE_KEY, String(textSize));
      get().apply();
    },
  }));
}

export const useAppearance = createAppearanceStore();
