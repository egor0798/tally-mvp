import { createHash, randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { OAUTH_COOKIE, authorizationUrl, isGoogleEnabled } from "@/lib/google";
import { safeNext } from "@/lib/safe-next";

/** Starts "Continue with Google": stores state + PKCE verifier in a short-lived cookie, then redirects to Google. */
export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin;
  const next = safeNext(req.nextUrl.searchParams.get("next"));
  if (!isGoogleEnabled()) return NextResponse.redirect(`${origin}/login?error=google_unavailable`, 303);

  const state = randomBytes(16).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");

  const res = NextResponse.redirect(authorizationUrl(origin, state, challenge), 303);
  res.cookies.set(OAUTH_COOKIE, JSON.stringify({ state, verifier, next }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax", // sent on Google's top-level redirect back to us
    path: "/auth/google",
    maxAge: 600,
  });
  return res;
}
