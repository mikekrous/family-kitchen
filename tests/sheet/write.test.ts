import { describe, expect, it, vi } from "vitest";
import { applyWrite, Refused, type WriteRequest } from "../../server/src/sheet/write";
import { FakeBook } from "./fakeBook";

const NOW = Date.UTC(2026, 0, 15, 12);
const STAMP = "2026-01-15T12:00:00.000Z";
// Columns in a different order from the schema, with one the family added.
const pantry = () => [
  ["My notes", "Item_Name", "ID", "Qty_Estimate", "Status", "Category", "Reorder", "Min_Threshold", "Last_Purchased", "Updated_By", "Updated_At"],
  ["keep me", "Milk", "i_milk", 3, "IN_STOCK"],
  [],
  ["", "Eggs", "i_eggs", 12, "IN_STOCK"],
];
const deps = (book: FakeBook) => {
  let n = 0;
  return { book, withLock: book.withLock, now: () => NOW, newId: () => `new_${++n}`, onError: vi.fn() };
};
const request = (n: number, change: Partial<WriteRequest> = {}): WriteRequest => ({
  requestId: `request-${String(n).padStart(12, "0")}`,
  person: { id: "p_alex", role: "MEMBER" },
  via: "TAP",
  tool: "updatePantryItem",
  tabs: ["Pantry"],
  change: ({ Pantry }) => [
    { kind: "UPDATE", tab: "Pantry", id: "i_milk", values: { Qty_Estimate: Number(Pantry!.find("i_milk")!.Qty_Estimate) - 1 } },
  ],
  ...change,
});
const milk = (book: FakeBook) => book.grids.Pantry![1]!;
const log = (book: FakeBook) => book.grids.Activity_Log!.slice(1);

describe("saving a change", () => {
  it("finds the row by ID and columns by name, and leaves everything else alone", () => {
    const book = new FakeBook({ Pantry: pantry() });
    expect(applyWrite(request(1), deps(book)).ok).toBe(true);
    expect(milk(book).slice(0, 5)).toEqual(["keep me", "Milk", "i_milk", 2, "IN_STOCK"]);
    expect(milk(book).slice(9)).toEqual(["p_alex", STAMP]);
    expect(book.grids.Pantry![3]).toEqual(["", "Eggs", "i_eggs", 12, "IN_STOCK"]);
  });

  it("logs who, what, before and after in the same save", () => {
    const book = new FakeBook({ Pantry: pantry() });
    applyWrite(request(1), deps(book));
    expect(book.commits).toBe(1);
    const [id, time, person, tool, requestId, tab, row, before, after, undone] = log(book)[0]!;
    expect([id, time, person, tool, requestId, tab, row, undone])
      .toEqual(["new_1", STAMP, "p_alex", "updatePantryItem", "request-000000000001", "Pantry", "i_milk", false]);
    expect(JSON.parse(before as string)).toMatchObject({ Item_Name: "Milk", Qty_Estimate: 3 });
    expect(JSON.parse(after as string)).toMatchObject({ Item_Name: "Milk", Qty_Estimate: 2, Updated_At: STAMP });
  });

  it("adds a row with a new ID", () => {
    const book = new FakeBook({ Pantry: pantry() });
    const result = applyWrite(request(1, {
      change: () => [{ kind: "ADD", tab: "Pantry", values: { Item_Name: "=1+1", Status: "OUT" } }],
    }), deps(book));
    expect(result).toMatchObject({ ok: true, data: { rows: [{ tab: "Pantry", id: "new_1", values: { Item_Name: "=1+1" } }] } });
    expect(book.grids.Pantry!.at(-1)!.slice(0, 5)).toEqual(["", "=1+1", "new_1", "", "OUT"]);
  });

  it("removes several rows without hitting the wrong ones, and logs what they held", () => {
    const book = new FakeBook({ Pantry: [...pantry(), ["", "Rice", "i_rice", 1, "LOW"]] });
    applyWrite(request(1, {
      change: () => [
        { kind: "REMOVE", tab: "Pantry", id: "i_milk" },
        { kind: "UPDATE", tab: "Pantry", id: "i_rice", values: { Status: "OUT" } },
        { kind: "REMOVE", tab: "Pantry", id: "i_eggs" },
      ],
    }), deps(book));
    expect(book.grids.Pantry!.slice(1).filter((r) => r.length).map((r) => [r[1], r[4]])).toEqual([["Rice", "OUT"]]);
    expect(JSON.parse(log(book)[0]![7] as string)).toMatchObject({ Item_Name: "Milk" });
    expect(log(book)[0]![8]).toBe("");
  });

  it("uses Key as the ID in Settings", () => {
    const book = new FakeBook({ Settings: [["Key", "Value", "Description"], ["Leftover_Days", 4, ""]] });
    applyWrite(request(1, {
      person: { id: "p_alex", role: "ADMIN" }, tool: "updateSetting", tabs: ["Settings"],
      change: () => [{ kind: "UPDATE", tab: "Settings", id: "Leftover_Days", values: { Value: 3 } }],
    }), deps(book));
    expect(book.grids.Settings![1]).toEqual(["Leftover_Days", 3, ""]);
  });

  it("never copies a session's hash into the log", () => {
    const book = new FakeBook();
    applyWrite(request(1, {
      person: { id: "p_alex", role: "ADMIN" }, tool: "manageAdminTable", tabs: ["Sessions"],
      change: () => [{ kind: "ADD", tab: "Sessions", values: { Person_ID: "p_sam", Token_Hash: "hash-value" } }],
    }), deps(book));
    expect(book.grids.Sessions![1]).toContain("hash-value");
    expect(JSON.stringify(log(book))).not.toContain("hash-value");
  });
});

