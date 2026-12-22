import { SCHEMA, type TabName } from "./schema";

export type Cell = string | number | boolean;
export type Row = Readonly<Record<string, Cell>>;

/** Settings is the one tab whose rows are named by Key. */
export const idColumn = (tab: TabName) => (tab === "Settings" ? "Key" : "ID");

export interface Table {
  tab: TabName;
  /** The Sheet's real header row. The family may reorder columns or add their own. */
  header: readonly string[];
  rows: readonly { id: string; rowNumber: number; values: Row }[];
  find(id: string): Row | undefined;
}

/** Reads a tab by header name. Rows without an ID are skipped. Throws if the tab cannot be trusted. */
export function parseTable(tab: TabName, grid: readonly (readonly unknown[])[]): Table {
  const header = (grid[0] ?? []).map(String);
  const columns = SCHEMA[tab].map((name) => {
    const index = header.indexOf(name);
    if (index < 0) throw new Error(`${tab} has no ${name} column. Run setupSheet.`);
    if (header.lastIndexOf(name) !== index) throw new Error(`${tab} has two ${name} columns.`);
    return { name, index };
  });
  const byId = new Map<string, Row>();
  const rows: { id: string; rowNumber: number; values: Row }[] = [];
  grid.slice(1).forEach((cells, i) => {
    const values: Row = Object.fromEntries(columns.map(({ name, index }) => [name, (cells[index] ?? "") as Cell]));
    const id = String(values[idColumn(tab)]);
    if (!id) return;
    if (byId.has(id)) throw new Error(`${tab} row ${i + 2} repeats an ID.`);
    byId.set(id, values);
    rows.push({ id, rowNumber: i + 2, values });
  });
  return { tab, header, rows, find: (id) => byId.get(id) };
}
