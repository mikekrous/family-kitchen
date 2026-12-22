import { describe, expect, it } from "vitest";
import { buildGeminiRequest, readGeminiReply } from "../../server/src/ai/gemini";
import { findSetting } from "../../server/src/ai/geminiTest";

const schema = { type: "object", properties: { item: { type: "string" } }, required: ["item"] };
const reply = (change: Record<string, unknown> = {}) =>
  JSON.stringify({
    object: "interaction",
    status: "completed",
    steps: [
      { type: "thought", content: [{ type: "text", text: "hidden" }] },
      { type: "model_output", content: [{ type: "text", text: '{"item":' }, { type: "text", text: '"chili"}' }] },
    ],
    usage: { total_input_tokens: 40, total_output_tokens: 8, total_thought_tokens: 5, total_tokens: 53 },
    ...change,
  });

describe("building a request", () => {
  it("never lets Google store it, and asks for structured output", () => {
    const body = buildGeminiRequest({ model: "test-model", text: "hello", schema });
    expect(body.store).toBe(false);
    expect(body.model).toBe("test-model");
    expect(body.input).toEqual([{ type: "text", text: "hello" }]);
    expect(body.response_format).toEqual({ type: "text", mime_type: "application/json", schema });
  });

  it("adds a photo after the text", () => {
    const image = { data: "AAAA", mimeType: "image/jpeg" };
    expect(buildGeminiRequest({ model: "m", text: "read", schema, image }).input[1])
      .toEqual({ type: "image", data: "AAAA", mime_type: "image/jpeg" });
  });
});

describe("reading a reply", () => {
  it("joins the answer, ignores thinking and counts every token", () => {
    expect(readGeminiReply(200, reply())).toEqual({
      ok: true, data: { item: "chili" }, tokens: { input: 40, output: 8, thinking: 5 },
    });
  });

  it.each([
    [402, "NO_CREDIT", false], [429, "BUSY", true], [500, "BUSY", true], [503, "BUSY", true],
    [400, "REFUSED", false], [403, "REFUSED", false],
  ])("turns HTTP %s into %s", (status, code, retryable) => {
    expect(readGeminiReply(status, '{"error":{"message":"why"}}')).toEqual({ ok: false, code, retryable, detail: "why" });
  });

  it.each([
    ["an unfinished answer", reply({ status: "incomplete" })],
    ["no answer", reply({ steps: [] })],
    ["missing steps", reply({ steps: undefined })],
    ["free text", reply({ steps: [{ type: "model_output", content: [{ type: "text", text: "Sure!" }] }] })],
    ["a web page", "<html>"],
    ["null", "null"],
  ])("refuses %s", (_name, body) => {
    expect(readGeminiReply(200, body)).toMatchObject({ ok: false, code: "BAD_REPLY" });
  });
});

describe("finding a setting", () => {
  const rows = [["Description", "Key", "Value"], ["", "Chat_Model", " test-model "], ["", "Empty", ""]];
  it("finds columns by header", () => expect(findSetting(rows, "Chat_Model")).toBe("test-model"));
  it.each([["Empty"], ["Missing"]])("returns null for %s", (key) => expect(findSetting(rows, key)).toBeNull());
  it("returns null for an empty tab", () => expect(findSetting([], "Chat_Model")).toBeNull());
});
