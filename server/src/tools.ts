/** Tool registry. docs/tools.md explains each one; tests keep the names in step. */
export type Role = "ADMIN" | "MEMBER" | "VISITOR";

export interface ToolSpec {
  /** Who may call it. PROFILE_ONLY people have no login, so they never appear here. */
  roles: readonly Role[];
  /** AI: Gemini may request it. UI: only a person's tap can trigger it. */
  callableBy: "AI_AND_UI" | "UI_ONLY";
}

const ALL: readonly Role[] = ["ADMIN", "MEMBER", "VISITOR"];
const ADMIN: readonly Role[] = ["ADMIN"];

export const TOOLS = {
  getKitchenState: { roles: ALL, callableBy: "AI_AND_UI" },
  updateLeftovers: { roles: ALL, callableBy: "AI_AND_UI" },
  updatePantryItem: { roles: ALL, callableBy: "AI_AND_UI" },
  manageShoppingList: { roles: ALL, callableBy: "AI_AND_UI" },
  parseReceipt: { roles: ALL, callableBy: "UI_ONLY" },
  commitReceipt: { roles: ALL, callableBy: "UI_ONLY" },
  manageMeals: { roles: ALL, callableBy: "AI_AND_UI" },
  suggestMeals: { roles: ALL, callableBy: "AI_AND_UI" },
  manageDietaryProfile: { roles: ALL, callableBy: "AI_AND_UI" },
  reviewPendingEdit: { roles: ADMIN, callableBy: "UI_ONLY" },
  updateSetting: { roles: ADMIN, callableBy: "UI_ONLY" },
  manageAdminTable: { roles: ADMIN, callableBy: "UI_ONLY" },
  undoLast: { roles: ALL, callableBy: "AI_AND_UI" },
} as const satisfies Record<string, ToolSpec>;

export type ToolName = keyof typeof TOOLS;

export function mayUse(name: ToolName, role: Role, via: "AI" | "TAP"): boolean {
  const tool: ToolSpec = TOOLS[name];
  return tool.roles.includes(role) && (via === "TAP" || tool.callableBy === "AI_AND_UI");
}
