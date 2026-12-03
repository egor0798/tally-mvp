"use server";

import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { and, eq, gt, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, passwordResetTokens, sessions, users } from "@/db";
import { sendMail } from "@/lib/mailer";
import { RESET_TOKEN_MINUTES, findResetTokenUser, hashResetToken } from "@/lib/password-reset";
import { createSession } from "@/lib/session";

export type ForgotState = { sent?: boolean; error?: string; email?: string } | undefined;
export type ResetState = { error?: string } | undefined;

const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address").max(200);

/** Step 1: email a single-use reset link. Always answers the same way, so it can't be used to probe for accounts. */
export async function requestPasswordReset(_prev: ForgotState, formData: FormData): Promise<ForgotState> {
  const raw = String(formData.get("email") ?? "");
  const parsed = emailSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message, email: raw };
  const email = parsed.data;

  const user = await db.query.users.findFirst({ where: eq(users.email, email), columns: { id: true, name: true } });
  if (user) {
    // Throttle: at most one email per minute per account.
    const recent = await db.query.passwordResetTokens.findFirst({
      where: and(eq(passwordResetTokens.userId, user.id), gt(passwordResetTokens.createdAt, sql`now() - interval '1 minute'`)),
      columns: { id: true },
    });
    if (!recent) {
      const token = randomBytes(32).toString("base64url");
      await db.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, user.id)); // only the newest link works
      await db.insert(passwordResetTokens).values({
        id: hashResetToken(token),
        userId: user.id,
        expiresAt: new Date(Date.now() + RESET_TOKEN_MINUTES * 60_000),
      });

      const link = `${await appOrigin()}/reset-password?token=${token}`;
      try {
        await sendMail({
          to: email,
          subject: "Reset your Formlet password",
          text: `Hi ${user.name},\n\nUse this link to set a new password (valid for ${RESET_TOKEN_MINUTES} minutes):\n${link}\n\nIf you didn't ask for this, you can ignore this email.`,
          html: resetEmailHtml(user.name, link),
        });
      } catch (err) {
        console.error("Password reset email failed:", err);
        return { error: "We couldn't send the email right now. Please try again in a minute.", email: raw };
      }
    }
  }
  return { sent: true, email };
}

const resetSchema = z
  .object({
    token: z.string().min(1),
    password: z.string().min(8, "Password must be at least 8 characters").max(200),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { message: "Passwords don't match" });

/** Step 2: set the new password, invalidate the link and all existing sessions, then sign in. */
export async function resetPassword(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const parsed = resetSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const account = await findResetTokenUser(parsed.data.token);
  if (!account) return { error: "This reset link is invalid or has expired. Request a new one." };

  // Consume the token first: if two submits race, only one deletes it and proceeds.
  const consumed = await db
    .delete(passwordResetTokens)
    .where(eq(passwordResetTokens.id, hashResetToken(parsed.data.token)))
    .returning({ id: passwordResetTokens.id });
  if (!consumed.length) return { error: "This reset link has already been used." };

  await db
    .update(users)
    .set({ passwordHash: await bcrypt.hash(parsed.data.password, 10) })
    .where(eq(users.id, account.userId));
  await db.delete(sessions).where(eq(sessions.userId, account.userId)); // sign out everywhere else
  await db.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, account.userId));

  await createSession(account.userId);
  redirect("/dashboard");
}

/** Base URL for links in emails. Prefers configured values over the request's Host header (which a client controls). */
async function appOrigin() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

function resetEmailHtml(name: string, link: string) {
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  return `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;padding:24px;color:#171717">
  <p style="font-weight:600;font-size:18px">Formlet</p>
  <p>Hi ${esc(name)},</p>
  <p>Click the button to set a new password. The link is valid for ${RESET_TOKEN_MINUTES} minutes and works once.</p>
  <p style="margin:28px 0"><a href="${esc(link)}" style="background:#171717;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:500">Reset password</a></p>
  <p style="color:#737373;font-size:13px">If you didn't ask for this, ignore this email — your password won't change.</p>
</div>`;
}
