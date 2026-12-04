// Optimization suggestions and learned routes. The left nav shows the count;
// the Notifications view in the main panel lists them with their actions.
import { Icon } from "@iconify/react";
import { IconButton } from "@jordanpapaleo/voltron-ui";
import { useCallback, useEffect, useState } from "react";
import { GATEWAY_URL } from "../lib/gateway";

export interface InsightAction {
  type: "override";
  intent: string;
  provider: string;
  model: string;
}
export interface Insight {
  id: string;
  severity: "info" | "suggestion" | "warning";
  title: string;
  detail: string;
  action?: InsightAction;
}
export interface OverrideEntry {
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
        insights?: Insight[];
        overrides?: Record<string, OverrideEntry>;
      };
      // A malformed answer counts as nothing to show, never a crash.
      setInsights(Array.isArray(body?.insights) ? body.insights : []);
      setOverrides(body?.overrides ?? {});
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

export type Insights = ReturnType<typeof useInsights>;

/** The Notifications view: suggestion cards with Apply, then the learned routes in effect. */
export function NotificationsView({ insights, overrides, apply, remove }: Insights) {
  const overrideEntries = Object.entries(overrides);
  if (insights.length === 0 && overrideEntries.length === 0) {
    return <p className="text-sm text-[var(--color-text-muted)]">You're all caught up.</p>;
  }
  return (
    <div className="flex flex-col gap-6">
      {insights.length > 0 ? (
        <ul aria-label="Notifications" className="flex flex-col gap-2">
          {insights.map((i) => {
            const sev = SEVERITY[i.severity];
            return (
              <li
                key={i.id}
                className="flex items-start gap-3 rounded-lg border border-[var(--color-border)] bg-base-200 p-3"
              >
                <Icon
                  icon={sev.icon}
                  className={`mt-0.5 h-4 w-4 shrink-0 ${sev.cls}`}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium leading-snug">{i.title}</p>
                  <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">{i.detail}</p>
                </div>
                {i.action ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-xs shrink-0"
                    onClick={() => i.action && apply(i.action)}
                  >
                    Apply
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      {overrideEntries.length > 0 ? (
        <section>
          <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wide opacity-60">
            Active learned routes
          </h2>
          <ul className="flex flex-col gap-1">
            {overrideEntries.map(([intent, o]) => (
              <li
                key={intent}
                className="flex items-center justify-between gap-2 rounded border border-[var(--color-border)] bg-base-200 px-3 py-1.5 text-sm"
              >
                <span className="min-w-0 truncate">
                  <span className="badge badge-outline badge-sm mr-1.5">{intent}</span>→{" "}
                  <span className="font-mono text-xs">
                    {o.provider}/{o.model}
                  </span>
                </span>
                <IconButton
                  size="sm"
                  label={`Remove override for ${intent}`}
                  onClick={() => remove(intent)}
                >
                  <Icon icon="uil:trash-alt" aria-hidden="true" />
                </IconButton>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
