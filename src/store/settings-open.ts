// Whether the Settings window is open, and which section it opens on (the
// native menu, nav and rail open it; the chat's "Sign in" opens Models).
import { create } from "zustand";

export const useSettingsOpen = create<{ open: boolean; section: string | null }>(() => ({
  open: false,
  section: null,
}));

export function openSettings(section?: string) {
  useSettingsOpen.setState({ open: true, section: section ?? null });
}

export function closeSettings() {
  useSettingsOpen.setState({ open: false, section: null });
}
