"use client";

import Link from "next/link";
import { useState } from "react";
import { submitResponse } from "@/app/actions/forms";
import { GoogleButton } from "@/components/google-button";
import {
  RATING_MAX,
  SCALE_MAX,
  SCALE_MIN,
  FIELD_META,
  validateAnswers,
  type Answer,
  type Field,
  type FormSettings,
} from "@/lib/fields";

type Props = {
  slug: string;
  preview: boolean;
  title: string;
  description: string;
  fields: Field[];
  settings: FormSettings;
  gate: Gate;
};

/** Access state for "one response per person" forms; "open" for regular forms. */
export type Gate =
  | { kind: "open" }
  | { kind: "signin"; googleEnabled: boolean }
  | { kind: "signed-in"; email: string }
  | { kind: "already"; email: string };

export function PublicForm({ slug, preview, title, description, fields, settings, gate }: Props) {
  const [values, setValues] = useState<Record<string, Answer>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const setValue = (id: string, v: Answer) => {
    setValues((s) => ({ ...s, [id]: v }));
    if (errors[id])
      setErrors((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const { errors: clientErrors } = validateAnswers(fields, values);
    if (Object.keys(clientErrors).length) {
      setErrors(clientErrors);
      document.getElementById(`q-${Object.keys(clientErrors)[0]}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setSubmitting(true);
    try {
      const res = await submitResponse(slug, values);
      if (res.ok) setDone(true);
      else {
        if (res.errors) setErrors(res.errors);
        setFormError(res.error ?? (res.errors ? "Please fix the highlighted fields." : "Something went wrong."));
      }
    } catch {
      setFormError("Network error, please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <Shell preview={preview}>
        <div className="py-24 text-center">
          <div className="text-5xl">✅</div>
          <h1 className="mt-6 text-3xl font-bold tracking-tight">{settings.thankYouTitle}</h1>
          <p className="mt-3 whitespace-pre-line text-neutral-600">{settings.thankYouMessage}</p>
          {gate.kind === "open" && (
            <button
              className="btn-ghost mt-8"
              onClick={() => {
                setValues({});
                setDone(false);
              }}
            >
              Submit another response
            </button>
          )}
        </div>
      </Shell>
    );
  }

  const heading = (
    <>
      <h1 className="text-4xl font-bold tracking-tight text-balance">{title || "Untitled form"}</h1>
      {description && <p className="mt-3 whitespace-pre-line text-neutral-600">{description}</p>}
    </>
  );

  if (gate.kind === "signin") {
    const next = `/f/${slug}`;
    return (
      <Shell preview={preview}>
        <div className="pt-16 pb-24">
          {heading}
          <div className="mt-12 rounded-2xl border border-neutral-200 p-6 text-center">
            <div className="text-3xl">🔒</div>
            <h2 className="mt-3 font-semibold">Sign in to respond</h2>
            <p className="mt-1 text-sm text-neutral-500">This form accepts one response per person.</p>
            <div className="mx-auto mt-5 max-w-xs space-y-2">
              {gate.googleEnabled && <GoogleButton next={next} />}
              <Link href={`/login?next=${encodeURIComponent(next)}`} className="btn-ghost w-full py-2.5">
                Log in with email
              </Link>
            </div>
          </div>
        </div>
      </Shell>
    );
  }

  if (gate.kind === "already") {
    return (
      <Shell preview={preview}>
        <div className="py-24 text-center">
          <div className="text-5xl">✅</div>
          <h1 className="mt-6 text-3xl font-bold tracking-tight">You&apos;ve already responded</h1>
          <p className="mt-3 text-neutral-600">
            This form accepts one response per person. Your answers from <strong>{gate.email}</strong> are recorded.
          </p>
        </div>
      </Shell>
    );
  }

  return (
    <Shell preview={preview}>
      <form onSubmit={onSubmit} noValidate className="pt-16 pb-24">
        {heading}
        {gate.kind === "signed-in" && (
          <p className="mt-4 inline-block rounded-full bg-neutral-100 px-3 py-1 text-xs text-neutral-600">
            Responding as <strong className="font-medium text-neutral-900">{gate.email}</strong> · one response per person
          </p>
        )}

        <div className="mt-12 space-y-9">
          {fields.length === 0 && <p className="text-neutral-500">This form has no questions yet.</p>}
          {fields.map((field) => (
            <div key={field.id} id={`q-${field.id}`}>
              <label htmlFor={`in-${field.id}`} className="block text-[17px] font-semibold">
                {field.label || "Untitled question"}
                {field.required && <span className="ml-1 text-red-500">*</span>}
              </label>
              {field.description && <p className="mt-0.5 text-sm text-neutral-500">{field.description}</p>}
              <div className="mt-3">
                <FieldInput field={field} value={values[field.id] ?? null} invalid={!!errors[field.id]} onChange={(v) => setValue(field.id, v)} />
              </div>
              {errors[field.id] && (
                <p role="alert" className="mt-1.5 text-sm text-red-600">
                  {errors[field.id]}
                </p>
              )}
            </div>
          ))}
        </div>

        {formError && <p className="mt-8 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>}

        <button type="submit" className="btn-primary mt-10 px-6 py-3 text-[15px]" disabled={submitting}>
          {submitting ? "Submitting…" : settings.submitLabel || "Submit"}
        </button>
      </form>
    </Shell>
  );
}

function Shell({ preview, children }: { preview: boolean; children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      {preview && (
        <div className="bg-amber-100 px-5 py-2 text-center text-sm text-amber-900">
          Draft preview. Only you can see this page, and submissions are disabled until you publish.
        </div>
      )}
      <main className="mx-auto w-full max-w-xl flex-1 px-5">{children}</main>
      <footer className="py-8 text-center text-xs text-neutral-400">
        Made with{" "}
        <Link href="/" className="font-medium text-neutral-500 hover:text-neutral-900">
          Formlet
        </Link>
      </footer>
    </div>
  );
}

function FieldInput({
  field,
  value,
  invalid,
  onChange,
}: {
  field: Field;
  value: Answer;
  invalid: boolean;
  onChange: (v: Answer) => void;
}) {
  const id = `in-${field.id}`;
  const cls = `input ${invalid ? "border-red-400 focus:border-red-500 focus:ring-red-500/10" : ""}`;
  const str = typeof value === "string" || typeof value === "number" ? String(value) : "";
  const placeholder = field.placeholder || FIELD_META[field.type].defaultPlaceholder;

  switch (field.type) {
    case "long_text":
      return <textarea id={id} rows={4} className={cls} value={str} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />;
    case "multiple_choice":
    case "checkboxes": {
      const multi = field.type === "checkboxes";
      const selected = Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
      return (
        <div className="space-y-2" role={multi ? "group" : "radiogroup"}>
          {(field.options ?? []).map((opt) => {
            const checked = selected.includes(opt);
            return (
              <label
                key={opt}
                className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3.5 py-2.5 text-[15px] transition ${
                  checked ? "border-neutral-900 bg-neutral-50" : "border-neutral-200 hover:border-neutral-400"
                }`}
              >
                <input
                  type={multi ? "checkbox" : "radio"}
                  name={id}
                  checked={checked}
                  onChange={() => {
                    if (!multi) return onChange(opt);
                    const next = checked ? selected.filter((s) => s !== opt) : [...selected, opt];
                    onChange(next.length ? next : null);
                  }}
                  className="size-4 accent-neutral-900"
                />
                {opt}
              </label>
            );
          })}
        </div>
      );
    }
    case "dropdown":
      return (
        <select id={id} className={`${cls} max-w-sm`} value={str} onChange={(e) => onChange(e.target.value || null)}>
          <option value="">Select an option</option>
          {(field.options ?? []).map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      );
    case "rating":
      return (
        <div className="flex gap-1" role="radiogroup" aria-label={field.label}>
          {Array.from({ length: RATING_MAX }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={value === n}
              aria-label={`${n} star${n > 1 ? "s" : ""}`}
              onClick={() => onChange(n)}
              className={`cursor-pointer text-3xl transition hover:scale-110 ${typeof value === "number" && n <= value ? "text-amber-400" : "text-neutral-300"}`}
            >
              ★
            </button>
          ))}
        </div>
      );
    case "linear_scale":
      return (
        <div>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={field.label}>
            {Array.from({ length: SCALE_MAX - SCALE_MIN + 1 }, (_, i) => SCALE_MIN + i).map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={value === n}
                onClick={() => onChange(n)}
                className={`grid size-10 cursor-pointer place-items-center rounded-lg border text-sm font-medium transition ${
                  value === n ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200 hover:border-neutral-400"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="mt-1.5 flex max-w-[30rem] justify-between text-xs text-neutral-400">
            <span>Not likely</span>
            <span>Very likely</span>
          </div>
        </div>
      );
    default: {
      const type =
        field.type === "email" ? "email" : field.type === "number" ? "number" : field.type === "phone" ? "tel" : field.type === "url" ? "url" : field.type === "date" ? "date" : "text";
      return (
        <input
          id={id}
          type={type}
          className={`${cls} ${field.type === "date" ? "max-w-xs" : ""}`}
          value={str}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    }
  }
}
