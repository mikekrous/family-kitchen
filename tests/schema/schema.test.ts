import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { planSheetSetup, SCHEMA } from "../../server/src/sheet/schema";

const asExisting = () =>
  Object.fromEntries(Object.entries(SCHEMA).map(([tab, cols]) => [tab, [...cols] as string[]]));

describe("sheet structure", () => {
  it("matches docs/schema.md", () => {
    const doc = readFileSync("docs/schema.md", "utf8");
    const rows = [...doc.matchAll(/^\| (\w+) \| ([^|]+) \|/gm)]
      .filter(([, tab]) => tab !== "Tab")
      .map(([, tab, cols]) => [tab, cols!.trim().split(", ")]);
    expect(Object.fromEntries(rows)).toEqual(asExisting());
  });

  it("creates every tab in an empty Sheet", () => {
    const plan = planSheetSetup({ Sheet1: [] });
    expect(plan).toHaveLength(Object.keys(SCHEMA).length);
    expect(plan.every((c) => c.kind === "CREATE_TAB")).toBe(true);
  });

  it("does nothing when run again", () => {
    expect(planSheetSetup(asExisting())).toEqual([]);
  });

  it("adds missing columns after existing ones and leaves extras alone", () => {
    const existing = { ...asExisting(), Settings: ["Key", "Value", "My notes"] };
    expect(planSheetSetup(existing)).toEqual([
      { kind: "ADD_COLUMNS", tab: "Settings", startColumn: 4, columns: ["Description"] },
    ]);
  });
});
