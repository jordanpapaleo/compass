// The left Dock's tools, defined once: a locked title over the nav. The store,
// the "+" menu config and the app's tab titles all read from here.
export const LEFT_TOOLS = [
  { id: "header", label: "Compass", locked: true as const },
  { id: "nav", label: "Navigation" },
];

/** Tool ids in "+" order. */
export const LEFT_TOOL_IDS = LEFT_TOOLS.map((t) => t.id);

/** Where the left Dock starts: the locked header window over the nav. */
export const LEFT_HEADER = { id: "header", tool: "header" };
export const LEFT_NAV = { id: "nav", tool: "nav" };
