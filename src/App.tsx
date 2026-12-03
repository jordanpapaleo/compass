import { Icon } from "@iconify/react";
import {
  AppFrame,
  Main,
  Pane,
  PanelToggle,
  PaneWorkspace,
  SidePanel,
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
import { NotificationBell } from "./components/NotificationBell";
import { RoutingLog } from "./components/RoutingLog";
import { SettingsModal } from "./components/settings/SettingsModal";
import { fetchHealth } from "./lib/gateway";
import { compassLayout, compassPanes } from "./store/layout";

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
  const chatOpen = layout.state.right?.open ?? false;
  const setChatOpen = (open: boolean) => compassLayout.setOpen("right", open);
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

        <button
          type="button"
          className={`btn btn-sm gap-1.5 ${chatOpen ? "btn-primary" : "btn-ghost"}`}
          aria-label="Toggle chat"
          aria-pressed={chatOpen}
          onClick={() => setChatOpen(!chatOpen)}
        >
          <Icon icon="uil:comments" className="text-lg" /> Chat
        </button>

        <NotificationBell online={online} />

        <GatewayBadge
          state={gateway}
          interactive={IN_TAURI}
          busy={toggling}
          onClick={IN_TAURI ? () => void toggleGateway() : undefined}
        />
        <PanelToggle {...layout.toggle("right")} className="ml-1" />
      </Toolbar>

      <AppFrame.Body>
        <SidePanel {...layout.panel("left")} collapsed={<LeftRail onOpenSettings={openSettings} />}>
          <LeftNav onOpenSettings={openSettings} />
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
          <aside aria-label="Chat" className="flex h-full flex-col">
            <Chat onClose={() => setChatOpen(false)} />
          </aside>
        </SidePanel>
      </AppFrame.Body>

      {showHelp ? <HelpModal onClose={() => setShowHelp(false)} /> : null}
      {settingsOpen && <SettingsModal onClose={() => useSettingsOpen.setState({ open: false })} />}
    </AppFrame>
  );
}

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
  const dot =
    state === "online" ? (
      <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-current" />
    ) : state === "offline" ? (
      <span className="inline-block h-2 w-2 rounded-full bg-current" />
    ) : (
      <span className="loading loading-spinner loading-xs" />
    );

  const label =
    state === "online" ? "gateway online" : state === "offline" ? "gateway offline" : "connecting…";
  const tone =
    state === "online" ? "badge-success" : state === "offline" ? "badge-error" : "badge-ghost";

  if (!interactive) {
    return (
      <span className={`badge ${tone} gap-1.5`}>
        {dot} {label}
      </span>
    );
  }

  // Native app: the badge *is* the on/off switch. Click starts/stops the gateway.
  const title = state === "online" ? "Click to stop the gateway" : "Click to start the gateway";
  return (
    <button
      type="button"
      className={`badge ${tone} gap-1.5 border-0 ${busy ? "opacity-60" : "cursor-pointer hover:brightness-110"}`}
      disabled={busy || state === "connecting"}
      onClick={onClick}
      aria-label={state === "online" ? "Stop gateway" : "Start gateway"}
      title={title}
    >
      {busy ? <span className="loading loading-spinner loading-xs" /> : dot} {label}
    </button>
  );
}
