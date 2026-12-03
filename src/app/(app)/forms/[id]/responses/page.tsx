import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatAnswer } from "@/lib/fields";
import { getOwnedForm, listSubmissions } from "@/lib/forms";
import { requireUser } from "@/lib/session";
import { DeleteSubmissionButton } from "./delete-submission-button";

export const metadata: Metadata = { title: "Responses" };

export default async function ResponsesPage({ params }: PageProps<"/forms/[id]/responses">) {
  const { id } = await params;
  const user = await requireUser();
  const form = await getOwnedForm(id, user.id);
  if (!form) notFound();
  const rows = await listSubmissions(form.id);
  const fields = form.fields;
  const showRespondent = rows.some((r) => r.respondentEmail);

  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-between gap-3 px-5">
          <div className="flex min-w-0 items-center gap-1 text-sm">
            <Link href="/dashboard" className="btn-ghost px-2 py-1">
              ← Forms
            </Link>
            <span className="text-neutral-300">/</span>
            <span className="truncate px-2 font-medium">{form.title || "Untitled form"}</span>
          </div>
          <nav className="flex items-center rounded-lg bg-neutral-100 p-0.5 text-sm">
            <Link href={`/forms/${form.id}/edit`} className="rounded-md px-3 py-1 text-neutral-600 hover:text-neutral-900">
              Edit
            </Link>
            <span className="rounded-md bg-white px-3 py-1 font-medium shadow-sm">
              Responses <span className="text-neutral-400">{rows.length}</span>
            </span>
          </nav>
        </div>
      </div>

      <main className="mx-auto w-full max-w-6xl px-5 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {rows.length} {rows.length === 1 ? "response" : "responses"}
            </h1>
            {rows[0] && (
              <p className="mt-1 text-sm text-neutral-500">Latest {formatDate(rows[0].createdAt)}</p>
            )}
          </div>
          {rows.length > 0 && (
            <a href={`/forms/${form.id}/responses/export`} className="btn-secondary" download>
              ⤓ Export CSV
            </a>
          )}
        </div>

        {rows.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-neutral-300 px-6 py-16 text-center">
            <div className="text-4xl">📭</div>
            <h2 className="mt-3 font-semibold">No responses yet</h2>
            <p className="mt-1 text-sm text-neutral-500">
              {form.published ? (
                <>
                  Share your form link to start collecting:{" "}
                  <a className="font-medium text-neutral-900 underline" href={`/f/${form.slug}`} target="_blank" rel="noreferrer">
                    /f/{form.slug}
                  </a>
                </>
              ) : (
                <>
                  This form is a draft.{" "}
                  <Link className="font-medium text-neutral-900 underline" href={`/forms/${form.id}/edit`}>
                    Publish it
                  </Link>{" "}
                  to get a shareable link.
                </>
              )}
            </p>
          </div>
        ) : (
          <div className="mt-6 overflow-x-auto rounded-xl border border-neutral-200">
            <table className="w-full min-w-max text-left text-sm">
              <thead className="bg-neutral-50 text-xs text-neutral-500">
                <tr>
                  <th className="sticky left-0 bg-neutral-50 px-4 py-3 font-medium">Submitted</th>
                  {showRespondent && <th className="px-4 py-3 font-medium">Respondent</th>}
                  {fields.map((f) => (
                    <th key={f.id} className="max-w-64 px-4 py-3 font-medium">
                      <span className="line-clamp-2">{f.label || "Untitled question"}</span>
                    </th>
                  ))}
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {rows.map((r) => (
                  <tr key={r.id} className="group align-top hover:bg-neutral-50/60">
                    <td className="sticky left-0 bg-white px-4 py-3 whitespace-nowrap text-neutral-500 group-hover:bg-neutral-50">
                      {formatDate(r.createdAt)}
                    </td>
                    {showRespondent && (
                      <td className="px-4 py-3 whitespace-nowrap">
                        {r.respondentEmail ?? <span className="text-neutral-300">Anonymous</span>}
                      </td>
                    )}
                    {fields.map((f) => (
                      <td key={f.id} className="max-w-72 px-4 py-3">
                        <span className="line-clamp-3 whitespace-pre-line">
                          {formatAnswer(r.answers[f.id]) || <span className="text-neutral-300">—</span>}
                        </span>
                      </td>
                    ))}
                    <td className="px-2 py-2">
                      <DeleteSubmissionButton formId={form.id} submissionId={r.id} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}

function formatDate(d: Date) {
  return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC" }) + " UTC";
}
