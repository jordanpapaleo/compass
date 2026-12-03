// The left side: an empty nav with Settings in the footer, and the rail it
// collapses to. Compass's settings live inline (Configuration), so Settings
// brings that into view.
import { IconRail, Nav, SettingsButton } from "@jordanpapaleo/voltron-ui";

export function LeftNav({ onOpenSettings }: { onOpenSettings: () => void }) {
  return (
    <Nav label="Navigation">
      <Nav.Body>{null}</Nav.Body>
      <Nav.Footer>
        <SettingsButton onClick={onOpenSettings} />
      </Nav.Footer>
    </Nav>
  );
}

export function LeftRail({ onOpenSettings }: { onOpenSettings: () => void }) {
  return (
    <IconRail>
      <IconRail.Spacer />
      <SettingsButton onClick={onOpenSettings} />
    </IconRail>
  );
}
