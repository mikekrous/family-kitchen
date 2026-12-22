import { describe, expect, it, vi } from "vitest";
import { handleSignInTest } from "../../server/src/auth/signInTest";

const NOW = Date.UTC(2026, 0, 15, 12);
const CLIENT = "test-client.apps.example.com";
const claims = {
  aud: CLIENT,
  iss: "https://accounts.google.com",
  exp: String(NOW / 1000 + 3600),
  email_verified: "true",
  email: "kim@example.com",
  sub: "1234567890",
};
const setup = (reply: unknown = claims) => ({
  clientId: CLIENT as string | null,
  now: NOW,
  fetchClaims: vi.fn((_token: string): unknown => reply),
});
const signIn = (idToken: unknown) =>
  JSON.stringify({ v: 1, action: "signInTest", args: { idToken } });

describe("throwaway sign-in test", () => {
  it("gives the page the public client ID", () => {
    const body = JSON.stringify({ v: 1, action: "signInTestConfig" });
    expect(handleSignInTest(body, setup())).toEqual({ ok: true, data: { clientId: CLIENT } });
  });

  it("accepts a genuine sign-in and returns nothing about the person", () => {
    expect(handleSignInTest(signIn("aa.bb.cc"), setup())).toEqual({ ok: true, data: {} });
  });

  it("refuses a token Google does not recognise", () => {
    expect(handleSignInTest(signIn("aa.bb.cc"), setup(null))).toMatchObject({
      ok: false, error: { code: "SIGN_IN_FAILED", retryable: false },
    });
  });

  it.each([[undefined], [42], [""], ["not a token"], ["a.b"]])("never sends junk to Google: %s", (token) => {
    const deps = setup();
    expect(handleSignInTest(signIn(token), deps)).toMatchObject({ error: { code: "SIGN_IN_FAILED" } });
    expect(deps.fetchClaims).not.toHaveBeenCalled();
  });

  it("asks to try again when Google cannot be reached, without repeating the cause", () => {
    const deps = setup();
    deps.fetchClaims.mockImplementation(() => { throw new Error("failed for aa.bb.cc"); });
    const reply = handleSignInTest(signIn("aa.bb.cc"), deps);
    expect(reply).toMatchObject({ error: { code: "TRY_AGAIN", retryable: true } });
    expect(JSON.stringify(reply)).not.toContain("aa.bb.cc");
  });

  it("says so when the client ID is not set", () => {
    expect(handleSignInTest(signIn("aa.bb.cc"), { ...setup(), clientId: null }))
      .toMatchObject({ error: { code: "NOT_SET_UP" } });
  });

  it.each([
    ["no body", ""], ["bad JSON", "{"], ["null", "null"],
    ["an unknown action", JSON.stringify({ v: 1, action: "test" })],
    ["an oversized body", signIn("a".repeat(9000) + ".b.c")],
  ])("refuses %s", (_name, body) => {
    const deps = setup();
    expect(handleSignInTest(body, deps)).toMatchObject({ ok: false, error: { code: "NOT_IMPLEMENTED" } });
    expect(deps.fetchClaims).not.toHaveBeenCalled();
  });
});
