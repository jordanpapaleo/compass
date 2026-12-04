import { renderHook, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useSettingsOpen } from "../store/settings-open";
import { useCompassTools } from "./index";

const { chatToolSpy } = vi.hoisted(() => ({ chatToolSpy: vi.fn() }));
vi.mock("@tauri-apps/api/path", () => ({ homeDir: async () => "/Users/me" }));
vi.mock("@jordanpapaleo/voltron-ui/chat", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@jordanpapaleo/voltron-ui/chat")>();
  return {
    ...actual,
    chatTool: (options: Parameters<typeof actual.chatTool>[0]) => {
      chatToolSpy(options);
      return actual.chatTool(options);
    },
  };
});

it("the chat model picker's sign-in opens Settings on Models", async () => {
  useSettingsOpen.setState({ open: false, section: null });
  renderHook(() => useCompassTools());
  await waitFor(() => expect(chatToolSpy).toHaveBeenCalled());
  chatToolSpy.mock.calls.at(-1)?.[0].onSignIn();
  expect(useSettingsOpen.getState()).toEqual({ open: true, section: "models" });
});
