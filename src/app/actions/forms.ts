"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, forms, submissions } from "@/db";
import { DEFAULT_SETTINGS, FIELD_TYPE_KEYS, validateAnswers, type Answers } from "@/lib/fields";
import { getFormBySlug, getOwnedForm, hasSubmitted, isUuid } from "@/lib/forms";
import { getCurrentUser, requireUser } from "@/lib/session";
import { newSlug } from "@/lib/slug";

const fieldSchema = z.object({
  id: z.string().min(1).max(40),
  type: z.enum(FIELD_TYPE_KEYS),
  label: z.string().max(500),
  description: z.string().max(1000).optional(),
  placeholder: z.string().max(200).optional(),
  required: z.boolean(),
  options: z.array(z.string().max(200)).max(50).optional(),
});

const contentSchema = z.object({
  title: z.string().max(200),
  description: z.string().max(2000),
  fields: z.array(fieldSchema).max(100),
  settings: z.object({
    submitLabel: z.string().max(40),
    thankYouTitle: z.string().max(120),
    thankYouMessage: z.string().max(1000),
    oneResponsePerUser: z.boolean().default(false),
  }),
});

export async function createForm() {
  const user = await requireUser();
  const [form] = await db
    .insert(forms)
    .values({ userId: user.id, slug: newSlug(), title: "", fields: [], settings: DEFAULT_SETTINGS })
    .returning({ id: forms.id });
  redirect(`/forms/${form.id}/edit`);
}

/** Autosave from the editor. */
export async function saveForm(formId: string, input: unknown): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  const parsed = contentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid form data" };

  // Ids must be unique; options are trimmed of blanks and duplicates.
  const ids = new Set<string>();
  for (const f of parsed.data.fields) {
    if (ids.has(f.id)) return { ok: false, error: "Duplicate field id" };
    ids.add(f.id);
  }

  const updated = await db
    .update(forms)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(and(eq(forms.id, formId), eq(forms.userId, user.id)))
    .returning({ id: forms.id });

  return updated.length ? { ok: true } : { ok: false, error: "Form not found" };
}

export async function setPublished(formId: string, published: boolean): Promise<{ ok: boolean }> {
  const user = await requireUser();
  const form = await getOwnedForm(formId, user.id);
  if (!form) return { ok: false };
  await db.update(forms).set({ published, updatedAt: new Date() }).where(eq(forms.id, form.id));
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deleteForm(formId: string) {
  const user = await requireUser();
  const form = await getOwnedForm(formId, user.id);
  if (form) await db.delete(forms).where(eq(forms.id, form.id));
  revalidatePath("/dashboard");
  redirect("/dashboard");
}

export async function duplicateForm(formId: string) {
  const user = await requireUser();
  const form = await getOwnedForm(formId, user.id);
  if (!form) redirect("/dashboard");
  const [copy] = await db
    .insert(forms)
    .values({
      userId: user.id,
      slug: newSlug(),
      title: form.title ? `${form.title} (copy)` : "",
      description: form.description,
      fields: form.fields,
      settings: form.settings,
    })
    .returning({ id: forms.id });
  redirect(`/forms/${copy.id}/edit`);
}

export async function deleteSubmission(formId: string, submissionId: string) {
  const user = await requireUser();
  const form = await getOwnedForm(formId, user.id);
  if (!form || !isUuid(submissionId)) return;
  await db.delete(submissions).where(and(eq(submissions.id, submissionId), eq(submissions.formId, form.id)));
  revalidatePath(`/forms/${form.id}/responses`);
}

export type SubmitResult = { ok: true } | { ok: false; errors?: Record<string, string>; error?: string };

/** Public endpoint: anyone with the link can submit to a published form. */
export async function submitResponse(slug: string, raw: unknown): Promise<SubmitResult> {
  const form = await getFormBySlug(slug);
  if (!form) return { ok: false, error: "This form no longer exists." };
  if (!form.published) {
    const user = await getCurrentUser();
    const isOwner = user?.id === form.userId;
    return {
      ok: false,
      error: isOwner ? "This is a draft preview. Publish the form to start collecting responses." : "This form is closed.",
    };
  }
  if (typeof raw !== "object" || raw === null || JSON.stringify(raw).length > 100_000) {
    return { ok: false, error: "Invalid submission." };
  }

  // "One response per person": must be signed in, and only one submission per account.
  let userId: string | null = null;
  if (form.settings.oneResponsePerUser) {
    const user = await getCurrentUser();
    if (!user) return { ok: false, error: "Please sign in to submit this form." };
    if (await hasSubmitted(form.id, user.id)) return { ok: false, error: ALREADY_SUBMITTED };
    userId = user.id;
  }

  const { answers, errors } = validateAnswers(form.fields, raw as Record<string, unknown>);
  if (Object.keys(errors).length) return { ok: false, errors };

  try {
    await db.insert(submissions).values({ formId: form.id, answers: answers satisfies Answers, userId });
  } catch (err) {
    // Two tabs submitting at once: the unique (form_id, user_id) index rejects the second one.
    if (userId && isUniqueViolation(err)) return { ok: false, error: ALREADY_SUBMITTED };
    throw err;
  }
  return { ok: true };
}

const ALREADY_SUBMITTED = "You've already responded to this form.";

function isUniqueViolation(err: unknown): boolean {
  for (let e = err as { code?: string; cause?: unknown } | undefined; e; e = e.cause as typeof e) {
    if (e.code === "23505") return true;
  }
  return false;
}
