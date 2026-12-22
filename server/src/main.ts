export { testGeminiText } from "./ai/geminiTest";
import { handleSignInTest } from "./auth/signInTest";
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

/** Asks Google about an ID token. The token goes in the body, so it stays out of addresses. */
function fetchGoogleClaims(idToken: string): unknown {
  const reply = UrlFetchApp.fetch("https://oauth2.googleapis.com/tokeninfo", {
    method: "post",
    payload: { id_token: idToken },
    muteHttpExceptions: true,
  });
  const status = reply.getResponseCode();
  if (status === 400) return null;
  if (status !== 200) throw new Error(`Google answered ${status}`);
  return JSON.parse(reply.getContentText());
}

/** Single entry point for the app. Only the throwaway sign-in test for now; tools come in Phase 1. */
export function doPost(e?: GoogleAppsScript.Events.DoPost): GoogleAppsScript.Content.TextOutput {
  return json(
    handleSignInTest(e?.postData?.contents ?? "", {
      clientId: PropertiesService.getScriptProperties().getProperty("OAUTH_CLIENT_ID"),
      now: Date.now(),
      fetchClaims: fetchGoogleClaims,
    }),
  );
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
