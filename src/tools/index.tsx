// Compass's tools and where they may go. Chat is Compass's own; Terminal is
// Voltron's shared tool (engine: tauri-plugin-voltron-terminal).
import { Dock, type ToolConfig, type ToolDefinition } from "@jordanpapaleo/voltron-ui";
import { terminalTool } from "@jordanpapaleo/voltron-ui/terminal";
import { tauriTerminalBackend } from "@jordanpapaleo/voltron-ui/terminal/tauri";
import { Chat } from "../components/Chat";

const chatTool: ToolDefinition = {
  id: "chat",
  label: "Chat",
  multiple: true,
  render: () => (
    <Dock.Tab title="Chat">
      <Chat />
    </Dock.Tab>
  ),
};

export const COMPASS_TOOLS: ToolDefinition[] = [
  chatTool,
  terminalTool({ backend: tauriTerminalBackend(), scope: "compass" }),
];

/** Which tools may go in which region, in "+" order. */
export const COMPASS_TOOL_CONFIG: ToolConfig = {
  right: ["chat", "terminal"],
};