describe("repeats and collisions", () => {
  it("a repeated request changes nothing and gives the same answer", () => {
    const book = new FakeBook({ Pantry: pantry() });
    const first = applyWrite(request(1), deps(book));
    applyWrite(request(2), deps(book));
    const before = structuredClone(book.grids);
    const again = applyWrite(request(1), deps(book));
    expect(book.grids).toEqual(before);
    expect(first).toMatchObject({ ok: true, data: { repeated: false } });
    expect(again).toEqual({ ok: true, data: { ...(first as { data: object }).data, repeated: true } });
  });

  it("two different requests both count", () => {
    const book = new FakeBook({ Pantry: pantry() });
    applyWrite(request(1), deps(book));
    applyWrite(request(2), deps(book));
    expect(milk(book)[3]).toBe(1);
    expect(log(book)).toHaveLength(2);
  });

  it("counts once when the save worked but the reply was lost", () => {
    const book = new FakeBook({ Pantry: pantry() });
    book.failNext = "AFTER";
    expect(applyWrite(request(1), deps(book))).toMatchObject({ ok: false, error: { code: "SAVE_FAILED", retryable: true } });
    expect(applyWrite(request(1), deps(book))).toMatchObject({ ok: true, data: { repeated: true } });
    expect(milk(book)[3]).toBe(2);
  });

  it("counts once when the save failed and was retried", () => {
    const book = new FakeBook({ Pantry: pantry() });
    book.failNext = "BEFORE";
    applyWrite(request(1), deps(book));
    expect(log(book)).toHaveLength(0);
    applyWrite(request(1), deps(book));
    expect(milk(book)[3]).toBe(2);
    expect(log(book)).toHaveLength(1);
  });

  it("remembers a request that had nothing to change", () => {
    const book = new FakeBook({ Pantry: pantry() });
    applyWrite(request(1, { change: () => [] }), deps(book));
    expect(applyWrite(request(1), deps(book))).toEqual({ ok: true, data: { repeated: true, rows: [] } });
    expect(milk(book)[3]).toBe(3);
  });

  it("does not hand one person's result to another", () => {
    const book = new FakeBook({ Pantry: pantry() });
    applyWrite(request(1), deps(book));
    expect(applyWrite(request(1, { person: { id: "p_sam", role: "MEMBER" } }), deps(book)))
      .toMatchObject({ ok: false, error: { code: "BAD_REQUEST" } });
  });

  it("asks to try again when someone else holds the lock", () => {
    const book = new FakeBook({ Pantry: pantry() });
    book.locked = true;
    expect(applyWrite(request(1), deps(book))).toMatchObject({ error: { code: "BUSY", retryable: true } });
    expect(milk(book)[3]).toBe(3);
  });
});

