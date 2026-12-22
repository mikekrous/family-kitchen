import type { Cell } from "./table";
import type { Op } from "./write";

// Text goes in as text. A name like "=1+1" or "2-3" is never run as a formula or turned into a date.
const cell = (value: Cell) =>
  value === "" ? {}
  : typeof value === "number" ? { userEnteredValue: { numberValue: value } }
  : typeof value === "boolean" ? { userEnteredValue: { boolValue: value } }
  : { userEnteredValue: { stringValue: value } };

/** Turns changes into one Sheets API batch, which Google applies completely or not at all. */
export function toBatchRequests(ops: readonly Op[], sheetIds: Readonly<Record<string, number>>) {
  return ops.flatMap((op): object[] => {
    const sheetId = sheetIds[op.tab];
    if (sheetId === undefined) throw new Error(`The Sheet has no ${op.tab} tab.`);
    if (op.kind === "APPEND") {
      return [{ appendCells: { sheetId, fields: "userEnteredValue", rows: op.rows.map((row) => ({ values: row.map(cell) })) } }];
    }
    const startRowIndex = op.row - 1;
    if (op.kind === "DELETE") {
      // Deleting shrinks the tab, and Google refuses to delete the last row below the headings.
      return [
        { appendDimension: { sheetId, dimension: "ROWS", length: 1 } },
        { deleteDimension: { range: { sheetId, dimension: "ROWS", startIndex: startRowIndex, endIndex: op.row } } },
      ];
    }
    return [{
      updateCells: {
        range: { sheetId, startRowIndex, endRowIndex: op.row, startColumnIndex: op.column, endColumnIndex: op.column + 1 },
        fields: "userEnteredValue",
        rows: [{ values: [cell(op.value)] }],
      },
    }];
  });
}
