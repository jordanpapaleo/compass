// The left side: the Compass title, Notifications, and Settings in the
// footer; collapsed, the rail keeps the bell and Settings.
import { Icon } from "@iconify/react";
import { IconRail, Nav, SettingsButton } from "@jordanpapaleo/voltron-ui";
import { NotificationsRailButton, NotificationsSection } from "../Notifications";

interface LeftSideProps {
  online: boolean;
  onOpenSettings: () => void;
}

export function LeftNav({ online, onOpenSettings }: LeftSideProps) {
  return (
    <Nav label="Navigation">
      <Nav.Header>
        <Nav.Title
          icon={<Icon icon="uil:compass" className="h-5 w-5 text-primary" aria-hidden="true" />}
        >
          Compass
        </Nav.Title>
      </Nav.Header>
      <Nav.Body>
        <NotificationsSection online={online} />
      </Nav.Body>
      <Nav.Footer>
        <SettingsButton onClick={onOpenSettings} />
      </Nav.Footer>
    </Nav>
  );
}

export function LeftRail({
  online,
  onOpenSettings,
  onExpand,
}: LeftSideProps & { onExpand: () => void }) {
  return (
    <IconRail>
      <NotificationsRailButton online={online} onOpen={onExpand} />
      <IconRail.Spacer />
      <SettingsButton onClick={onOpenSettings} />
    </IconRail>
  );
}
