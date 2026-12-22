import { describe, expect, it } from "vitest";
import { checkGoogleClaims } from "../../server/src/auth/googleToken";

const CLIENT = "test-client.apps.example.com";
const NOW = Date.UTC(2026, 0, 15, 12);
const good = {
  aud: CLIENT,
  iss: "https://accounts.google.com",
  exp: String(NOW / 1000 + 3600),
  email_verified: "true",
  email: "kim@example.com",
  sub: "1234567890",
};
const check = (change: Record<string, unknown>, client = CLIENT) =>
  checkGoogleClaims({ ...good, ...change }, client, NOW);

describe("Google token claims", () => {
  it("accepts a good token, with either spelling of the issuer", () => {
    expect(check({})).toEqual({ sub: "1234567890", email: "kim@example.com" });
    expect(check({ iss: "accounts.google.com" })).not.toBeNull();
    expect(check({ email_verified: true, exp: NOW / 1000 + 1 })).not.toBeNull();
  });

  it.each([
    ["another app's token", { aud: "someone-else" }],
    ["a missing audience", { aud: undefined }],
    ["another issuer", { iss: "https://accounts.google.com.example.com" }],
    ["an expired token", { exp: String(NOW / 1000 - 1) }],
    ["a token expiring this second", { exp: String(NOW / 1000) }],
    ["a missing expiry", { exp: undefined }],
    ["an unreadable expiry", { exp: "soon" }],
    ["an unverified email", { email_verified: "false" }],
    ["a missing verified flag", { email_verified: undefined }],
    ["a missing sub", { sub: "" }],
    ["a missing email", { email: undefined }],
  ])("refuses %s", (_name, change) => {
    expect(check(change)).toBeNull();
  });

  it("refuses everything when our client ID is not set", () => {
    expect(check({ aud: "" }, "")).toBeNull();
  });

  it.each([[null], ["text"], [undefined], [[]]])("refuses a reply that is not claims: %s", (claims) => {
    expect(checkGoogleClaims(claims, CLIENT, NOW)).toBeNull();
  });
});
