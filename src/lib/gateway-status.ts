// The gateway's liveness, and how every status surface (toolbar, Gateway view)
// names and colors it.
import type { StatusTone } from "@jordanpapaleo/voltron-ui";

export type GatewayState = "connecting" | "online" | "offline";

export const GATEWAY_TONE: Record<GatewayState, StatusTone> = {
  online: "ok",
  offline: "error",
  connecting: "busy",
};

export const GATEWAY_LABEL: Record<GatewayState, string> = {
  online: "Active",
  offline: "Inactive",
  connecting: "Connecting…",
};
