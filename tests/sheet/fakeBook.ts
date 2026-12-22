import type { Book, Op } from "../../server/src/sheet/write";
import { SCHEMA, type TabName } from "../../server/src/sheet/schema";

/** An in-memory Sheet. Like the real one, a commit either fully happens or does not happen. */
export class FakeBook implements Book {
  grids: Record<string, unknown[][]> = {};
  locked = false;
  commits = 0;
  /** BEFORE: the save never happened. AFTER: it happened, but the reply was lost. */
  failNext: "BEFORE" | "AFTER" | null = null;

  constructor(start: Partial<Record<TabName, unknown[][]>> = {}) {
    for (const [tab, columns] of Object.entries(SCHEMA)) this.grids[tab] = start[tab as TabName] ?? [[...columns]];
  }
  read(tabs: readonly TabName[]) {
    return Object.fromEntries(tabs.map((tab) => [tab, this.grids[tab]!.map((row) => [...row])]));
  }
  load(tabs: readonly TabName[]) {
    if (!this.locked) throw new Error("read without the lock");
    const copy = (grid: unknown[][]) => grid.map((row) => [...row]);
    const log = copy(this.grids.Activity_Log!);
    const column = log[0]!.indexOf("Request_ID");
    return {
      grids: Object.fromEntries(tabs.map((tab) => [tab, copy(this.grids[tab]!)])),
      logHeader: log[0]!,
      requestIds: log.map((row) => row[column]),
    };
  }
  readLog(firstRow: number, count: number) {
    return this.grids.Activity_Log!.slice(firstRow - 1, firstRow - 1 + count);
  }
  commit(ops: readonly Op[]) {
    if (!this.locked) throw new Error("write without the lock");
    const fail = this.failNext;
    this.failNext = null;
    if (fail === "BEFORE") throw new Error("network");
    for (const op of ops) {
      const grid = this.grids[op.tab]!;
      if (op.kind === "SET") grid[op.row - 1]![op.column] = op.value;
      else if (op.kind === "APPEND") grid.push(...op.rows.map((row) => [...row]));
      else grid.splice(op.row - 1, 1);
    }
    this.commits++;
    if (fail === "AFTER") throw new Error("timed out");
  }
  withLock = <T>(work: () => T): T | null => {
    if (this.locked) return null;
    this.locked = true;
    try {
      return work();
    } finally {
      this.locked = false;
    }
  };
}
