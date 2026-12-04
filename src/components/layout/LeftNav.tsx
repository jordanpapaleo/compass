// The left side, built like Helm's and Judgement's: a locked header window with
// the Compass title, then a Nav window with one row per view (Gateway, Notifications with its count, Configuration,
// Routing). Settings sits in the panel and rail footers, so closing Nav keeps it.
import { Icon } from "@iconify/react";
import { IconButton, IconRail, Nav, SettingsButton } from "@jordanpapaleo/voltron-ui";
import { type NavView, useNav } from "../../store/nav";

export const NAV_ITEMS: { id: NavView; label: string; icon: string }[] = [
  { id: "gateway", label: "Gateway", icon: "uil:server" },
  { id: "notifications", label: "Notifications", icon: "uil:bell" },
  { id: "configuration", label: "Configuration", icon: "uil:sliders-v-alt" },
  { id: "routing", label: "Routing", icon: "uil:directions" },
];

interface LeftSideProps {
  /** How many notifications are waiting. */
  notificationCount: number;
}

interface LeftRailProps extends LeftSideProps {
  onOpenSettings: () => void;
  /** Called after a rail icon picks a view: the app reopens the panel and focuses the Nav window. */
  onPick?: () => void;
}

const count = (n: number) => (
  <span className={`text-xs ${n > 0 ? "text-primary" : "opacity-40"}`}>{n}</span>
);

/** The locked top window of the left dock: the Compass title. */
export function LeftHeader() {
  return (
    <Nav.Title
      icon={
        <img
          src="/app-icon.png"
          alt=""
          width={24}
          height={24}
          className="h-6 w-6 shrink-0 rounded-md"
        />
      }
    >
      Compass
    </Nav.Title>
  );
}

/** The Nav tool: one row per view. */
export function LeftNav({ notificationCount }: LeftSideProps) {
  const { view, setView } = useNav();
  return (
    <Nav label="Navigation" className="min-w-0 overflow-hidden">
      <Nav.Header>
        {NAV_ITEMS.map((item) => (
          <Nav.Row
            key={item.id}
            current={view === item.id}
            onClick={() => setView(item.id)}
            icon={<Icon icon={item.icon} className="h-4 w-4 shrink-0" aria-hidden="true" />}
            trailing={item.id === "notifications" ? count(notificationCount) : undefined}
          >
            {item.label}
          </Nav.Row>
        ))}
      </Nav.Header>
    </Nav>
  );
}

/** The closed state: one icon per view, Settings at the bottom. */
export function LeftRail({ notificationCount, onOpenSettings, onPick }: LeftRailProps) {
  const { view, setView } = useNav();
  return (
    <IconRail footer={<SettingsButton onClick={onOpenSettings} />}>
      {NAV_ITEMS.map((item) => {
        const current = view === item.id;
        const badge = item.id === "notifications" && notificationCount > 0;
        return (
          <IconButton
            key={item.id}
            label={item.label}
            title={
              item.id === "notifications" ? `${item.label} (${notificationCount})` : item.label
            }
            aria-current={current ? "page" : undefined}
            onClick={() => {
              setView(item.id);
              onPick?.();
            }}
            className={`relative ${current ? "text-primary" : ""}`}
          >
            <Icon icon={item.icon} className="h-5 w-5" aria-hidden="true" />
            {badge && (
              <span
                aria-hidden="true"
                className="absolute top-1 right-1 h-2 w-2 rounded-full bg-primary"
              />
            )}
          </IconButton>
        );
      })}
    </IconRail>
  );
}
