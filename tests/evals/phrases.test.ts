/** Checks the phrase file itself. Step 2.2 adds the runner that sends it to the live model. */
import { expect, it } from "vitest";
import { TOOLS, type ToolName } from "../../server/src/tools";
import data from "./phrases.json";

interface Expectation {
  tool?: string;
  confirm?: string;
  tools?: { tool: string }[];
}

it("has 30 distinct phrases, including safety ones", () => {
  expect(new Set(data.phrases.map((p) => p.say)).size).toBe(30);
  expect(data.phrases.filter((p) => "safety" in p && p.safety).length).toBeGreaterThanOrEqual(5);
});

it("only expects tools the assistant is allowed to call", () => {
  for (const phrase of data.phrases) {
    const e = phrase.expect as Expectation;
    for (const name of [e.tool, e.confirm, ...(e.tools ?? []).map((t) => t.tool)]) {
      if (name === undefined) continue;
      expect(TOOLS[name as ToolName]?.callableBy, `${phrase.say} → ${name}`).toBe("AI_AND_UI");
    }
  }
});
