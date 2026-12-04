// Typography comes from Voltron UI. Compass keeps its old look: 16px text, and
// the text size saved by older builds is carried over once.
import { applyTypography, type TypographyOptions } from "@jordanpapaleo/voltron-ui";

export const OLD_TEXT_SIZE_KEY = "compass-text-size";

/** Compass's defaults: 16px matches the old root font size. */
export const TYPOGRAPHY_DEFAULTS: TypographyOptions["defaults"] = {
  font: "system",
  fontSize: 16,
  lineHeight: 1.6,
};

/** The text size older builds saved ("compass-text-size", px), if any. */
export function migrateTextSize() {
  const px = Number(localStorage.getItem(OLD_TEXT_SIZE_KEY));
  return Number.isFinite(px) && px > 0 ? { fontSize: px } : null;
}

/** Call at boot, before the first render. */
export function applyCompassTypography() {
  return applyTypography({ defaults: TYPOGRAPHY_DEFAULTS, migrateFrom: migrateTextSize });
}
