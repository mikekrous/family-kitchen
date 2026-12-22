// The front door. Every request is checked here: size, session, role, then the action itself.
import { checkGoogleClaims } from "./auth/googleToken";
import { createSession, endSession, type Person, readSession, renewSession, type SessionDeps } from "./auth/sessions";
import { type AttemptStore, takeAttempt } from "./auth/signInLimit";
import { mayUse, type ToolName, TOOLS } from "./tools";

const MAX_BODY = 8000;
const ID_TOKEN = /^[\w-]+\.[\w-]+\.[\w-]+$/;

export type Reply =
  | { ok: true; data: object }
  | { ok: false; error: { code: string; message: string; retryable: boolean } };

export interface ToolCall {
  requestId: string;
  /** From the session. Anything the request says about who is asking is ignored. */
  person: Person;
  /** Untrusted. Each tool checks its own. */
  args: Record<string, unknown>;
}

export interface ApiDeps extends SessionDeps {
  clientId: string | null;
  /** Returns null when Google rejects the token. Throws when Google cannot be reached. */
  fetchClaims: (idToken: string) => unknown;
  attempts: AttemptStore;
  tools: Partial<Record<ToolName, (call: ToolCall) => Reply>>;
}

const fail = (code: string, message: string, retryable = false): Reply => ({ ok: false, error: { code, message, retryable } });
const badRequest = () => fail("BAD_REQUEST", "Something went wrong. Please try again.");
const tryAgain = () => fail("TRY_AGAIN", "That didn't work. Please try again.", true);
const signInNeeded = () => fail("SIGN_IN_NEEDED", "Please sign in again.");
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function handleRequest(body: string, deps: ApiDeps): Reply {
  if (body.length > MAX_BODY) return badRequest();
  let request: unknown;
  try {
    request = JSON.parse(body);
  } catch {
    return badRequest();
  }
  if (!isObject(request) || request.v !== 1 || typeof request.action !== "string") return badRequest();
  const args = isObject(request.args) ? request.args : {};
  const requestId = typeof request.requestId === "string" ? request.requestId : "";
  try {
    if (request.action === "signIn") return signIn(args, deps);
    return signedIn(request.action, request.session, requestId, args, deps);
  } catch (error) {
    deps.write.onError(error);
    return tryAgain();
  }
}

function signedIn(action: string, token: unknown, requestId: string, args: Record<string, unknown>, deps: ApiDeps): Reply {
  const session = readSession(token, deps);
  if (!session) return signInNeeded();
  if (action === "checkSession") {
    return renewSession(session, deps) ? { ok: true, data: { person: session.person } } : signInNeeded();
  }
  if (action === "signOut") {
    const result = endSession(session, requestId, deps);
    return result.ok ? { ok: true, data: {} } : result;
  }
  if (!Object.prototype.hasOwnProperty.call(TOOLS, action)) return badRequest();
  const name = action as ToolName;
  if (!mayUse(name, session.person.role, "TAP")) return fail("NOT_ALLOWED", "You can't do that.");
  return deps.tools[name]?.({ requestId, person: session.person, args }) ?? badRequest();
}

function signIn(args: Record<string, unknown>, deps: ApiDeps): Reply {
  // One answer for every refusal, so a stranger learns nothing about who is in the family.
  const refused = fail("SIGN_IN_FAILED", "Sign-in did not work. Please tap the Google button again.");
  if (!deps.clientId) throw new Error("OAUTH_CLIENT_ID is missing in Script Properties.");
  const { idToken, device } = args;
  if (typeof idToken !== "string" || !ID_TOKEN.test(idToken)) return refused;

  const attempt = takeAttempt(deps.attempts, deps.write);
  if (attempt === "BUSY") return tryAgain();
  if (attempt === "TOO_MANY") return fail("TRY_LATER", "Too many sign-in attempts. Please wait 10 minutes and try again.");

  let claims: unknown;
  try {
    claims = deps.fetchClaims(idToken);
  } catch {
    // The cause can contain the token, so it is replaced.
    throw new Error("Could not check a sign-in with Google.");
  }
  const identity = checkGoogleClaims(claims, deps.clientId, deps.write.now());
  if (!identity) return refused;
  // The signature is left out: its last character can vary, which would make one token look like two.
  const proofId = deps.sha256(idToken.slice(0, idToken.lastIndexOf(".")));
  const result = createSession(identity, proofId, device, deps);
  if (result === "REFUSED") return refused;
  return result === "NOT_SAVED" ? tryAgain() : { ok: true, data: result };
}
