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
  usePanelLayout,
} from "@jordanpapaleo/voltron-ui";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useEffect, useState } from "react";
import { create } from "zustand";
import { Chat } from "./components/Chat";
import { Configuration } from "./components/Configuration";
import { HelpModal } from "./components/HelpModal";
import { LeftNav, LeftRail } from "./components/layout/LeftNav";
import { RoutingLog } from "./components/RoutingLog";
import { SettingsModal } from "./components/settings/SettingsModal";
import { fetchHealth } from "./lib/gateway";
import { COMPASS_TOOLS, compassLayout, compassPanes, compassRightDock } from "./store/layout";

type GatewayState = "connecting" | "online" | "offline";

// Tauri v2 injects this; absent in the plain browser dashboard.
const IN_TAURI = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

/** Whether the Settings window is open (native menu, nav and rail open it). */
const useSettingsOpen = create<{ open: boolean }>(() => ({ open: false }));
function openSettings() {
  useSettingsOpen.setState({ open: true });
}

export default function App() {
  const [gateway, setGateway] = useState<GatewayState>("connecting");
  const layout = usePanelLayout(compassLayout);
  const [showHelp, setShowHelp] = useState(false);
  const [toggling, setToggling] = useState(false);
  const settingsOpen = useSettingsOpen((s) => s.open);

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
      listen("open-settings", openSettings),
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
            <LeftRail
              online={online}
              onOpenSettings={openSettings}
              onExpand={() => compassLayout.setOpen("left", true)}
            />
          }
        >
          <LeftNav online={online} onOpenSettings={openSettings} />
        </SidePanel>
        <Main className="p-1">
          <PaneWorkspace layout={compassPanes}>
            {() => (
              <Pane title="Gateway" context={gateway === "connecting" ? "connecting…" : gateway}>
                <div className="min-h-0 flex-1 overflow-y-auto p-6">
                  <div className="flex flex-col gap-4">
                    <div id="configuration" className="scroll-mt-6">
                      <Configuration online={online} />
                    </div>
                    <RoutingLog />
                  </div>
                </div>
              </Pane>
            )}
          </PaneWorkspace>
        </Main>
        <SidePanel {...layout.panel("right")}>
          <div className="flex h-full min-h-0 flex-col p-1">
            <Dock dock={compassRightDock} tools={COMPASS_TOOLS}>
              {() => (
                <Dock.Tab title="Chat">
                  <Chat />
                </Dock.Tab>
              )}
            </Dock>
          </div>
        </SidePanel>
      </AppFrame.Body>

      {showHelp ? <HelpModal onClose={() => setShowHelp(false)} /> : null}
      {settingsOpen && <SettingsModal onClose={() => useSettingsOpen.setState({ open: false })} />}
    </AppFrame>
  );
}

const GATEWAY_TONE = { online: "ok", offline: "error", connecting: "busy" } as const;
const GATEWAY_LABEL = {
  online: "gateway online",
  offline: "gateway offline",
  connecting: "connecting…",
} as const;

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
