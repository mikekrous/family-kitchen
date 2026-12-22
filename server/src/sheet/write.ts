// The one way to change the Sheet. No Google calls here: googleBook.ts supplies those.
import { TOOLS, type Role, type ToolName, type ToolSpec } from "../tools";
import { SCHEMA, type TabName } from "./schema";
import { type Cell, idColumn, parseTable, type Row, type Table } from "./table";

export type DataTab = Exclude<TabName, "Activity_Log" | "Error_Log">;

export type Change =
  | { kind: "ADD"; tab: DataTab; values: Row }
  | { kind: "UPDATE"; tab: DataTab; id: string; values: Row }
  | { kind: "REMOVE"; tab: DataTab; id: string };

/** Row numbers start at 1, columns at 0. */
export type Op =
  | { kind: "SET"; tab: TabName; row: number; column: number; value: Cell }
  | { kind: "APPEND"; tab: TabName; rows: readonly (readonly Cell[])[] }
  | { kind: "DELETE"; tab: TabName; row: number };

export interface Book {
  load(tabs: readonly DataTab[]): {
    grids: Partial<Record<TabName, unknown[][]>>;
    logHeader: unknown[];
    /** The whole Request_ID column, header included. */
    requestIds: unknown[];
  };
  readLog(firstRow: number, count: number): unknown[][];
  /** All of it happens, in order, or none of it does. */
  commit(ops: readonly Op[]): void;
}

export interface WriteRequest {
  requestId: string;
  /** From the verified session, never from the request or Gemini. */
  person: { id: string; role: Role };
  via: "AI" | "TAP";
  tool: ToolName;
  tabs: readonly DataTab[];
  /** Decides the change from rows read under the lock. Must not call Gemini or anything slow. */
  change: (tables: Partial<Record<DataTab, Table>>) => Change[];
}

export interface WriteDeps {
  book: Book;
  /** Returns null when the lock could not be had in time. */
  withLock: <T>(work: () => T) => T | null;
  now: () => number;
  newId: () => string;
  onError: (error: unknown) => void;
}

/** Whole rows, unchecked. Never send these straight to a phone: food names must pass the guard first. */
export interface SavedRow {
  tab: string;
  id: string;
  /** Null when the row was removed. */
  values: Row | null;
}

export type WriteResult =
  | { ok: true; data: { repeated: boolean; rows: SavedRow[] } }
  | { ok: false; error: { code: string; message: string; retryable: boolean } };

/** Thrown by a change to refuse it, with words the person can read. */
export class Refused extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

const REQUEST_ID = /^[\w-]{16,64}$/;
const UNLOGGED = new Set(["Token_Hash"]);
/** A second check, in case a tool open to everyone ever reaches these by mistake. */
const ADMIN_TABS: ReadonlySet<DataTab> = new Set(["People", "Allergens", "House_Rules", "Settings", "Sessions"]);

const fail = (code: string, message: string, retryable = false): WriteResult => ({
  ok: false,
  error: { code, message, retryable },
});
const forLog = (row: Row): Row => Object.fromEntries(Object.entries(row).filter(([name]) => !UNLOGGED.has(name)));

export function applyWrite(request: WriteRequest, deps: WriteDeps): WriteResult {
  const tool: ToolSpec = TOOLS[request.tool];
  if (!tool.roles.includes(request.person.role) || (request.via !== "TAP" && tool.callableBy !== "AI_AND_UI")) {
    return fail("NOT_ALLOWED", "You can't do that.");
  }
  if (!REQUEST_ID.test(request.requestId)) return fail("BAD_REQUEST", "Something went wrong. Please try again.");
  try {
    return deps.withLock(() => saveOnce(request, deps)) ?? fail("BUSY", "Not saved, tap to retry.", true);
  } catch (error) {
    if (error instanceof Refused) return fail(error.code, error.message);
    deps.onError(error);
    return fail("SAVE_FAILED", "Not saved, tap to retry.", true);
  }
}

