// Optimization suggestions and learned routes, in the left nav (a section)
// and on its rail (a bell with the count that opens the nav).
import { Icon } from "@iconify/react";
import { IconButton, Nav } from "@jordanpapaleo/voltron-ui";
import { useCallback, useEffect, useState } from "react";
import { GATEWAY_URL } from "../lib/gateway";

interface InsightAction {
  type: "override";
  intent: string;
  provider: string;
  model: string;
}
interface Insight {
  id: string;
  severity: "info" | "suggestion" | "warning";
  title: string;
  detail: string;
  action?: InsightAction;
}
interface OverrideEntry {
  provider: string;
  model: string;
}

const SEVERITY: Record<Insight["severity"], { icon: string; cls: string }> = {
  warning: { icon: "uil:exclamation-triangle", cls: "text-warning" },
  suggestion: { icon: "uil:lightbulb-alt", cls: "text-info" },
  info: { icon: "uil:info-circle", cls: "text-[var(--color-text-muted)]" },
};

/** Polls the gateway for suggestions and learned routes while it is online. */
export function useInsights(online: boolean) {
  const [insights, setInsights] = useState<Insight[]>([]);
  const [overrides, setOverrides] = useState<Record<string, OverrideEntry>>({});

  const refresh = useCallback(async () => {
    if (!online) {
      setInsights([]);
      setOverrides({});
      return;
    }
    try {
      const res = await fetch(`${GATEWAY_URL}/v1/insights`);
      const body = (await res.json()) as {
        insights: Insight[];
        overrides: Record<string, OverrideEntry>;
      };
      setInsights(body.insights);
      setOverrides(body.overrides);
    } catch {
      setInsights([]);
      setOverrides({});
    }
  }, [online]);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 10_000);
    return () => clearInterval(t);
  }, [refresh]);

  const apply = async (action: InsightAction) => {
    await fetch(`${GATEWAY_URL}/v1/overrides`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...action, source: "learned" }),
    }).catch(() => {});
    await refresh();
  };

  const remove = async (intent: string) => {
    await fetch(`${GATEWAY_URL}/v1/overrides/${intent}`, { method: "DELETE" }).catch(() => {});
    await refresh();
  };

  return { insights, overrides, apply, remove };
}

function CountBadge({ count }: { count: number }) {
  return count > 0 ? (
    <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-content">
      {count}
    </span>
  ) : null;
}

/** The Notifications section of the left nav. */
export function NotificationsSection({ online }: { online: boolean }) {
  const { insights, overrides, apply, remove } = useInsights(online);
  const overrideEntries = Object.entries(overrides);
  return (
    <Nav.Section
      title={
        <span className="flex items-center gap-1.5">
          Notifications <CountBadge count={insights.length} />
        </span>
      }
    >
      {insights.length === 0 && overrideEntries.length === 0 ? (
        <p className="px-2 py-2 text-xs text-[var(--color-text-muted)]">You're all caught up.</p>
      ) : (
        <div className="flex flex-col gap-2 px-1">
          {insights.map((i) => {
            const sev = SEVERITY[i.severity];
            return (
              <div
                key={i.id}
                className="flex items-start gap-2 rounded-lg border border-[var(--color-border)] bg-base-200 p-2"
              >
                <Icon icon={sev.icon} className={`mt-0.5 shrink-0 text-base ${sev.cls}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium leading-snug">{i.title}</p>
                  <p className="text-[11px] text-[var(--color-text-muted)]">{i.detail}</p>
                  {i.action ? (
                    <button
                      type="button"
                      className="btn btn-primary btn-xs mt-1.5"
                      onClick={() => i.action && apply(i.action)}
                    >
                      Apply
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
          {overrideEntries.length > 0 ? (
            <div className="flex flex-col gap-1">
              <p className="px-1 text-[11px] font-semibold uppercase text-[var(--color-text-muted)]">
                Active learned routes
              </p>
              {overrideEntries.map(([intent, o]) => (
                <div
                  key={intent}
                  className="flex items-center justify-between gap-1 rounded border border-[var(--color-border)] bg-base-200 px-2 py-1 text-xs"
                >
                  <span className="min-w-0 truncate">
                    <span className="badge badge-outline badge-xs mr-1">{intent}</span>→{" "}
                    {o.provider}/{o.model}
                  </span>
                  <IconButton
                    size="sm"
                    label={`Remove override for ${intent}`}
                    onClick={() => remove(intent)}
                  >
                    <Icon icon="uil:times" aria-hidden="true" />
                  </IconButton>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      )}
    </Nav.Section>
  );
}

/** The rail's bell: shows the suggestion count and opens the nav. */
export function NotificationsRailButton({
  online,
  onOpen,
}: {
  online: boolean;
  onOpen: () => void;
}) {
  const { insights } = useInsights(online);
  return (
    <IconButton label="Notifications" className="relative" onClick={onOpen}>
      <Icon icon="uil:bell" className="h-5 w-5" aria-hidden="true" />
      {insights.length > 0 && (
        <span className="absolute -top-0.5 -right-0.5">
          <CountBadge count={insights.length} />
        </span>
      )}
    </IconButton>
  );
}
