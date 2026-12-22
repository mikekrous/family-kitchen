export { testGeminiText } from "./ai/geminiTest";
import { type ApiDeps, handleRequest } from "./api";
import { takeAttempt } from "./auth/signInLimit";
import { handleSignInTest } from "./auth/signInTest";
import { googleWriteDeps } from "./sheet/googleBook";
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

function sha256(text: string): string {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
  // Apps Script gives bytes from -128 to 127.
  return bytes.map((byte) => (byte & 255).toString(16).padStart(2, "0")).join("");
}

function apiDeps(): ApiDeps {
  const properties = PropertiesService.getScriptProperties();
  const sheetId = properties.getProperty("SHEET_ID");
  if (!sheetId) throw new Error("SHEET_ID is missing in Script Properties.");
  return {
    write: googleWriteDeps(sheetId),
    clientId: properties.getProperty("OAUTH_CLIENT_ID"),
    fetchClaims: fetchGoogleClaims,
    attempts: CacheService.getScriptCache()!,
    sha256,
    // Two random UUIDs hold 244 random bits. Math.random would be guessable.
    newToken: () => (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ""),
    // Each roadmap step adds its own.
    tools: {},
  };
}

/** Single entry point for the app. */
export function doPost(e?: GoogleAppsScript.Events.DoPost): GoogleAppsScript.Content.TextOutput {
  const body = e?.postData?.contents ?? "";
  try {
    const deps = apiDeps();
    // Throwaway, until step 0.3 is recorded. It shares the limit, so it is not a way around it.
    const test = handleSignInTest(body, {
      clientId: deps.clientId,
      now: Date.now(),
      fetchClaims: (idToken) => {
        if (takeAttempt(deps.attempts, deps.write) !== "OK") throw new Error("Too many attempts.");
        return fetchGoogleClaims(idToken);
      },
    });
    if (test.ok || test.error.code !== "NOT_IMPLEMENTED") return json(test);
    return json(handleRequest(body, deps));
  } catch (error) {
    console.error(String(error).slice(0, 300));
    return json({ ok: false, error: { code: "TRY_AGAIN", message: "That didn't work. Please try again.", retryable: true } });
  }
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
