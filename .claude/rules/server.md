---
paths:
  - "server/**"
---
# Apps Script server

- Runs on Google's V8 runtime, not Node. No `fetch`, `Buffer`, `process`, timers or Node modules. `UrlFetchApp` is synchronous.
- `npm run build` makes one file. A new trigger or entry point must be exported from `main.ts` and added to `ENTRY_POINTS` in `scripts/build-server.mjs`, or Apps Script cannot see it.
- Read and write ranges in one call. Never loop over cells.
- Take the lock late, re-read the rows you will change, write, call `SpreadsheetApp.flush()`, release in `finally`.
- Find columns by header name and rows by ID. Never by position.
- Escape text a user typed if it starts with `=`, `+`, `-` or `@`, so the Sheet does not run it as a formula.
- Responses are always `{ ok: true, data }` or `{ ok: false, error: { code, message, retryable } }`. Apps Script cannot set HTTP status codes.
- Add an OAuth scope to `server/appsscript.json` only in the step that first needs it, and tell the maintainer that Google will ask them to approve it.
- Never log tokens, keys or whole request bodies.
