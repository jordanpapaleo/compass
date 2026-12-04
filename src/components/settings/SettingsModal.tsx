// Settings window: Voltron's SettingsDialog with shared Typography and Themes.
// Order is General, Typography, Themes, Models, Terminal, then Compass's own. Gateway configuration stays in the main pane.
import { Icon } from "@iconify/react";
import {
  orderSettingsSections,
  SettingsDialog,
  THEMES,
  type ToolDefinition,
  themesSettingsSection,
  toolSettingsSections,
  typographySettingsSection,
} from "@jordanpapaleo/voltron-ui";
import { chatTool } from "@jordanpapaleo/voltron-ui/chat";
import { terminalTool } from "@jordanpapaleo/voltron-ui/terminal";
import { useMemo } from "react";
import pkg from "../../../package.json";
import { chatBackend, chatStore } from "../../lib/chat";
import { terminalBackend } from "../../lib/terminal";
import { TYPOGRAPHY_DEFAULTS } from "../../lib/typography";
import { useAppearance } from "../../store/appearance";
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
  defaultSection = "general",
}: {
  onClose: () => void;
  /** Section to show first, e.g. "models". */
  defaultSection?: string;
}) {
  const { themeId, setTheme } = useAppearance();
  const toolSections = useMemo(toolSettings, []);
  const sections = orderSettingsSections([
    {
      id: "general",
      label: "General",
      icon: icon("uil:setting"),
      render: () => <General />,
    },
    typographySettingsSection({ defaults: TYPOGRAPHY_DEFAULTS }),
    themesSettingsSection({ value: themeId, onChange: setTheme, themes: SORTED_THEMES }),
    ...toolSections,
  ]);
  return (
    <SettingsDialog onClose={onClose} defaultSection={defaultSection}>
      {sections.map((section) => (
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

/** Compass has no app-wide preferences yet, so General says what this is. */
function General() {
  return (
    <div className="flex flex-col gap-1 text-sm">
      <h3 className="font-semibold">About Compass</h3>
      <p className="opacity-70">Version {pkg.version}</p>
    </div>
  );
}
