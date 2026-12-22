import { createHash } from "node:crypto";
import { vi } from "vitest";
import { type ApiDeps, handleRequest } from "../../server/src/api";
import { SESSION_DAYS } from "../../server/src/auth/sessions";
import { SCHEMA, type TabName } from "../../server/src/sheet/schema";
import { FakeBook } from "../sheet/fakeBook";

export const NOW = Date.UTC(2026, 0, 15, 12);
export const DAY = 86_400_000;
export const CLIENT = "test-client.apps.example.com";
export const sha256 = (text: string) => createHash("sha256").update(text, "utf8").digest("hex");

export const rows = (tab: TabName, ...values: Record<string, unknown>[]): unknown[][] =>
  [[...SCHEMA[tab]], ...values.map((row) => SCHEMA[tab].map((name) => row[name] ?? ""))];
export const cellsOf = (book: FakeBook, tab: TabName) =>
  book.grids[tab]!.slice(1).map((row) => Object.fromEntries(SCHEMA[tab].map((name, i) => [name, row[i]])));

export const alex = { ID: "p_alex", Display_Name: "Alex", Email: "alex@example.com", Google_Sub: "sub-alex", Role: "ADMIN", Active: true };
export const kim = { ID: "p_kim", Display_Name: "Kim", Email: "kim@example.com", Role: "MEMBER", Active: true };

/** A server with a clock, a pretend Google and an in-memory Sheet. */
export function fakeServer(people: Record<string, unknown>[] = [alex, kim]) {
  const book = new FakeBook({ People: rows("People", ...people) });
  let n = 0;
  const cache = new Map<string, string>();
  const claims = (sub: string, email: string) => ({
    aud: CLIENT, iss: "https://accounts.google.com", exp: String(clock.now / 1000 + 3600), email_verified: "true", sub, email,
  });
  const clock = { now: NOW };
  const deps = {
    write: { book, withLock: book.withLock, now: () => clock.now, newId: () => `id-${String(++n).padStart(20, "0")}`, onError: vi.fn() },
    clientId: CLIENT,
    fetchClaims: vi.fn((_token: string): unknown => claims("sub-kim", "kim@example.com")),
    attempts: { get: (key: string) => cache.get(key) ?? null, put: (key: string, value: string) => void cache.set(key, value) },
    sha256,
    newToken: () => sha256(`token ${++n}`),
    tools: {},
  } satisfies ApiDeps;
  const send = (action: string, args: unknown = {}, session?: string, api: ApiDeps = deps) =>
    handleRequest(JSON.stringify({ v: 1, requestId: `request-${String(++n).padStart(12, "0")}`, session, action, args }), api);
  /** Puts a session straight into the Sheet and returns its token. */
  const giveSession = (personId: string, change: Record<string, unknown> = {}) => {
    const token = deps.newToken();
    book.grids.Sessions!.push(...rows("Sessions", {
      ID: `s_${++n}`, Person_ID: personId, Token_Hash: sha256(token), Device_Label: "Phone",
      Created_At: new Date(clock.now).toISOString(), Expires_At: new Date(clock.now + SESSION_DAYS * DAY).toISOString(), Revoked: false,
      ...change,
    }).slice(1));
    return token;
  };
  let t = 0;
  const signIn = (idToken = `head.body${++t}.signature`) => send("signIn", { idToken, device: "Kim's phone" });
  return { book, deps, clock, claims, send, giveSession, signIn };
}
