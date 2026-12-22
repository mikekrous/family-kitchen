// Throwaway, for roadmap steps 0.2 and 0.3. Delete once both results are in docs/decisions.md.
// It stores nothing and says nothing about the person. Real sessions come in step 1.2.
import { checkGoogleClaims } from "./googleToken";

const MAX_BODY = 8000;
const ID_TOKEN = /^[\w-]+\.[\w-]+\.[\w-]+$/;

export interface SignInTestDeps {
  clientId: string | null;
  now: number;
  /** Returns null when Google rejects the token. Throws when Google cannot be reached. */
  fetchClaims: (idToken: string) => unknown;
}

const fail = (code: string, message: string, retryable = false) => ({
  ok: false as const,
  error: { code, message, retryable },
});

export function handleSignInTest(body: string, deps: SignInTestDeps) {
  const unknown = fail("NOT_IMPLEMENTED", "Not built yet.");
  if (body.length > MAX_BODY) return unknown;
  let request: { action?: unknown; args?: { idToken?: unknown } | null } | null;
  try {
    request = JSON.parse(body);
  } catch {
    return unknown;
  }
  const action = request?.action;
  if (action !== "signInTestConfig" && action !== "signInTest") return unknown;
  if (!deps.clientId) return fail("NOT_SET_UP", "OAUTH_CLIENT_ID is missing in Script Properties.");
  if (action === "signInTestConfig") return { ok: true as const, data: { clientId: deps.clientId } };

  const refused = fail("SIGN_IN_FAILED", "Sign-in did not work.");
  const idToken = request?.args?.idToken;
  if (typeof idToken !== "string" || !ID_TOKEN.test(idToken)) return refused;
  let claims: unknown;
  try {
    claims = deps.fetchClaims(idToken);
  } catch {
    // The cause can contain the token, so it is neither returned nor logged.
    return fail("TRY_AGAIN", "Could not check with Google. Please try again.", true);
  }
  return checkGoogleClaims(claims, deps.clientId, deps.now) ? { ok: true as const, data: {} } : refused;
}
