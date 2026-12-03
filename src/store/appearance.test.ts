import { beforeEach, expect, it } from "vitest";
import { createAppearanceStore } from "./appearance";

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.style.fontSize = "";
});

it("keeps a saved light or dark choice and applies it", () => {
  localStorage.setItem("compass-theme", "light");
  const store = createAppearanceStore();
  expect(store.getState().themeId).toBe("light");
  store.getState().apply();
  expect(document.documentElement.getAttribute("data-theme")).toBe("light");
});

it("offers the whole shared catalog and saves the choice", () => {
  const store = createAppearanceStore();
  store.getState().setTheme("nord");
  expect(document.documentElement.getAttribute("data-theme")).toBe("nord");
  expect(localStorage.getItem("compass-theme")).toBe("nord");
  expect(document.getElementById("voltron-themes")).toBeInTheDocument();
});

it("falls back to dark for an unknown theme", () => {
  localStorage.setItem("compass-theme", "nope");
  expect(createAppearanceStore().getState().themeId).toBe("dark");
});

it("sets, clamps and saves the text size", () => {
  const store = createAppearanceStore();
  expect(store.getState().textSize).toBe(16);
  store.getState().setTextSize(30);
  expect(store.getState().textSize).toBe(19);
  expect(document.documentElement.style.fontSize).toBe("19px");
  expect(createAppearanceStore().getState().textSize).toBe(19);
});
