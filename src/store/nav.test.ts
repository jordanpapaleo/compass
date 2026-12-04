import { beforeEach, expect, it } from "vitest";
import { navHistory, reloadNav, useNav } from "./nav";

beforeEach(() => {
  localStorage.clear();
  navHistory.reset("gateway");
});

it("Back after two navigations returns to the first view, and Forward returns again", () => {
  useNav.getState().setView("routing");
  useNav.getState().setView("configuration");
  navHistory.back();
  expect(useNav.getState().view).toBe("routing");
  navHistory.back();
  expect(useNav.getState().view).toBe("gateway");
  navHistory.forward();
  expect(useNav.getState().view).toBe("routing");
});

it("revisiting the current view adds no step", () => {
  useNav.getState().setView("gateway");
  expect(navHistory.getState().entries).toEqual(["gateway"]);
});

it("the saved view follows back and forward", () => {
  useNav.getState().setView("routing");
  navHistory.back();
  expect(localStorage.getItem("compass.nav")).toBe("gateway");
  navHistory.forward();
  expect(localStorage.getItem("compass.nav")).toBe("routing");
});

it("reloadNav restarts history at the saved view", () => {
  localStorage.setItem("compass.nav", "notifications");
  reloadNav();
  expect(useNav.getState().view).toBe("notifications");
  expect(navHistory.getState().entries).toEqual(["notifications"]);
});
