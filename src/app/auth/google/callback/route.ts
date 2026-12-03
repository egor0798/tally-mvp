import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { db, users } from "@/db";
import { OAUTH_COOKIE, exchangeCode, isGoogleEnabled, type GoogleProfile } from "@/lib/google";
import { safeNext } from "@/lib/safe-next";
import { createSession } from "@/lib/session";

/** Google redirects here after the user picks an account. */
export async function GET(req: NextRequest) {
  const jar = await cookies();
  const raw = jar.get(OAUTH_COOKIE)?.value;
  jar.delete({ name: OAUTH_COOKIE, path: "/auth/google" });

  let stored: { state?: string; verifier?: string; next?: string } = {};
  try {
    stored = raw ? JSON.parse(raw) : {};
  } catch {
    stored = {};
  }

  const params = req.nextUrl.searchParams;
  const code = params.get("code");
  const failTo = (reason: string) =>
    `/login?error=${reason}${stored.next && stored.next !== "/dashboard" ? `&next=${encodeURIComponent(stored.next)}` : ""}`;

  if (params.get("error")) redirect(failTo("google_cancelled")); // user closed the consent screen
  if (!isGoogleEnabled() || !code || !stored.state || !stored.verifier || params.get("state") !== stored.state) {
    redirect(failTo("google_failed"));
  }

  let userId: string;
  try {
    const profile = await exchangeCode(req.nextUrl.origin, code, stored.verifier);
    userId = await findOrCreateUser(profile);
  } catch (err) {
    console.error("Google sign-in failed:", err);
    redirect(failTo("google_failed"));
  }

  await createSession(userId);
  redirect(safeNext(stored.next));
}

async function findOrCreateUser(profile: GoogleProfile): Promise<string> {
  const byGoogle = await db.query.users.findFirst({ where: eq(users.googleId, profile.sub), columns: { id: true } });
  if (byGoogle) return byGoogle.id;

  // Google verified this email, so it's safe to link it to an existing email/password account.
  const byEmail = await db.query.users.findFirst({ where: eq(users.email, profile.email), columns: { id: true } });
  if (byEmail) {
    await db.update(users).set({ googleId: profile.sub }).where(eq(users.id, byEmail.id));
    return byEmail.id;
  }

  const [created] = await db
    .insert(users)
    .values({ email: profile.email, name: profile.name.slice(0, 80), googleId: profile.sub })
    .returning({ id: users.id });
  return created.id;
}
