import { formatAnswer } from "@/lib/fields";
import { getOwnedForm, listSubmissions } from "@/lib/forms";
import { getCurrentUser } from "@/lib/session";

export async function GET(_req: Request, ctx: RouteContext<"/forms/[id]/responses/export">) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { id } = await ctx.params;
  const form = await getOwnedForm(id, user.id);
  if (!form) return new Response("Not found", { status: 404 });

  const rows = await listSubmissions(form.id);
  const withRespondent = rows.some((r) => r.respondentEmail);
  const header = [
    "Submitted at (UTC)",
    ...(withRespondent ? ["Respondent"] : []),
    ...form.fields.map((f) => f.label || "Untitled question"),
  ];
  const lines = [
    header,
    ...rows.map((r) => [
      r.createdAt.toISOString(),
      ...(withRespondent ? [r.respondentEmail ?? ""] : []),
      ...form.fields.map((f) => formatAnswer(r.answers[f.id])),
    ]),
  ].map((cols) => cols.map(csvCell).join(","));

  const filename = `${(form.title || "form").replace(/[^\w-]+/g, "_").slice(0, 60)}-responses.csv`;
  // BOM so Excel opens UTF-8 correctly.
  return new Response("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

function csvCell(value: string) {
  // Neutralise spreadsheet formula injection (=, +, -, @ at the start of a cell).
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}
