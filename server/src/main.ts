import { planSheetSetup, SCHEMA_VERSION } from "./sheet/schema";

/** Replaced at build time by scripts/build-server.mjs. */
declare const __BUILD__: string;

function json(body: unknown): GoogleAppsScript.Content.TextOutput {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

/** Health check. Safe to expose: it returns no family data. */
export function doGet(): GoogleAppsScript.Content.TextOutput {
  return json({ ok: true, build: __BUILD__, schemaVersion: SCHEMA_VERSION });
}

/** Single entry point for the app. Sign-in and tools are added in Phases 0 and 1. */
export function doPost(): GoogleAppsScript.Content.TextOutput {
  return json({ ok: false, error: { code: "NOT_IMPLEMENTED", retryable: false } });
}

/** Run once from the script editor, and again after a schema change. Only ever adds. */
export function setupSheet(): void {
  const id = PropertiesService.getScriptProperties().getProperty("SHEET_ID");
  if (!id) throw new Error("Add SHEET_ID in Project Settings > Script Properties first.");
  const book = SpreadsheetApp.openById(id);

  const existing: Record<string, string[]> = {};
  for (const sheet of book.getSheets()) {
    const width = sheet.getLastColumn();
    existing[sheet.getName()] =
      width === 0 ? [] : (sheet.getRange(1, 1, 1, width).getValues()[0] ?? []).map(String);
  }

  for (const change of planSheetSetup(existing)) {
    const start = change.kind === "CREATE_TAB" ? 1 : change.startColumn;
    const sheet =
      change.kind === "CREATE_TAB"
        ? book.insertSheet(change.tab)
        : book.getSheetByName(change.tab);
    if (!sheet) throw new Error(`Tab ${change.tab} disappeared during setup.`);
    const lastNeeded = start + change.columns.length - 1;
    const extra = lastNeeded - sheet.getMaxColumns();
    if (extra > 0) sheet.insertColumnsAfter(sheet.getMaxColumns(), extra);
    sheet
      .getRange(1, start, 1, change.columns.length)
      .setValues([[...change.columns]])
      .setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
}
