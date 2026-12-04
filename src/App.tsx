import { Icon } from "@iconify/react";
import {
  AppFrame,
  Dock,
  Main,
  Pane,
  PanelToggle,
  PaneWorkspace,
  SidePanel,
  StatusPill,
  Toolbar,
  toolsFor,
  usePanelLayout,
} from "@jordanpapaleo/voltron-ui";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useEffect, useState } from "react";
import { ConfigurationView } from "./components/Configuration";
import { GatewayView } from "./components/GatewayView";
import { HelpModal } from "./components/HelpModal";
import { LeftNav, LeftRail, NAV_ITEMS } from "./components/layout/LeftNav";
import { NotificationsView, useInsights } from "./components/Notifications";
import { PanelErrorBanner } from "./components/PanelErrorBanner";
import { RoutingLog } from "./components/RoutingLog";
import { SettingsModal } from "./components/settings/SettingsModal";
import { fetchHealth } from "./lib/gateway";
import { GATEWAY_LABEL, GATEWAY_TONE, type GatewayState } from "./lib/gateway-status";
import { compassLayout, compassPanes, compassRightDock } from "./store/layout";
import { useNav } from "./store/nav";
import { closeSettings, openSettings, useSettingsOpen } from "./store/settings-open";
import { COMPASS_TOOL_CONFIG, useCompassTools } from "./tools";

// Tauri v2 injects this; absent in the plain browser dashboard.
const IN_TAURI = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export default function App() {
  const [gateway, setGateway] = useState<GatewayState>("connecting");
  const layout = usePanelLayout(compassLayout);
  const [showHelp, setShowHelp] = useState(false);
  const [toggling, setToggling] = useState(false);
  const settingsOpen = useSettingsOpen((s) => s.open);
  const settingsSection = useSettingsOpen((s) => s.section);
  const tools = useCompassTools();
  const view = useNav((s) => s.view);

  // Poll gateway liveness.
  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      try {
        await fetchHealth();
        if (!cancelled) setGateway("online");
      } catch {
        if (!cancelled) setGateway("offline");
      }
    };
    poll();
    const interval = setInterval(poll, 3000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  // Native menu → Help / Settings (only fires under Tauri).
  useEffect(() => {
    if (!IN_TAURI) return;
    const uns = [
      listen("show-help", () => setShowHelp(true)),
      listen("open-settings", () => openSettings()),
    ];
    return () => {
      Promise.all(uns).then((fns) => {
        for (const f of fns) f();
      });
    };
  }, []);

  const toggleGateway = async () => {
    if (!IN_TAURI) return;
    setToggling(true);
    try {
      if (gateway === "online") await invoke("gateway_stop");
      else await invoke("gateway_start");
    } catch {
      /* ignore */
    }
    setToggling(false);
  };

  const online = gateway === "online";
  const insights = useInsights(online);
  const notificationCount = insights.insights.length;
  const current = NAV_ITEMS.find((item) => item.id === view) ?? NAV_ITEMS[0];

  return (
    <AppFrame collapseBelow={900}>
      <Toolbar>
        <PanelToggle {...layout.toggle("left")} className="mr-1" />
        <Toolbar.DragRegion />

        <GatewayBadge
          state={gateway}
          interactive={IN_TAURI}
          busy={toggling}
          onClick={IN_TAURI ? () => void toggleGateway() : undefined}
        />
        <PanelToggle {...layout.toggle("right")} className="ml-1" />
      </Toolbar>

      <AppFrame.Body>
        <SidePanel
          {...layout.panel("left")}
          collapsed={
            <LeftRail notificationCount={notificationCount} onOpenSettings={() => openSettings()} />
          }
        >
          <LeftNav notificationCount={notificationCount} onOpenSettings={() => openSettings()} />
        </SidePanel>
        <Main className="p-1">
          <PaneWorkspace layout={compassPanes}>
            {() => (
              <Pane
                title={current.label}
                icon={<Icon icon={current.icon} className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                <div className="min-h-0 flex-1 overflow-y-auto p-6">
                  {view === "gateway" ? (
                    <GatewayView
                      state={gateway}
                      busy={toggling}
                      onToggle={IN_TAURI ? () => void toggleGateway() : undefined}
                    />
                  ) : view === "notifications" ? (
                    <NotificationsView {...insights} />
                  ) : view === "configuration" ? (
                    <ConfigurationView online={online} />
                  ) : (
                    <RoutingLog />
                  )}
                </div>
              </Pane>
            )}
          </PaneWorkspace>
        </Main>
        <SidePanel {...layout.panel("right")}>
          <div className="flex h-full min-h-0 flex-col p-1">
            <Dock dock={compassRightDock} tools={toolsFor("right", tools, COMPASS_TOOL_CONFIG)} />
          </div>
        </SidePanel>
      </AppFrame.Body>

      {showHelp ? <HelpModal onClose={() => setShowHelp(false)} /> : null}
      <PanelErrorBanner />
      {settingsOpen && (
        <SettingsModal defaultSection={settingsSection ?? undefined} onClose={closeSettings} />
      )}
    </AppFrame>
  );
}

/** The gateway's state as the shared toolbar status; in the app it starts/stops the gateway. */
function GatewayBadge({
  state,
  interactive = false,
  busy = false,
  onClick,
}: {
  state: GatewayState;
  interactive?: boolean;
  busy?: boolean;
  onClick?: () => void;
}) {
  return (
    <StatusPill
      tone={busy ? "busy" : GATEWAY_TONE[state]}
      label={GATEWAY_LABEL[state]}
      ariaLabel={interactive ? (state === "online" ? "Stop gateway" : "Start gateway") : undefined}
      title={
        interactive
          ? state === "online"
            ? "Click to stop the gateway"
            : "Click to start the gateway"
          : undefined
      }
      onClick={interactive ? onClick : undefined}
      disabled={busy || state === "connecting"}
    />
  );
}
