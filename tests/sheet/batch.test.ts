import { describe, expect, it } from "vitest";
import { toBatchRequests } from "../../server/src/sheet/batch";

const ids = { Pantry: 0, Activity_Log: 77 };

describe("Sheets API batch", () => {
  it("sets exactly one cell", () => {
    expect(toBatchRequests([{ kind: "SET", tab: "Pantry", row: 2, column: 3, value: 5 }], ids)).toEqual([{
      updateCells: {
        range: { sheetId: 0, startRowIndex: 1, endRowIndex: 2, startColumnIndex: 3, endColumnIndex: 4 },
        fields: "userEnteredValue",
        rows: [{ values: [{ userEnteredValue: { numberValue: 5 } }] }],
      },
    }]);
  });

  it("sends typed text as text, so it is never a formula, and blanks as empty", () => {
    expect(toBatchRequests([{ kind: "APPEND", tab: "Activity_Log", rows: [["=1+1", "2026-01-15", false, 0, ""]] }], ids)).toEqual([{
      appendCells: {
        sheetId: 77, fields: "userEnteredValue",
        rows: [{ values: [
          { userEnteredValue: { stringValue: "=1+1" } }, { userEnteredValue: { stringValue: "2026-01-15" } },
          { userEnteredValue: { boolValue: false } }, { userEnteredValue: { numberValue: 0 } }, {},
        ] }],
      },
    }]);
  });

  it("deletes exactly one row, and adds a blank one first so a tab never runs out of rows", () => {
    expect(toBatchRequests([{ kind: "DELETE", tab: "Pantry", row: 4 }], ids))
      .toEqual([{ appendDimension: { sheetId: 0, dimension: "ROWS", length: 1 } }, { deleteDimension: { range: { sheetId: 0, dimension: "ROWS", startIndex: 3, endIndex: 4 } } }]);
  });

  it("stops on a missing tab", () => {
    expect(() => toBatchRequests([{ kind: "DELETE", tab: "Meals", row: 4 }], ids)).toThrow("Meals");
  });
});
