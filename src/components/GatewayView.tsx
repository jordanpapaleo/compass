// The Gateway view: whether the gateway is running (and a way to start or stop
// it in the app), then the routable models it can send requests to.
import { StatusDot } from "@jordanpapaleo/voltron-ui";
import { useCallback, useEffect, useState } from "react";
import { fetchModels, GATEWAY_URL, type RoutableModel, setModelEnabled } from "../lib/gateway";
import { GATEWAY_LABEL, GATEWAY_TONE, type GatewayState } from "../lib/gateway-status";
import { GatewaySection } from "./GatewaySection";
import { ViewSection } from "./ViewSection";

/** Polls the model catalog while the gateway is online; toggles are optimistic. */
export function useModels(online: boolean) {
  const [models, setModels] = useState<RoutableModel[] | null>(null);

  const refresh = useCallback(async () => {
    if (!online) {
      setModels(null);
      return;
    }
    try {
      setModels(await fetchModels());
    } catch {
      setModels(null);
    }
  }, [online]);

  useEffect(() => {
    void refresh();
    if (!online) return;
    const t = setInterval(() => void refresh(), 3000);
    return () => clearInterval(t);
  }, [online, refresh]);

  const toggle = (model: string, enabled: boolean) => {
    setModels((prev) => prev?.map((m) => (m.model === model ? { ...m, enabled } : m)) ?? prev);
    setModelEnabled(model, enabled)
      .then(refresh)
      .catch(() => {});
  };

  return { models, toggle };
}

export function GatewayView({
  state,
  busy = false,
  onToggle,
}: {
  state: GatewayState;
  busy?: boolean;
  /** Starts or stops the gateway; absent outside the app. */
  onToggle?: () => void;
}) {
  const online = state === "online";
  const { models, toggle } = useModels(online);
  // Count what can actually route: catalog entries whose provider has a key.
  const ready = models?.filter((m) => m.configured) ?? [];
  const active = ready.filter((m) => m.enabled).length;

  return (
    <div className="flex flex-col gap-6">
      <ViewSection title="Status" icon="uil:server">
        <div className="flex items-center gap-2 text-sm">
          <StatusDot tone={busy ? "busy" : GATEWAY_TONE[state]} />
          <span className="font-medium">{GATEWAY_LABEL[state]}</span>
          <span className="font-mono text-xs text-[var(--color-text-muted)]">{GATEWAY_URL}</span>
          <span className="flex-1" />
          {onToggle ? (
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              disabled={busy || state === "connecting"}
              onClick={onToggle}
            >
              {online ? "Stop gateway" : "Start gateway"}
            </button>
          ) : null}
        </div>
        {state === "offline" ? (
          <p className="text-xs text-[var(--color-text-muted)]">
            No gateway on {GATEWAY_URL}. Start it with{" "}
            <span className="code">cd gateway && npm run dev</span> or relaunch the app.
          </p>
        ) : null}
      </ViewSection>

      <ViewSection
        title="Routable models"
        icon="uil:sitemap"
        aside={online ? `${active} of ${ready.length} routable` : undefined}
      >
        <GatewaySection models={models} online={online} onToggle={toggle} />
      </ViewSection>
    </div>
  );
}
