import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { io } from "next/cache";
import { db, forms, submissions, users } from "@/db";

// Every read below hits the database per request. `await io()` tells Cache Components
// to keep it out of the prerendered shell (DB drivers read the clock internally).

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (id: string) => UUID_RE.test(id);

/** A form only if it belongs to the given user — every owner-side read goes through this. */
export async function getOwnedForm(formId: string, userId: string) {
  if (!isUuid(formId)) return null;
  await io();
  const [form] = await db
    .select()
    .from(forms)
    .where(and(eq(forms.id, formId), eq(forms.userId, userId)))
    .limit(1);
  return form ?? null;
}

export async function getFormBySlug(slug: string) {
  if (!/^[a-z0-9]{4,32}$/.test(slug)) return null;
  await io();
  const [form] = await db.select().from(forms).where(eq(forms.slug, slug)).limit(1);
  return form ?? null;
}

export async function listFormsForUser(userId: string) {
  await io();
  return db
    .select({
      id: forms.id,
      title: forms.title,
      slug: forms.slug,
      published: forms.published,
      updatedAt: forms.updatedAt,
      fieldCount: sql<number>`jsonb_array_length(${forms.fields})`,
      // Fully qualified on purpose: Drizzle renders bare column names in single-table selects,
      // which inside this subquery would bind "id" to submissions.id.
      responses: sql<number>`(select count(*)::int from "submissions" s where s."form_id" = "forms"."id")`,
    })
    .from(forms)
    .where(eq(forms.userId, userId))
    .orderBy(desc(forms.updatedAt));
}

/** Submissions, newest first, with the respondent's email when they were signed in. */
export async function listSubmissions(formId: string) {
  await io();
  return db
    .select({
      id: submissions.id,
      answers: submissions.answers,
      createdAt: submissions.createdAt,
      respondentEmail: users.email,
    })
    .from(submissions)
    .leftJoin(users, eq(users.id, submissions.userId))
    .where(eq(submissions.formId, formId))
    .orderBy(desc(submissions.createdAt));
}

export async function hasSubmitted(formId: string, userId: string) {
  await io();
  const [row] = await db
    .select({ id: submissions.id })
    .from(submissions)
    .where(and(eq(submissions.formId, formId), eq(submissions.userId, userId)))
    .limit(1);
  return Boolean(row);
}

export async function countSubmissions(formId: string) {
  await io();
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(submissions)
    .where(eq(submissions.formId, formId));
  return row?.n ?? 0;
}
