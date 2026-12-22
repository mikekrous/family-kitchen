import { describe, expect, it, vi } from "vitest";
import { applySessionWrite, type Change } from "../../server/src/sheet/write";
import { alex, cellsOf, DAY, fakeServer, kim, NOW, rows, sha256 } from "./fakeServer";

const SIGN_IN_AGAIN = { ok: false, error: { code: "SIGN_IN_NEEDED", message: "Please sign in again.", retryable: false } };
const REFUSED = { ok: false, error: { code: "SIGN_IN_FAILED", retryable: false } };
type Reply = { ok: true; data: { session: string; person: object } };

describe("signing in", () => {
  it("matches by email the first time, saves Google's ID, and gives a session that works", () => {
    const { book, signIn, send } = fakeServer();
    const reply = signIn() as Reply;
    expect(reply).toMatchObject({ ok: true, data: { person: { id: "p_kim", name: "Kim", role: "MEMBER" } } });
    expect(cellsOf(book, "People")[1]).toMatchObject({ Google_Sub: "sub-kim", Email: "kim@example.com" });
    expect(send("checkSession", {}, reply.data.session)).toEqual({ ok: true, data: { person: { id: "p_kim", name: "Kim", role: "MEMBER" } } });
  });

  it("stores a hash that lasts 60 days, and never the token", () => {
    const { book, signIn } = fakeServer();
    const { session } = (signIn() as Reply).data;
    expect(session).toMatch(/^[0-9a-f]{64}$/);
    expect(cellsOf(book, "Sessions")).toMatchObject([{
      Person_ID: "p_kim", Token_Hash: sha256(session), Device_Label: "Kim's phone", Revoked: false,
      Expires_At: new Date(NOW + 60 * DAY).toISOString(),
    }]);
    expect(JSON.stringify(book.grids)).not.toContain(session);
    expect(JSON.stringify(book.grids.Activity_Log)).not.toContain(sha256(session));
  });

  it("does not copy the person's profile into the log", () => {
    const { book, signIn } = fakeServer([{ ...kim, Allergens_Severe: "kiwi", Notes: "a private note" }]);
    signIn();
    const log = JSON.stringify(book.grids.Activity_Log);
    expect(log).toContain("sub-kim");
    for (const detail of ["kiwi", "a private note", "kim@example.com"]) expect(log).not.toContain(detail);
  });

  it("uses Google's ID after that, even when the email changed", () => {
    const { deps, claims, signIn } = fakeServer();
    deps.fetchClaims.mockReturnValue(claims("sub-alex", "new@example.com"));
    expect(signIn()).toMatchObject({ ok: true, data: { person: { id: "p_alex", role: "ADMIN" } } });
  });

  it("ignores capitals and spaces in the email", () => {
    expect(fakeServer([{ ...kim, Email: " KIM@example.com " }]).signIn()).toMatchObject({ ok: true });
  });

  it.each([
    ["a stranger", [alex]],
    ["someone switched off", [{ ...kim, Active: false }]],
    ["someone with Active left blank", [{ ...kim, Active: "" }]],
    ["someone with no login", [{ ...kim, Role: "PROFILE_ONLY" }]],
    ["an unknown role", [{ ...kim, Role: "OWNER" }]],
    ["an email already tied to another Google account", [{ ...kim, Google_Sub: "sub-other" }]],
    ["an email on two people", [kim, { ...kim, ID: "p_kim2" }]],
    ["a Google ID on two people", [{ ...kim, Google_Sub: "sub-kim" }, { ...alex, Google_Sub: "sub-kim" }]],
  ])("refuses %s and saves nothing", (_name, people) => {
    const { book, signIn } = fakeServer(people);
    expect(signIn()).toMatchObject(REFUSED);
    expect(book.commits).toBe(0);
  });

  it("gives a stranger and a bad token the same answer", () => {
    const stranger = fakeServer([alex]).signIn();
    const bad = fakeServer();
    bad.deps.fetchClaims.mockReturnValue(null);
    expect(bad.signIn()).toEqual(stranger);
  });

  it("does not open the Sheet for a bad token", () => {
    const { book, deps, signIn } = fakeServer();
    deps.fetchClaims.mockReturnValue(null);
    const read = vi.spyOn(book, "read");
    signIn();
    expect(read).not.toHaveBeenCalled();
  });

  it("accepts each Google token once, even with a different signature ending", () => {
    const { book, signIn } = fakeServer();
    expect(signIn("head.body.signatureA")).toMatchObject({ ok: true });
    expect(signIn("head.body.signatureB")).toMatchObject(REFUSED);
    expect(cellsOf(book, "Sessions")).toHaveLength(1);
  });

  it("can be tried again when the save failed", () => {
    const { book, signIn } = fakeServer();
    book.failNext = "BEFORE";
    expect(signIn("head.body.signature")).toMatchObject({ error: { code: "TRY_AGAIN", retryable: true } });
    expect(signIn("head.body.signature")).toMatchObject({ ok: true });
  });

  it("asks to try again when Google cannot be reached, without repeating the cause", () => {
    const { deps, signIn } = fakeServer();
    deps.fetchClaims.mockImplementation((token) => { throw new Error(`failed for ${token}`); });
    const reply = signIn("head.body.signature");
    expect(reply).toMatchObject({ error: { code: "TRY_AGAIN", retryable: true } });
    expect(JSON.stringify([reply, deps.write.onError.mock.calls])).not.toContain("head.body");
  });

  it.each([[undefined], [""], [42], ["\u0000\n"]])("copes with the device name %j", (device) => {
    const { book, send } = fakeServer();
    expect(send("signIn", { idToken: "a.b.c", device })).toMatchObject({ ok: true });
    expect(cellsOf(book, "Sessions")[0]!.Device_Label).toBe("Unnamed device");
  });

  it("shortens a long device name", () => {
    const { book, send } = fakeServer();
    send("signIn", { idToken: "a.b.c", device: "x".repeat(500) });
    expect(cellsOf(book, "Sessions")[0]!.Device_Label).toHaveLength(40);
  });
});

