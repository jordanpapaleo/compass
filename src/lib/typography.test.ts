import { TYPOGRAPHY_KEY } from "@jordanpapaleo/voltron-ui";
import { beforeEach, expect, it } from "vitest";
import { applyCompassTypography } from "./typography";

const root = document.documentElement;

beforeEach(() => {
  localStorage.clear();
  root.removeAttribute("data-vt-typography");
  root.style.removeProperty("--vt-font-size");
});

it("boots with Compass's 16px default", () => {
  expect(applyCompassTypography().fontSize).toBe(16);
  expect(root.hasAttribute("data-vt-typography")).toBe(true);
  expect(root.style.getPropertyValue("--vt-font-size")).toBe("16px");
});

it("carries the old saved text size over once", () => {
  localStorage.setItem("compass-text-size", "18");
  expect(applyCompassTypography().fontSize).toBe(18);
  expect(JSON.parse(localStorage.getItem(TYPOGRAPHY_KEY) ?? "{}")).toEqual({ fontSize: 18 });
  // The old key changing later is ignored: migration already ran.
  localStorage.setItem("compass-text-size", "13");
  expect(applyCompassTypography().fontSize).toBe(18);
});

it("ignores an unusable old value", () => {
  localStorage.setItem("compass-text-size", "abc");
  expect(applyCompassTypography().fontSize).toBe(16);
});
