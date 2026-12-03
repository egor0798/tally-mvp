import "server-only";
import { createHash } from "node:crypto";
import { and, eq, gt, sql } from "drizzle-orm";
import { io } from "next/cache";
import { db, passwordResetTokens, users } from "@/db";

export const RESET_TOKEN_MINUTES = 60;

export const hashResetToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** The account a reset link belongs to, if the link is still valid. */
export async function findResetTokenUser(token: string) {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  await io();
  const [row] = await db
    .select({ userId: users.id, email: users.email })
    .from(passwordResetTokens)
    .innerJoin(users, eq(users.id, passwordResetTokens.userId))
    .where(and(eq(passwordResetTokens.id, hashResetToken(token)), gt(passwordResetTokens.expiresAt, sql`now()`)))
    .limit(1);
  return row ?? null;
}
