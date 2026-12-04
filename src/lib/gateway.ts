/** Client for the local Compass gateway sidecar. */

export const GATEWAY_URL = "http://localhost:4000";

export interface ProviderStatus {
  name: string;
  key_configured: boolean;
}

export interface Health {
  status: string;
  service: string;
  providers: ProviderStatus[];
}

export interface GitContextSnapshot {
  branch: string;
  dirty: boolean;
  changed_files: number;
  insertions: number;
  deletions: number;
}

export interface RoutingLogEntry {
  id: string;
  ts: string;
  git?: GitContextSnapshot | null;
  intent: string;
  intent_source: "explicit" | "detected" | "passthrough";
  provider: string;
  model: string;
  rule: string;
  reason: string[];
  status: "ok" | "error";
  error?: string;
  latency_ms: number;
  input_tokens: number | null;
  output_tokens: number | null;
  cost_usd: number | null;
  stream: boolean;
}

export async function fetchHealth(): Promise<Health> {
  const res = await fetch(`${GATEWAY_URL}/health`);
  return (await res.json()) as Health;
}

export async function fetchRoutingLog(limit = 50): Promise<RoutingLogEntry[]> {
  const res = await fetch(`${GATEWAY_URL}/v1/routing-log?limit=${limit}`);
  const body = (await res.json()) as { entries: RoutingLogEntry[] };
  return body.entries;
}

// ── Provider management ────────────────────────────────────────────

export interface ProviderInfo {
  name: string;
  label: string;
  configured: boolean;
  custom: boolean;
  field: "api_key" | "base_url";
  models?: string[];
}

export async function fetchProviders(): Promise<ProviderInfo[]> {
  const res = await fetch(`${GATEWAY_URL}/v1/providers`);
  const body = (await res.json()) as { providers: ProviderInfo[] };
  return body.providers;
}

export async function setProviderKey(name: string, value: string): Promise<void> {
  await fetch(`${GATEWAY_URL}/v1/providers/${name}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ value }),
  });
}

export async function clearProviderKey(name: string): Promise<void> {
  await fetch(`${GATEWAY_URL}/v1/providers/${name}`, { method: "DELETE" });
}

export interface NewCustomProvider {
  id: string;
  label: string;
  base_url: string;
  api_key: string;
  models: string[];
  /** Optional: assign models to tiers so compass/auto can route to this provider. */
  tiers?: { cheap?: string; balanced?: string; premium?: string };
}

/** Returns an error message on failure, or null on success. */
export async function addCustomProvider(cp: NewCustomProvider): Promise<string | null> {
  const res = await fetch(`${GATEWAY_URL}/v1/custom-providers`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(cp),
  });
  if (res.ok) return null;
  const body = (await res.json().catch(() => null)) as { error?: { message: string } } | null;
  return body?.error?.message ?? `error ${res.status}`;
}

export async function removeCustomProvider(id: string): Promise<void> {
  await fetch(`${GATEWAY_URL}/v1/custom-providers/${id}`, { method: "DELETE" });
}

// ── Routable model catalog (Gateway chips) ─────────────────────────

export interface RoutableModel {
  model: string;
  provider: string;
  enabled: boolean;
  /** Its provider has a key — unconfigured models still show, greyed. */
  configured: boolean;
}

export async function fetchModels(): Promise<RoutableModel[]> {
  const res = await fetch(`${GATEWAY_URL}/v1/models`);
  const body = (await res.json()) as { models: RoutableModel[] };
  return body.models;
}

export async function setModelEnabled(model: string, enabled: boolean): Promise<void> {
  await fetch(`${GATEWAY_URL}/v1/models/${encodeURIComponent(model)}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ enabled }),
  });
}
