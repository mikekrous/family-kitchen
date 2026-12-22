export interface GoogleIdentity {
  sub: string;
  email: string;
}

/**
 * Checks what Google says about an ID token. Google has already checked the signature;
 * this confirms the token was made for our app, by Google, and is still current.
 * Returns null for any doubt.
 */
export function checkGoogleClaims(
  claims: unknown,
  clientId: string,
  nowMs: number,
): GoogleIdentity | null {
  if (typeof claims !== "object" || claims === null || !clientId) return null;
  const c = claims as Record<string, unknown>;
  if (c.aud !== clientId) return null;
  if (c.iss !== "https://accounts.google.com" && c.iss !== "accounts.google.com") return null;
  // tokeninfo sends numbers and true/false as text.
  if (!(Number(c.exp) * 1000 > nowMs)) return null;
  if (c.email_verified !== true && c.email_verified !== "true") return null;
  if (typeof c.sub !== "string" || !c.sub) return null;
  if (typeof c.email !== "string" || !c.email) return null;
  return { sub: c.sub, email: c.email };
}
