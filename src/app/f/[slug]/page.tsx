import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DEFAULT_SETTINGS } from "@/lib/fields";
import { getFormBySlug, hasSubmitted } from "@/lib/forms";
import { isGoogleEnabled } from "@/lib/google";
import { getCurrentUser } from "@/lib/session";
import { PublicForm, type Gate } from "./public-form";

export async function generateMetadata({ params }: PageProps<"/f/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const form = await getFormBySlug(slug);
  return { title: form?.published ? form.title || "Untitled form" : "Form", robots: { index: false } };
}

export default async function PublicFormPage({ params }: PageProps<"/f/[slug]">) {
  const { slug } = await params;
  const form = await getFormBySlug(slug);
  if (!form) notFound();
  const settings = { ...DEFAULT_SETTINGS, ...form.settings };

  // Drafts are visible only to their owner, as a preview.
  if (!form.published) {
    const user = await getCurrentUser();
    if (user?.id !== form.userId) notFound();
  }

  // "One response per person" forms: sign-in first, then one submission per account.
  let gate: Gate = { kind: "open" };
  if (settings.oneResponsePerUser && form.published) {
    const user = await getCurrentUser();
    if (!user) gate = { kind: "signin", googleEnabled: isGoogleEnabled() };
    else if (await hasSubmitted(form.id, user.id)) gate = { kind: "already", email: user.email };
    else gate = { kind: "signed-in", email: user.email };
  }

  return (
    <PublicForm
      slug={form.slug}
      preview={!form.published}
      title={form.title}
      description={form.description}
      fields={form.fields}
      settings={settings}
      gate={gate}
    />
  );
}
