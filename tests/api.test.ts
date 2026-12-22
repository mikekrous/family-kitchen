import { describe, expect, it, vi } from "vitest";
import { handleRequest } from "../server/src/api";
import { fakeServer } from "./auth/fakeServer";

const SIGN_IN_AGAIN = { ok: false, error: { code: "SIGN_IN_NEEDED" } };

describe("the front door", () => {
  const setup = () => {
    const server = fakeServer();
    const tool = vi.fn(() => ({ ok: true as const, data: { done: true } }));
    const api = { ...server.deps, tools: { updateSetting: tool, manageShoppingList: tool } };
    const send = (action: string, session?: string, args: unknown = {}) => server.send(action, args, session, api);
    return { ...server, tool, send };
  };

  it("runs a tool for a person whose role allows it, with who they are taken from the session", () => {
    const { send, giveSession, tool } = setup();
    const args = { person: { id: "p_alex", role: "ADMIN" }, role: "ADMIN" };
    expect(send("manageShoppingList", giveSession("p_kim"), args)).toEqual({ ok: true, data: { done: true } });
    expect(tool).toHaveBeenCalledWith(expect.objectContaining({ person: { id: "p_kim", name: "Kim", role: "MEMBER" }, args }));
  });

  it("refuses the wrong role, whatever the request claims", () => {
    const { send, giveSession, tool } = setup();
    expect(send("updateSetting", giveSession("p_kim"), { role: "ADMIN" })).toMatchObject({ error: { code: "NOT_ALLOWED", retryable: false } });
    expect(tool).not.toHaveBeenCalled();
    expect(send("updateSetting", giveSession("p_alex"))).toMatchObject({ ok: true });
  });

  it("notices a changed role on the very next request", () => {
    const { book, send, giveSession } = setup();
    const token = giveSession("p_alex");
    expect(send("updateSetting", token)).toMatchObject({ ok: true });
    const people = book.grids.People!;
    people[1]![people[0]!.indexOf("Role")] = "MEMBER";
    expect(send("updateSetting", token)).toMatchObject({ error: { code: "NOT_ALLOWED" } });
  });

  it.each(["updateSetting", "manageShoppingList", "getKitchenState", "checkSession", "signOut", "nonsense", "constructor"])(
    "asks for sign-in before anything else: %s", (action) => {
      const { send, tool } = setup();
      expect(send(action)).toMatchObject(SIGN_IN_AGAIN);
      expect(tool).not.toHaveBeenCalled();
    });

  it.each(["nonsense", "constructor", "__proto__", "getKitchenState"])("refuses an action that is not built: %s", (action) => {
    const { send, giveSession } = setup();
    expect(send(action, giveSession("p_kim"))).toMatchObject({ ok: false, error: { code: "BAD_REQUEST" } });
  });

  it("hides the details when a tool breaks", () => {
    const { send, giveSession, tool } = setup();
    tool.mockImplementation(() => { throw new Error("private detail"); });
    const reply = send("manageShoppingList", giveSession("p_kim"));
    expect(reply).toMatchObject({ error: { code: "TRY_AGAIN", retryable: true } });
    expect(JSON.stringify(reply)).not.toContain("private detail");
  });

  it.each([
    ["no body", ""], ["bad JSON", "{"], ["null", "null"], ["a list", "[]"], ["another version", JSON.stringify({ v: 2, action: "signIn", args: {} })],
    ["no action", JSON.stringify({ v: 1 })],
    ["an oversized body", JSON.stringify({ v: 1, action: "signIn", args: { idToken: `${"a".repeat(9000)}.b.c` } })],
  ])("refuses %s", (_name, body) => {
    const { deps } = setup();
    expect(handleRequest(body, deps)).toMatchObject({ ok: false, error: { code: "BAD_REQUEST" } });
    expect(deps.fetchClaims).not.toHaveBeenCalled();
  });

  it("asks for sign-in when args are missing rather than failing", () => {
    expect(handleRequest(JSON.stringify({ v: 1, action: "signIn" }), setup().deps)).toMatchObject({ error: { code: "SIGN_IN_FAILED" } });
  });
});
