// The left side: an empty nav with Settings in the footer, and the rail it
// collapses to. Compass's settings live inline (Configuration), so Settings
// brings that into view.
import { Icon } from "@iconify/react";
import { IconRail, Nav, SettingsButton } from "@jordanpapaleo/voltron-ui";

export function LeftNav({ onOpenSettings }: { onOpenSettings: () => void }) {
  return (
    <Nav label="Navigation">
      <Nav.Header>
        <Nav.Title
          icon={<Icon icon="uil:compass" className="h-5 w-5 text-primary" aria-hidden="true" />}
        >
          Compass
        </Nav.Title>
      </Nav.Header>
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