describe("limiting sign-ins", () => {
  it("stops asking Google after 20 failures, then allows it again later", () => {
    const { deps, clock, claims, signIn } = fakeServer();
    deps.fetchClaims.mockReturnValue(null);
    for (let i = 0; i < 20; i++) expect(signIn()).toMatchObject(REFUSED);
    deps.fetchClaims.mockReturnValue(claims("sub-kim", "kim@example.com"));
    expect(signIn()).toMatchObject({ error: { code: "TRY_LATER", retryable: false } });
    expect(deps.fetchClaims).toHaveBeenCalledTimes(20);
    clock.now += 10 * 60_000;
    deps.fetchClaims.mockReturnValue(claims("sub-kim", "kim@example.com"));
    expect(signIn()).toMatchObject({ ok: true });
  });

  it("does not affect people who are already signed in", () => {
    const { deps, giveSession, send, signIn } = fakeServer();
    const token = giveSession("p_kim");
    deps.fetchClaims.mockReturnValue(null);
    for (let i = 0; i < 25; i++) signIn();
    expect(send("checkSession", {}, token)).toMatchObject({ ok: true });
  });

  it("does not ask Google when the attempt cannot be counted", () => {
    const { book, deps, signIn } = fakeServer();
    book.locked = true;
    expect(signIn()).toMatchObject({ error: { code: "TRY_AGAIN", retryable: true } });
    expect(deps.fetchClaims).not.toHaveBeenCalled();
  });

  it.each([[undefined], [42], [""], ["not a token"], ["a.b"]])("never sends junk to Google: %s", (idToken) => {
    const { deps, send } = fakeServer();
    expect(send("signIn", { idToken })).toMatchObject(REFUSED);
    expect(deps.fetchClaims).not.toHaveBeenCalled();
  });
});

describe("checking a session", () => {
  const check = (change: Record<string, unknown>, people?: Record<string, unknown>[]) => {
    const server = fakeServer(people);
    return server.send("checkSession", {}, server.giveSession("p_kim", change));
  };

  it("accepts a current one", () => {
    expect(check({})).toMatchObject({ ok: true });
    expect(check({ Expires_At: new Date(NOW + 1).toISOString() })).toMatchObject({ ok: true });
  });

  it.each([
    ["expired", { Expires_At: new Date(NOW - 1).toISOString() }],
    ["expiring this instant", { Expires_At: new Date(NOW).toISOString() }],
    ["without an expiry", { Expires_At: "" }],
    ["with an unreadable expiry", { Expires_At: "soon" }],
    ["revoked", { Revoked: true }],
    ["revoked by hand as text", { Revoked: "TRUE" }],
    ["with Revoked cleared", { Revoked: "" }],
    ["for a person who is gone", { Person_ID: "p_none" }],
  ])("refuses one %s", (_name, change) => {
    expect(check(change)).toEqual(SIGN_IN_AGAIN);
  });

  it.each([["switched off", { Active: false }], ["no longer allowed a login", { Role: "PROFILE_ONLY" }]])(
    "refuses at once when the person is %s", (_name, change) => {
      expect(check({}, [{ ...kim, ...change }])).toEqual(SIGN_IN_AGAIN);
    });

  it.each([[undefined], [""], [7], ["f".repeat(63)], [{ a: 1 }]])("refuses junk without opening the Sheet: %j", (session) => {
    const { book, send } = fakeServer();
    const read = vi.spyOn(book, "read");
    expect(send("checkSession", {}, session as string)).toEqual(SIGN_IN_AGAIN);
    expect(read).not.toHaveBeenCalled();
  });

  it("refuses a token nobody was given, and the stored hash itself", () => {
    const { send, giveSession } = fakeServer();
    const token = giveSession("p_kim");
    expect(send("checkSession", {}, "f".repeat(64))).toEqual(SIGN_IN_AGAIN);
    expect(send("checkSession", {}, sha256(token))).toEqual(SIGN_IN_AGAIN);
  });

  it("asks to try again when the Sheet cannot be read, rather than signing people out", () => {
    const { book, send, giveSession } = fakeServer();
    const token = giveSession("p_kim");
    book.grids.People = [["ID"]];
    expect(send("checkSession", {}, token)).toMatchObject({ error: { code: "TRY_AGAIN", retryable: true } });
  });
});