describe("rules only Admins may change", () => {
  const tryAs = (role: "ADMIN" | "MEMBER" | "VISITOR", tab: "People" | "Allergens" | "House_Rules" | "Settings" | "Sessions") => {
    const book = new FakeBook();
    const values = tab === "Settings" ? { Key: "Example" } : {};
    const result = applyWrite(request(1, {
      person: { id: "p_alex", role }, tool: "manageDietaryProfile", tabs: [tab],
      change: () => [{ kind: "ADD", tab, values }],
    }), deps(book));
    return { result, commits: book.commits };
  };
  it.each(["People", "Allergens", "House_Rules", "Settings", "Sessions"] as const)("guards %s even when the tool is open to all", (tab) => {
    for (const role of ["MEMBER", "VISITOR"] as const) {
      expect(tryAs(role, tab)).toMatchObject({ result: { error: { code: "NOT_ALLOWED" } }, commits: 0 });
    }
    expect(tryAs("ADMIN", tab).result.ok).toBe(true);
  });
});

describe("refusals change nothing", () => {
  const refuse = (change: Partial<WriteRequest>, start = pantry()) => {
    const book = new FakeBook({ Pantry: start });
    const before = structuredClone(book.grids);
    const d = deps(book);
    const result = applyWrite(request(1, change), d);
    expect(book.grids).toEqual(before);
    expect(book.locked).toBe(false);
    return { result, onError: d.onError };
  };

  it.each([
    ["the wrong role", { tool: "updateSetting" }],
    ["the assistant using a tap-only tool", { tool: "updateSetting", via: "AI", person: { id: "p_alex", role: "ADMIN" } }],
  ] as const)("refuses %s", (_name, change) => {
    expect(refuse(change).result).toMatchObject({ error: { code: "NOT_ALLOWED", retryable: false } });
  });

  it.each([[""], ["short"], ["has spaces in it 123"], ["x".repeat(65)]])("refuses request ID '%s'", (requestId) => {
    expect(refuse({ requestId }).result).toMatchObject({ error: { code: "BAD_REQUEST" } });
  });

  it("passes on a plain refusal from the change itself", () => {
    expect(refuse({ change: () => { throw new Refused("GONE", "That item was removed."); } }).result)
      .toEqual({ ok: false, error: { code: "GONE", message: "That item was removed.", retryable: false } });
  });

  it("says so when the row is gone", () => {
    expect(refuse({ change: () => [{ kind: "REMOVE", tab: "Pantry", id: "i_none" }] }).result)
      .toMatchObject({ error: { code: "GONE" } });
  });

  it.each([
    ["an unknown column", { change: () => [{ kind: "UPDATE", tab: "Pantry", id: "i_milk", values: { Nope: 1 } }] }],
    ["changing an ID", { change: () => [{ kind: "UPDATE", tab: "Pantry", id: "i_milk", values: { ID: "x" } }] }],
    ["the same row twice", { change: () => [1, 2].map((n) => ({ kind: "UPDATE", tab: "Pantry", id: "i_milk", values: { Qty_Estimate: n } })) }],
    ["a tab it did not ask for", { change: () => [{ kind: "REMOVE", tab: "Meals", id: "m" }] }],
    ["a number that is not one", { change: () => [{ kind: "UPDATE", tab: "Pantry", id: "i_milk", values: { Qty_Estimate: NaN } }] }],
  ])("stops on %s", (_name, change) => {
    const { result, onError } = refuse(change as Partial<WriteRequest>);
    expect(result).toMatchObject({ error: { code: "SAVE_FAILED" } });
    expect(onError).toHaveBeenCalledOnce();
  });

  it.each([
    ["a missing column", [["ID", "Item_Name"], ["i_milk", "Milk"]]],
    ["two rows with one ID", [...pantry(), ["", "Milk 2", "i_milk", 9]]],
    ["a column that appears twice", [[...pantry()[0]!, "Status"], pantry()[1]!]],
  ] as [string, unknown[][]][])("stops when the Sheet has %s", (_name, start) => {
    expect(refuse({}, start as ReturnType<typeof pantry>).result).toMatchObject({ error: { code: "SAVE_FAILED" } });
  });
});
