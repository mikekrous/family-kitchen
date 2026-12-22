// Who is asking. No Google calls here: main.ts supplies those.
import type { Role } from "../tools";
import type { Row, Table } from "../sheet/table";
import { parseTable } from "../sheet/table";
import { applySessionWrite, Refused, type WriteDeps } from "../sheet/write";
import type { GoogleIdentity } from "./googleToken";

export const SESSION_DAYS = 60;
const RENEW_AFTER_DAYS = 7;
const DAY_MS = 86_400_000;
const TOKEN = /^[0-9a-f]{64}$/;
const ROLES: readonly unknown[] = ["ADMIN", "MEMBER", "VISITOR"] satisfies Role[];

export interface Person {
  id: string;
  name: string;
  role: Role;
}

export interface Session {
  id: string;
  person: Person;
  expiresAt: number;
}

export interface SessionDeps {
  write: WriteDeps;
  /** Lowercase hex. */
  sha256: (text: string) => string;
  /** 64 random hex characters. */
  newToken: () => string;
}

// A box ticked by hand can arrive as text. Anything else, blank included, counts as neither.
const isTrue = (value: unknown) => value === true || value === "TRUE";
const isFalse = (value: unknown) => value === false || value === "FALSE";

/** Null unless the person is active and has a role that may sign in. */
function toPerson(row: Row | undefined): Person | null {
  if (!row || !isTrue(row.Active) || !ROLES.includes(row.Role)) return null;
  return { id: String(row.ID), name: String(row.Display_Name), role: row.Role as Role };
}

/** Google's permanent ID first. Email counts only for someone who has never signed in. */
export function findPerson(people: Table, identity: GoogleIdentity): Person | null {
  const only = (rows: Row[]) => (rows.length === 1 ? toPerson(rows[0]) : null);
  const rows = people.rows.map((row) => row.values);
  const bySub = rows.filter((row) => row.Google_Sub === identity.sub);
  if (bySub.length > 0) return only(bySub);
  const email = (value: unknown) => String(value).trim().toLowerCase();
  const byEmail = rows.filter((row) => email(row.Email) === email(identity.email));
  return byEmail.some((row) => row.Google_Sub !== "") ? null : only(byEmail);
}

function findSession(tokenHash: string, sessions: Table, people: Table, now: number): Session | null {
  const matches = sessions.rows.filter((row) => row.values.Token_Hash === tokenHash);
  const row = matches[0]?.values;
  if (!row || matches.length !== 1 || !isFalse(row.Revoked)) return null;
  const expiresAt = Date.parse(String(row.Expires_At));
  if (!(expiresAt > now)) return null;
  const person = toPerson(people.find(String(row.Person_ID)));
  return person && { id: String(row.ID), person, expiresAt };
}

/** Null means "sign in again". Throws when the Sheet cannot be read. */
export function readSession(token: unknown, deps: SessionDeps): Session | null {
  if (typeof token !== "string" || !TOKEN.test(token)) return null;
  const grids = deps.write.book.read(["Sessions", "People"]);
  return findSession(
    deps.sha256(token),
    parseTable("Sessions", grids.Sessions ?? []),
    parseTable("People", grids.People ?? []),
    deps.write.now(),
  );
}

const expiry = (now: number) => new Date(now + SESSION_DAYS * DAY_MS).toISOString();

function deviceLabel(value: unknown): string {
  const text = typeof value === "string" ? value.replace(/[\p{C}\s]+/gu, " ").trim() : "";
  return [...text].slice(0, 40).join("") || "Unnamed device";
}

/**
 * Creates a session for someone whose identity was already checked, by Google or later by a pairing code.
 * `proofId` names that proof. It is saved as the Request_ID, so one proof can never make two sessions.
 */
export function createSession(
  identity: GoogleIdentity, proofId: string, device: unknown, deps: SessionDeps,
): { session: string; person: Person } | "REFUSED" | "NOT_SAVED" {
  const people = parseTable("People", deps.write.book.read(["People"]).People ?? []);
  const person = findPerson(people, identity);
  if (!person) return "REFUSED";
  const token = deps.newToken();
  if (!TOKEN.test(token)) throw new Error("The new session token has the wrong shape.");
  const now = deps.write.now();
  const result = applySessionWrite({
    requestId: proofId,
    personId: person.id,
    action: "signIn",
    tabs: ["People", "Sessions"],
    change: ({ People }) => {
      // Checked again under the lock, in case the row changed a moment ago.
      if (findPerson(People!, identity)?.id !== person.id) throw new Refused("SIGN_IN_FAILED", "Sign-in did not work.");
      return [
        ...(People!.find(person.id)!.Google_Sub === ""
          ? [{ kind: "UPDATE" as const, tab: "People" as const, id: person.id, values: { Google_Sub: identity.sub } }]
          : []),
        {
          kind: "ADD", tab: "Sessions",
          values: {
            Person_ID: person.id, Token_Hash: deps.sha256(token), Device_Label: deviceLabel(device),
            Created_At: new Date(now).toISOString(), Expires_At: expiry(now), Revoked: false,
          },
        },
      ];
    },
  }, deps.write);
  if (!result.ok) return result.error.retryable ? "NOT_SAVED" : "REFUSED";
  // The first reply held the only copy of that token, so a repeat has nothing to give back.
  return result.data.repeated ? "REFUSED" : { session: token, person };
}

/** Extends a session in regular use. False only when it was revoked meanwhile. */
export function renewSession(session: Session, deps: SessionDeps): boolean {
  const now = deps.write.now();
  if (session.expiresAt - now > (SESSION_DAYS - RENEW_AFTER_DAYS) * DAY_MS) return true;
  const result = applySessionWrite({
    requestId: deps.write.newId(),
    personId: session.person.id,
    action: "renewSession",
    tabs: ["Sessions"],
    change: ({ Sessions }) => {
      if (!isFalse(Sessions!.find(session.id)?.Revoked)) throw new Refused("SIGN_IN_NEEDED", "Please sign in again.");
      return [{ kind: "UPDATE", tab: "Sessions", id: session.id, values: { Expires_At: expiry(now) } }];
    },
  }, deps.write);
  // A failed save can wait for next time: the session is still good.
  return result.ok || result.error.retryable;
}

export function endSession(session: Session, requestId: string, deps: SessionDeps) {
  return applySessionWrite({
    requestId,
    personId: session.person.id,
    action: "signOut",
    tabs: ["Sessions"],
    change: () => [{ kind: "UPDATE", tab: "Sessions", id: session.id, values: { Revoked: true } }],
  }, deps.write);
}
