// Throwaway, for roadmap step 0.4. Delete once the result is in docs/decisions.md.
// Run from the script editor only: no web request can reach it, so strangers cannot spend credit.
import { buildGeminiRequest, readGeminiReply } from "./gemini";

export function findSetting(rows: readonly (readonly unknown[])[], key: string): string | null {
  const header = rows[0] ?? [];
  const keyColumn = header.indexOf("Key");
  const row = rows.slice(1).find((r) => r[keyColumn] === key);
  return String(row?.[header.indexOf("Value")] ?? "").trim() || null;
}

const PHRASES = [
  "We finished the chili",
  "We're out of milk",
  "Put paper towels on the list",
  "We ate two servings of the lasagna",
  "What should we have for dinner?",
];

const SCHEMA = {
  type: "object",
  properties: {
    intent: { type: "string", enum: ["LEFTOVER_EATEN", "OUT_OF_ITEM", "ADD_TO_LIST", "DINNER_IDEAS", "OTHER"] },
    item: { type: ["string", "null"], description: "The food or product named, or null" },
    servings: { type: ["integer", "null"], description: "Only if a number was said" },
  },
  required: ["intent", "item", "servings"],
};

export function testGeminiText(): void {
  const properties = PropertiesService.getScriptProperties();
  const key = properties.getProperty("GEMINI_API_KEY");
  const sheetId = properties.getProperty("SHEET_ID");
  if (!key || !sheetId) throw new Error("Add GEMINI_API_KEY and SHEET_ID in Script Properties first.");
  const settings = SpreadsheetApp.openById(sheetId).getSheetByName("Settings");
  const model = findSetting(settings?.getDataRange().getValues() ?? [], "Chat_Model");
  if (!model) throw new Error("Add a Chat_Model row to the Settings tab first.");

  console.log(`Model: ${model}`);
  for (const phrase of PHRASES) {
    const ask = { model, schema: SCHEMA, text: `Sort this message from a household kitchen app. Message: ${JSON.stringify(phrase)}` };
    const start = Date.now();
    const response = UrlFetchApp.fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "post",
      contentType: "application/json",
      headers: { "x-goog-api-key": key, "Api-Revision": "2026-05-20" },
      payload: JSON.stringify(buildGeminiRequest(ask)),
      muteHttpExceptions: true,
    });
    const ms = Date.now() - start;
    const reply = readGeminiReply(response.getResponseCode(), response.getContentText());
    console.log(`${phrase} | ${ms} ms | ${JSON.stringify(reply).split(key).join("[key]")}`);
    if (!reply.ok && !reply.retryable) break;
  }
  console.log("Finished. Copy this whole log to Claude.");
}
