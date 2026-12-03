import "server-only";

// Google OAuth 2.0 / OpenID Connect, authorization-code flow with PKCE. No SDK needed.

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

export const OAUTH_COOKIE = "formlet_oauth";

export const isGoogleEnabled = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const callbackUrl = (origin: string) => `${origin}/auth/google/callback`;

export function authorizationUrl(origin: string, state: string, codeChallenge: string) {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: callbackUrl(origin),
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return `${AUTH_URL}?${params}`;
}

export type GoogleProfile = { sub: string; email: string; name: string };

/** Exchanges the code for tokens and returns the verified identity from the ID token. */
export async function exchangeCode(origin: string, code: string, codeVerifier: string): Promise<GoogleProfile> {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      code_verifier: codeVerifier,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: callbackUrl(origin),
      grant_type: "authorization_code",
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Google token exchange failed (${res.status})`);
  const { id_token } = (await res.json()) as { id_token?: string };
  if (!id_token) throw new Error("Google returned no ID token");

  // The token came straight from Google over TLS in exchange for our client secret, so per
  // Google's OIDC docs its signature doesn't need re-verifying; we still check the claims.
  const claims = JSON.parse(Buffer.from(id_token.split(".")[1], "base64url").toString("utf8")) as {
    iss?: string;
    aud?: string;
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    exp?: number;
  };
  if (claims.iss !== "https://accounts.google.com" && claims.iss !== "accounts.google.com") throw new Error("Bad issuer");
  if (claims.aud !== process.env.GOOGLE_CLIENT_ID) throw new Error("Bad audience");
  if (!claims.sub || !claims.email || !claims.email_verified) throw new Error("Google account email is not verified");

  const email = claims.email.toLowerCase();
  return { sub: claims.sub, email, name: claims.name?.trim() || email.split("@")[0] };
}
