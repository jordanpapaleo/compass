// Compass's tools and where they may go. Chat is Voltron's shared chat
// (engine: tauri-plugin-voltron-chat); Terminal is Voltron's shared terminal
// (engine: tauri-plugin-voltron-terminal).
import type { ToolConfig, ToolDefinition } from "@jordanpapaleo/voltron-ui";
import { chatTool } from "@jordanpapaleo/voltron-ui/chat";
import { terminalTool } from "@jordanpapaleo/voltron-ui/terminal";
import { homeDir } from "@tauri-apps/api/path";
import { useEffect, useMemo, useState } from "react";
import { chatBackend, chatStore } from "../lib/chat";
import { terminalBackend } from "../lib/terminal";
import { reportPanelError } from "../store/errors";
import { openSettings } from "../store/settings-open";
import { LEFT_TOOL_IDS } from "./left";

/** Which tools may go in which region, in "+" order. */
export const COMPASS_TOOL_CONFIG: ToolConfig = {
  left: LEFT_TOOL_IDS,
  right: ["chat", "terminal"],
};

// The home folder, looked up once. A failure is reported once and leaves new
// chats with no primary folder.
let homeLookup: Promise<string | undefined> | null = null;
function lookUpHome(): Promise<string | undefined> {
  homeLookup ??= homeDir().catch((e) => {
    reportPanelError("Couldn't find your home folder, so new chats start without one", e);
    return undefined;
  });
  return homeLookup;
}

/** Tests: forget the cached lookup. */
export function resetHomeLookup() {
  homeLookup = null;
}

/** Compass's tools; Chat starts new chats in the home folder. */
export function useCompassTools(): ToolDefinition[] {
  // `null` until the lookup settles, so Chat never starts before it has a folder.
  const [home, setHome] = useState<string | undefined | null>(null);
  useEffect(() => {
    let live = true;
    lookUpHome().then((h) => live && setHome(h));
    return () => {
      live = false;
    };
  }, []);
  return useMemo(() => {
    const terminal = terminalTool({ backend: terminalBackend, scope: "compass" });
    if (home === null) return [terminal];
    const chat = chatTool({
      backend: chatBackend(),
      store: chatStore(),
      scope: "compass",
      defaultFolder: home,
      appName: "Compass",
      onError: reportPanelError,
      onSignIn: () => openSettings("models"),
    });
    return [chat, terminal];
  }, [home]);
}
