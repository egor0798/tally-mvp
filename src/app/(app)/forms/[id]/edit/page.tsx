import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DEFAULT_SETTINGS } from "@/lib/fields";
import { countSubmissions, getOwnedForm } from "@/lib/forms";
import { requireUser } from "@/lib/session";
import { FormEditor } from "./form-editor";

export const metadata: Metadata = { title: "Edit form" };

export default async function EditFormPage({ params }: PageProps<"/forms/[id]/edit">) {
  const { id } = await params;
  const user = await requireUser();
  const form = await getOwnedForm(id, user.id);
  if (!form) notFound();
  const responses = await countSubmissions(form.id);

  return (
    <FormEditor
      formId={form.id}
      slug={form.slug}
      initialPublished={form.published}
      responses={responses}
      initialContent={{
        title: form.title,
        description: form.description,
        fields: form.fields,
        settings: { ...DEFAULT_SETTINGS, ...form.settings },
      }}
    />
  );
}
