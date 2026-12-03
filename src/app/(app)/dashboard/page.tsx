import type { Metadata } from "next";
import Link from "next/link";
import { createForm } from "@/app/actions/forms";
import { listFormsForUser } from "@/lib/forms";
import { requireUser } from "@/lib/session";
import { FormCardMenu } from "./form-card-menu";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requireUser();
  const forms = await listFormsForUser(user.id);

  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-10">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Your forms</h1>
          <p className="mt-1 text-sm text-neutral-500">Hi {user.name.split(" ")[0]} 👋</p>
        </div>
        <form action={createForm}>
          <button className="btn-primary">+ New form</button>
        </form>
      </div>

      {forms.length === 0 ? (
        <div className="mt-10 flex flex-col items-center rounded-2xl border border-dashed border-neutral-300 px-6 py-20 text-center">
          <div className="text-4xl">📝</div>
          <h2 className="mt-4 text-lg font-semibold">No forms yet</h2>
          <p className="mt-1 max-w-sm text-sm text-neutral-500">
            Create your first form. It takes less than a minute: type questions, publish, share the link.
          </p>
          <form action={createForm} className="mt-6">
            <button className="btn-primary">Create your first form</button>
          </form>
        </div>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {forms.map((f) => (
            <li key={f.id} className="group relative flex flex-col rounded-xl border border-neutral-200 bg-white transition hover:border-neutral-300 hover:shadow-sm">
              <Link href={`/forms/${f.id}/edit`} className="flex-1 p-5">
                <div className="flex items-center gap-2">
                  <StatusBadge published={f.published} />
                </div>
                <h2 className="mt-3 line-clamp-2 pr-8 font-semibold">{f.title || "Untitled form"}</h2>
                <p className="mt-1 text-xs text-neutral-500">
                  {f.fieldCount} {f.fieldCount === 1 ? "question" : "questions"} · edited{" "}
                  {f.updatedAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                </p>
              </Link>
              <div className="flex items-center justify-between border-t border-neutral-100 px-5 py-3 text-sm">
                <Link href={`/forms/${f.id}/responses`} className="font-medium text-neutral-700 hover:text-neutral-950">
                  {f.responses} {f.responses === 1 ? "response" : "responses"} →
                </Link>
              </div>
              <div className="absolute top-3.5 right-3">
                <FormCardMenu formId={f.id} slug={f.slug} published={f.published} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

function StatusBadge({ published }: { published: boolean }) {
  return published ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
      <span className="size-1.5 rounded-full bg-emerald-500" /> Published
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-600">
      <span className="size-1.5 rounded-full bg-neutral-400" /> Draft
    </span>
  );
}
