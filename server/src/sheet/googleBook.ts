// Thin wrapper around Google. Anything worth testing belongs in write.ts or batch.ts.
// Reads use SpreadsheetApp, because the Sheets API allows only 60 reads a minute for the whole
// family. Saves use the Sheets API, because only it can save several things as one.
import { toBatchRequests } from "./batch";
import type { TabName } from "./schema";
import type { Book, WriteDeps } from "./write";

const LOCK_WAIT_MS = 20_000;

export function openBook(spreadsheetId: string): Book {
  let opened: GoogleAppsScript.Spreadsheet.Spreadsheet | undefined;
  const book = () => (opened ??= SpreadsheetApp.openById(spreadsheetId));
  const tab = (name: TabName) => {
    const sheet = book().getSheetByName(name);
    if (!sheet) throw new Error(`The Sheet has no ${name} tab. Run setupSheet.`);
    return sheet;
  };
  const read = (range: GoogleAppsScript.Spreadsheet.Range): unknown[][] => {
    const values: unknown[][] = range.getValues();
    // The app saves dates as text. One typed by hand arrives as a Date, so make it match.
    return values.map((row) => row.map((value) =>
      value instanceof Date ? Utilities.formatDate(value, book().getSpreadsheetTimeZone(), "yyyy-MM-dd") : value));
  };

  const readTabs = (tabs: readonly TabName[]) => {
    const grids: Partial<Record<TabName, unknown[][]>> = {};
    for (const name of tabs) grids[name] = read(tab(name).getDataRange());
    return grids;
  };

  return {
    read: readTabs,
    load(tabs) {
      // Open again under the lock, so nothing read before it is reused.
      SpreadsheetApp.flush();
      opened = undefined;
      const grids = readTabs(tabs);
      const log = tab("Activity_Log");
      const logHeader = read(log.getRange(1, 1, 1, Math.max(1, log.getLastColumn())))[0]!;
      const column = logHeader.indexOf("Request_ID");
      if (column < 0) throw new Error("Activity_Log has no Request_ID column. Run setupSheet.");
      const requestIds = read(log.getRange(1, column + 1, log.getLastRow(), 1)).map((row) => row[0]);
      return { grids, logHeader, requestIds };
    },
    readLog(firstRow, count) {
      const log = tab("Activity_Log");
      return read(log.getRange(firstRow, 1, count, log.getLastColumn()));
    },
    commit(ops) {
      const names = [...new Set(ops.map((op) => op.tab))];
      const sheetIds = Object.fromEntries(names.map((name) => [name, tab(name).getSheetId()]));
      Sheets!.Spreadsheets!.batchUpdate({ requests: toBatchRequests(ops, sheetIds) }, spreadsheetId);
    },
  };
}

export function googleWriteDeps(spreadsheetId: string): WriteDeps {
  return {
    book: openBook(spreadsheetId),
    withLock(work) {
      const lock = LockService.getScriptLock();
      if (!lock.tryLock(LOCK_WAIT_MS)) return null;
      try {
        return work();
      } finally {
        lock.releaseLock();
      }
    },
    now: () => Date.now(),
    newId: () => Utilities.getUuid(),
    onError: (error) => console.error(String(error).slice(0, 300)),
  };
}