function saveOnce(request: WriteRequest, deps: WriteDeps): WriteResult {
  const { grids, logHeader, requestIds } = deps.book.load(request.tabs);
  // Entries of one request are always next to each other, because they are saved together.
  const first = requestIds.indexOf(request.requestId);
  if (first > 0) {
    const count = requestIds.lastIndexOf(request.requestId) - first + 1;
    return earlierResult(request, [logHeader, ...deps.book.readLog(first + 1, count)]);
  }

  const tables: Partial<Record<DataTab, Table>> = {};
  for (const tab of request.tabs) tables[tab] = parseTable(tab, grids[tab] ?? []);
  const log = parseTable("Activity_Log", [logHeader as unknown[]]);
  const time = new Date(deps.now()).toISOString();

  const sets: Op[] = [];
  const appends: Op[] = [];
  const deletes: { kind: "DELETE"; tab: DataTab; row: number }[] = [];
  const entries: Row[] = [];
  const saved: SavedRow[] = [];
  const touched = new Set<string>();

  const record = (tab: string, id: string, before: Row | null, after: Row | null) => {
    const kept = after && forLog(after);
    entries.push({
      ID: deps.newId(), Timestamp: time, Person: request.person.id, Tool: request.tool,
      Request_ID: request.requestId, Tab: tab, Row_ID: id,
      Before: before ? JSON.stringify(forLog(before)) : "",
      After: kept ? JSON.stringify(kept) : "",
      Undone: false,
    });
    if (tab) saved.push({ tab, id, values: kept });
  };

  for (const change of request.change(tables)) {
    const table = tables[change.tab];
    if (!table) throw new Error(`${change.tab} was not loaded.`);
    if (ADMIN_TABS.has(change.tab) && request.person.role !== "ADMIN") throw new Refused("NOT_ALLOWED", "You can't do that.");
    if (change.kind !== "REMOVE") checkValues(change);

    if (change.kind === "ADD") {
      const key = idColumn(change.tab);
      const id = change.tab === "Settings" ? String(change.values.Key ?? "") : deps.newId();
      if (!id || table.find(id)) throw new Error(`${change.tab} cannot add the ID "${id}".`);
      claim(touched, change.tab, id);
      const blank = Object.fromEntries(SCHEMA[change.tab].map((name) => [name, "" as Cell]));
      const after = { ...blank, ...change.values, [key]: id, ...stamps(change.tab, request.person.id, time) };
      appends.push({ kind: "APPEND", tab: change.tab, rows: [inOrder(table.header, after)] });
      record(change.tab, id, null, after);
      continue;
    }

    const row = table.rows.find((r) => r.id === change.id);
    if (!row) throw new Refused("GONE", "That was already removed.");
    claim(touched, change.tab, change.id);
    if (change.kind === "REMOVE") {
      deletes.push({ kind: "DELETE", tab: change.tab, row: row.rowNumber });
      record(change.tab, change.id, row.values, null);
      continue;
    }
    // Only the cells that change are written, so notes and columns the family added stay as they are.
    const values = { ...change.values, ...stamps(change.tab, request.person.id, time) };
    for (const [name, value] of Object.entries(values)) {
      if (row.values[name] === value) continue;
      sets.push({ kind: "SET", tab: change.tab, row: row.rowNumber, column: table.header.indexOf(name), value });
    }
    record(change.tab, change.id, row.values, { ...row.values, ...values });
  }

  // Logged even when nothing changed. Otherwise a late retry could act on newer data.
  if (entries.length === 0) record("", "", null, null);
  appends.push({ kind: "APPEND", tab: "Activity_Log", rows: entries.map((entry) => inOrder(log.header, entry)) });
  // Rows go last and from the bottom up, so no row number shifts before it is used.
  deletes.sort((a, b) => b.row - a.row);
  deps.book.commit([...sets, ...appends, ...deletes]);
  return { ok: true, data: { repeated: false, rows: saved } };
}

function earlierResult(request: WriteRequest, grid: unknown[][]): WriteResult {
  const entries = parseTable("Activity_Log", grid).rows.map((row) => row.values);
  const same = entries.every((e) =>
    e.Request_ID === request.requestId && e.Person === request.person.id && e.Tool === request.tool);
  if (entries.length === 0 || !same) return fail("BAD_REQUEST", "Something went wrong. Please try again.");
  const rows = entries.filter((e) => e.Tab).map((e) => ({
    tab: String(e.Tab),
    id: String(e.Row_ID),
    values: e.After ? readLogged(String(e.After)) : null,
  }));
  return { ok: true, data: { repeated: true, rows } };
}

function readLogged(text: string): Row {
  try {
    return JSON.parse(text);
  } catch {
    // The original error can quote the row, so it is replaced.
    throw new Error("An Activity_Log entry cannot be read.");
  }
}

function claim(touched: Set<string>, tab: DataTab, id: string): void {
  const key = `${tab}/${id}`;
  if (touched.has(key)) throw new Error(`${key} is changed twice in one request.`);
  touched.add(key);
}

function checkValues(change: Exclude<Change, { kind: "REMOVE" }>): void {
  const columns: readonly string[] = SCHEMA[change.tab];
  for (const [name, value] of Object.entries(change.values)) {
    if (!columns.includes(name)) throw new Error(`${change.tab} has no ${name} column.`);
    if (name === idColumn(change.tab) && !(change.kind === "ADD" && change.tab === "Settings")) {
      throw new Error("IDs are made by the server and never change.");
    }
    if (!["string", "number", "boolean"].includes(typeof value) || (typeof value === "number" && !Number.isFinite(value))) {
      throw new Error(`${change.tab}.${name} was given a value a cell cannot hold.`);
    }
  }
}

function stamps(tab: DataTab, personId: string, time: string): Row {
  const columns: readonly string[] = SCHEMA[tab];
  return {
    ...(columns.includes("Updated_By") ? { Updated_By: personId } : {}),
    ...(columns.includes("Updated_At") ? { Updated_At: time } : {}),
  };
}

const inOrder = (header: readonly string[], row: Row): Cell[] => header.map((name) => row[name] ?? "");
