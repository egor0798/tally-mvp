import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DEFAULT_SETTINGS } from "@/lib/fields";
import { getFormBySlug } from "@/lib/forms";
import { getCurrentUser } from "@/lib/session";
import { PublicForm } from "./public-form";

export async function generateMetadata({ params }: PageProps<"/f/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const form = await getFormBySlug(slug);
  return { title: form?.published ? form.title || "Untitled form" : "Form", robots: { index: false } };
}

export default async function PublicFormPage({ params }: PageProps<"/f/[slug]">) {
  const { slug } = await params;
  const form = await getFormBySlug(slug);
  if (!form) notFound();

  // Drafts are visible only to their owner, as a preview.
  if (!form.published) {
    const user = await getCurrentUser();
    if (user?.id !== form.userId) notFound();
  }

  return (
    <PublicForm
      slug={form.slug}
      preview={!form.published}
      title={form.title}
      description={form.description}
      fields={form.fields}
      settings={{ ...DEFAULT_SETTINGS, ...form.settings }}
    />
  );
}