describe("keeping people signed in", () => {
  it("renews when the app is opened, at most once a week", () => {
    const { book, clock, send, giveSession } = fakeServer();
    const token = giveSession("p_kim");
    clock.now += 7 * DAY - 1;
    send("checkSession", {}, token);
    expect(book.commits).toBe(0);
    clock.now += 1;
    send("checkSession", {}, token);
    send("checkSession", {}, token);
    expect(book.commits).toBe(1);
    expect(cellsOf(book, "Sessions")[0]!.Expires_At).toBe(new Date(NOW + 67 * DAY).toISOString());
  });

  it("still lets the person in when renewing fails", () => {
    const { book, clock, send, giveSession } = fakeServer();
    const token = giveSession("p_kim");
    clock.now += 30 * DAY;
    book.failNext = "BEFORE";
    expect(send("checkSession", {}, token)).toMatchObject({ ok: true });
  });

  it("does not bring back a session revoked a moment earlier", () => {
    const { book, clock, send, giveSession } = fakeServer();
    const token = giveSession("p_kim");
    clock.now += 30 * DAY;
    const load = book.load.bind(book);
    book.load = (tabs) => {
      book.grids.Sessions![1]![6] = true;
      return load(tabs);
    };
    expect(send("checkSession", {}, token)).toEqual(SIGN_IN_AGAIN);
    expect(book.commits).toBe(0);
  });
});

describe("signing out", () => {
  it("ends this session and leaves the others", () => {
    const { send, giveSession } = fakeServer();
    const [phone, tablet] = [giveSession("p_kim"), giveSession("p_kim")];
    expect(send("signOut", {}, phone)).toEqual({ ok: true, data: {} });
    expect(send("checkSession", {}, phone)).toEqual(SIGN_IN_AGAIN);
    expect(send("checkSession", {}, tablet)).toMatchObject({ ok: true });
  });

  it("says so when it was not saved", () => {
    const { book, send, giveSession } = fakeServer();
    const token = giveSession("p_kim");
    book.failNext = "BEFORE";
    expect(send("signOut", {}, token)).toMatchObject({ ok: false, error: { retryable: true } });
  });
});

describe("the session route into the Sheet", () => {
  const attempt = (change: Change) => {
    const { book, deps } = fakeServer([alex, kim]);
    book.grids.Sessions = rows("Sessions", { ID: "s_alex", Person_ID: "p_alex", Revoked: false }, { ID: "s_kim", Person_ID: "p_kim", Revoked: false });
    const result = applySessionWrite({
      requestId: "request-000000000001", personId: "p_kim", action: "signIn",
      tabs: ["People", "Sessions", "Pantry"], change: () => [change],
    }, deps.write);
    return { ok: result.ok, commits: book.commits };
  };

  it.each<[string, Change]>([
    ["their role", { kind: "UPDATE", tab: "People", id: "p_kim", values: { Role: "ADMIN" } }],
    ["their role along with the Google ID", { kind: "UPDATE", tab: "People", id: "p_kim", values: { Google_Sub: "x", Role: "ADMIN" } }],
    ["someone else's Google ID", { kind: "UPDATE", tab: "People", id: "p_alex", values: { Google_Sub: "x" } }],
    ["a person", { kind: "ADD", tab: "People", values: { Role: "ADMIN" } }],
    ["a session for someone else", { kind: "ADD", tab: "Sessions", values: { Person_ID: "p_alex" } }],
    ["someone else's session", { kind: "UPDATE", tab: "Sessions", id: "s_alex", values: { Revoked: true } }],
    ["a revoked session back to working", { kind: "UPDATE", tab: "Sessions", id: "s_kim", values: { Revoked: false } }],
    ["who a session belongs to", { kind: "UPDATE", tab: "Sessions", id: "s_kim", values: { Person_ID: "p_alex" } }],
    ["which sessions exist", { kind: "REMOVE", tab: "Sessions", id: "s_kim" }],
    ["any other tab", { kind: "ADD", tab: "Pantry", values: { Item_Name: "Milk" } }],
  ])("cannot change %s", (_name, change) => {
    expect(attempt(change)).toEqual({ ok: false, commits: 0 });
  });

  it("cannot replace a Google ID that is already there", () => {
    const { book, deps } = fakeServer();
    const result = applySessionWrite({
      requestId: "request-000000000001", personId: "p_alex", action: "signIn", tabs: ["People"],
      change: () => [{ kind: "UPDATE", tab: "People", id: "p_alex", values: { Google_Sub: "x" } }],
    }, deps.write);
    expect([result.ok, book.commits]).toEqual([false, 0]);
  });
});
