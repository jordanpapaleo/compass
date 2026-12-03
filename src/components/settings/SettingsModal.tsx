// Settings window: Voltron's SettingsDialog with the shared theme picker and a
// text size control. Gateway configuration stays in the main pane.
import { Icon } from "@iconify/react";
import { SettingRange, SettingsDialog, THEMES, ThemePicker } from "@jordanpapaleo/voltron-ui";
import { TEXT_SIZE, useAppearance } from "../../store/appearance";

const SORTED_THEMES = [...THEMES].sort((a, b) =>
  a.colorScheme !== b.colorScheme
    ? a.colorScheme === "light"
      ? -1
      : 1
    : a.name.localeCompare(b.name),
);

const icon = (name: string) => <Icon icon={name} className="h-4 w-4" aria-hidden="true" />;

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const { themeId, textSize, setTheme, setTextSize } = useAppearance();
  return (
    <SettingsDialog onClose={onClose} defaultSection="typography">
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
    </SettingsDialog>
  );
}
