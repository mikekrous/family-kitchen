/**
 * The Sheet's structure. This file is the source of truth; docs/schema.md explains it
 * and tests/schema keeps the two in step. Change it with the /change-schema skill.
 */
export const SCHEMA_VERSION = 1;

export const SCHEMA = {
  People: ["ID", "Display_Name", "Email", "Google_Sub", "Role", "Type", "Active", "Allergens_Severe", "Intolerances", "Eczema_Triggers", "Preferences", "Notes", "Updated_At"],
  Allergens: ["ID", "Allergen", "Watch_Terms", "Notes", "Updated_At"],
  Meals: ["ID", "Meal_Name", "Ingredients", "Ingredients_Verified", "Verified_By", "Prep_Minutes", "Tags", "Added_By", "Updated_At"],
  Pantry: ["ID", "Item_Name", "Category", "Status", "Qty_Estimate", "Reorder", "Min_Threshold", "Last_Purchased", "Updated_By", "Updated_At"],
  Item_Aliases: ["ID", "Alias", "Item_ID", "Learned_Date"],
  Leftovers: ["ID", "Meal_ID", "Meal_Name", "Servings_Left", "Cooked_Date", "Location", "Fridge_Days_Used", "Location_Since", "Finished", "Updated_By", "Updated_At"],
  Shopping_List: ["ID", "Item_Name", "Qty_Note", "Store_Section", "Reason", "Checked", "Added_By", "Added_Date", "Updated_At"],
  Receipts: ["ID", "Date", "Store", "Total", "Drive_Photo_Link", "Items_Matched", "Uploaded_By"],
  Pending_Edits: ["ID", "Timestamp", "Submitted_By", "Target_Person", "Suggested_Change", "Change_JSON", "Status", "Reviewed_By"],
  House_Rules: ["ID", "Rule", "Active", "Added_By"],
  Settings: ["Key", "Value", "Description"],
  Sessions: ["ID", "Person_ID", "Token_Hash", "Device_Label", "Created_At", "Expires_At", "Revoked"],
  Activity_Log: ["ID", "Timestamp", "Person", "Tool", "Request_ID", "Tab", "Row_ID", "Before", "After", "Undone"],
  Error_Log: ["Timestamp", "Person", "Error", "Detail"],
} as const satisfies Record<string, readonly string[]>;

export type TabName = keyof typeof SCHEMA;

export type SheetChange =
  | { kind: "CREATE_TAB"; tab: TabName; columns: readonly string[] }
  | { kind: "ADD_COLUMNS"; tab: TabName; startColumn: number; columns: readonly string[] };

/** Works out what is missing. It only ever adds: nothing is renamed, moved or removed. */
export function planSheetSetup(existing: Readonly<Record<string, readonly string[]>>): SheetChange[] {
  const changes: SheetChange[] = [];
  for (const tab of Object.keys(SCHEMA) as TabName[]) {
    const wanted: readonly string[] = SCHEMA[tab];
    const current = existing[tab];
    if (!current) {
      changes.push({ kind: "CREATE_TAB", tab, columns: wanted });
      continue;
    }
    const missing = wanted.filter((column) => !current.includes(column));
    if (missing.length > 0) {
      changes.push({ kind: "ADD_COLUMNS", tab, startColumn: current.length + 1, columns: missing });
    }
  }
  return changes;
}
