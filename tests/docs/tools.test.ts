import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { TOOLS } from "../../server/src/tools";

it("docs/tools.md matches the tool registry", () => {
  const doc = readFileSync("docs/tools.md", "utf8");
  const rows = [...doc.matchAll(/^\| (\w+) \| (All|Admin) \| (AI|Tap only) \|/gm)].map(
    ([, name, who, how]) => [name, { who, how }],
  );
  const expected = Object.entries(TOOLS).map(([name, spec]) => [
    name,
    {
      who: spec.roles.length === 1 ? "Admin" : "All",
      how: spec.callableBy === "UI_ONLY" ? "Tap only" : "AI",
    },
  ]);
  expect(Object.fromEntries(rows)).toEqual(Object.fromEntries(expected));
});
