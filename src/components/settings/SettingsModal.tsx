// Settings window: Voltron's SettingsDialog with the shared theme picker and a
// text size control. Gateway configuration stays in the main pane.
import { Icon } from "@iconify/react";
import {
  SettingRange,
  SettingsDialog,
  THEMES,
  ThemePicker,
  type ToolDefinition,
  toolSettingsSections,
} from "@jordanpapaleo/voltron-ui";
import { chatTool } from "@jordanpapaleo/voltron-ui/chat";
import { terminalTool } from "@jordanpapaleo/voltron-ui/terminal";
import { useMemo } from "react";
import { chatBackend, chatStore } from "../../lib/chat";
import { terminalBackend } from "../../lib/terminal";
import { TEXT_SIZE, useAppearance } from "../../store/appearance";
import { reportPanelError } from "../../store/errors";

const SORTED_THEMES = [...THEMES].sort((a, b) =>
  a.colorScheme !== b.colorScheme
    ? a.colorScheme === "light"
      ? -1
      : 1
    : a.name.localeCompare(b.name),
);

const icon = (name: string) => <Icon icon={name} className="h-4 w-4" aria-hidden="true" />;

/**
 * Settings that come with Voltron's tools: the Chat tool brings Models, the
 * Terminal tool brings Terminal. Only their `settings` are used here.
 */
function toolSettings() {
  const chat = chatTool({
    backend: chatBackend(),
    store: chatStore(),
    scope: "compass",
    appName: "Compass",
    onError: reportPanelError,
  });
  const terminal = terminalTool({ backend: terminalBackend, scope: "compass" });
  const tools: ToolDefinition[] = [
    {
      ...chat,
      settings: chat.settings && { ...chat.settings, icon: icon("uil:brackets-curly") },
    },
    {
      ...terminal,
      settings: terminal.settings && { ...terminal.settings, icon: icon("uil:window") },
    },
  ];
  return toolSettingsSections(tools);
}

export function SettingsModal({
  onClose,
  defaultSection = "typography",
}: {
  onClose: () => void;
  /** Section to show first, e.g. "models". */
  defaultSection?: string;
}) {
  const { themeId, textSize, setTheme, setTextSize } = useAppearance();
  const toolSections = useMemo(toolSettings, []);
  return (
    <SettingsDialog onClose={onClose} defaultSection={defaultSection}>
      <SettingsDialog.Section id="typography" label="Typography" icon={icon("uil:text-size")}>
        <SettingRange
          label="Text size"
          value={textSize}
          min={TEXT_SIZE.min}
          max={TEXT_SIZE.max}
          onChange={setTextSize}
        />
      </SettingsDialog.Section>
      <SettingsDialog.Section id="themes" label="Themes" icon={icon("uil:palette")}>
        <ThemePicker value={themeId} onChange={setTheme} themes={SORTED_THEMES} />
      </SettingsDialog.Section>
      {toolSections.map((section) => (
        <SettingsDialog.Section
          key={section.id}
          id={section.id}
          label={section.label}
          icon={section.icon}
        >
          {section.render()}
        </SettingsDialog.Section>
      ))}
    </SettingsDialog>
  );
}
