"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { saveForm, setPublished } from "@/app/actions/forms";
import { newField, type Field, type FieldType, type FormContent } from "@/lib/fields";
import { BlockInserter } from "./block-inserter";
import { FieldBlock } from "./field-block";

type SaveStatus = "saved" | "saving" | "unsaved" | "error";

type Props = {
  formId: string;
  slug: string;
  initialPublished: boolean;
  responses: number;
  initialContent: FormContent;
};

const subscribeNoop = () => () => {};

export function FormEditor({ formId, slug, initialPublished, responses, initialContent }: Props) {
  const [content, setContent] = useState<FormContent>(initialContent);
  const [published, setPublishedState] = useState(initialPublished);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [publishing, setPublishing] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  const lastSaved = useRef(JSON.stringify(initialContent));
  const latest = useRef(initialContent);
  useEffect(() => {
    latest.current = content;
  }, [content]);
  const origin = useSyncExternalStore(subscribeNoop, () => window.location.origin, () => "");
  const publicUrl = `${origin}/f/${slug}`;

  const persist = useCallback(
    async (next: FormContent) => {
      const json = JSON.stringify(next);
      if (json === lastSaved.current) return true;
      setStatus("saving");
      try {
        const res = await saveForm(formId, next);
        if (!res.ok) throw new Error(res.error);
        lastSaved.current = json;
        // If the user kept typing while we were saving, the autosave effect will run again.
        setStatus(JSON.stringify(latest.current) === json ? "saved" : "unsaved");
        return true;
      } catch {
        setStatus("error");
        return false;
      }
    },
    [formId],
  );

  // Debounced autosave.
  useEffect(() => {
    if (JSON.stringify(content) === lastSaved.current) return;
    const t = setTimeout(() => void persist(content), 600);
    return () => clearTimeout(t);
  }, [content, persist]);

  const dirty = status !== "saved";
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const update = (patch: Partial<FormContent>) => {
    setContent((c) => ({ ...c, ...patch }));
    setStatus((s) => (s === "saving" ? s : "unsaved"));
  };
  const setFields = (fn: (fields: Field[]) => Field[]) => {
    setContent((c) => ({ ...c, fields: fn(c.fields) }));
    setStatus((s) => (s === "saving" ? s : "unsaved"));
  };

  const addField = (type: FieldType, index?: number) => {
    const field = newField(type);
    setFields((fs) => {
      const copy = [...fs];
      copy.splice(index ?? copy.length, 0, field);
      return copy;
    });
    setFocusId(field.id);
  };
  const updateField = (id: string, patch: Partial<Field>) =>
    setFields((fs) => fs.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  const removeField = (id: string) => setFields((fs) => fs.filter((f) => f.id !== id));
  const moveField = (id: string, dir: -1 | 1) =>
    setFields((fs) => {
      const i = fs.findIndex((f) => f.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= fs.length) return fs;
      const copy = [...fs];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });
  const duplicateField = (id: string) =>
    setFields((fs) => {
      const i = fs.findIndex((f) => f.id === id);
      if (i < 0) return fs;
      const clone: Field = { ...fs[i], options: fs[i].options && [...fs[i].options], id: newField(fs[i].type).id };
      const copy = [...fs];
      copy.splice(i + 1, 0, clone);
      return copy;
    });

  const togglePublish = async () => {
    setPublishing(true);
    const saved = await persist(content);
    if (saved) {
      const res = await setPublished(formId, !published);
      if (res.ok) {
        setPublishedState(!published);
        setShowShare(!published);
      }
    }
    setPublishing(false);
  };

  return (
    <div className="flex flex-1 flex-col bg-white">
      {/* Toolbar */}
      <div className="sticky top-14 z-20 border-b border-neutral-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-between gap-3 px-5">
          <div className="flex min-w-0 items-center gap-1 text-sm">
            <Link href="/dashboard" className="btn-ghost px-2 py-1">
              ← Forms
            </Link>
            <span className="text-neutral-300 max-md:hidden">/</span>
            <span className="truncate px-2 font-medium max-md:hidden">{content.title || "Untitled form"}</span>
            <SaveIndicator status={status} />
          </div>
          <div className="flex items-center gap-1.5">
            <nav className="mr-1 flex items-center rounded-lg bg-neutral-100 p-0.5 text-sm">
              <span className="rounded-md bg-white px-3 py-1 font-medium shadow-sm max-sm:hidden">Edit</span>
              <Link href={`/forms/${formId}/responses`} className="rounded-md px-2.5 py-1 text-neutral-600 hover:text-neutral-900">
                <span className="max-sm:hidden">Responses </span>
                <span className="text-neutral-400 max-sm:hidden">{responses}</span>
                <span className="sm:hidden">📊 {responses}</span>
              </Link>
            </nav>
            <a href={`/f/${slug}`} target="_blank" rel="noreferrer" className="btn-ghost px-2.5 py-1.5 max-sm:hidden">
              Preview
            </a>
            {published && (
              <button className="btn-secondary px-3 py-1.5" onClick={() => setShowShare((s) => !s)}>
                Share
              </button>
            )}
            <button
              onClick={togglePublish}
              disabled={publishing}
              className={published ? "btn-ghost px-3 py-1.5" : "btn-primary px-3 py-1.5"}
            >
              {publishing ? "…" : published ? "Unpublish" : "Publish"}
            </button>
          </div>
        </div>
        {showShare && published && (
          <SharePanel url={publicUrl} onClose={() => setShowShare(false)} />
        )}
      </div>

      {/* Canvas */}
      <main className="mx-auto w-full max-w-2xl px-5 pt-14 pb-40">
        {!published && (
          <p className="mb-8 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Draft: only you can see this form. Click <b>Publish</b> to get a shareable link.
          </p>
        )}
        <textarea
          aria-label="Form title"
          value={content.title}
          onChange={(e) => update({ title: e.target.value.replace(/\n/g, "") })}
          placeholder="Form title"
          rows={1}
          maxLength={200}
          className="field-sizing-content w-full resize-none overflow-hidden bg-transparent text-4xl font-bold tracking-tight outline-none placeholder:text-neutral-300"
        />
        <textarea
          aria-label="Form description"
          value={content.description}
          onChange={(e) => update({ description: e.target.value })}
          placeholder="Add a description (optional)"
          rows={1}
          maxLength={2000}
          className="field-sizing-content mt-2 w-full resize-none overflow-hidden bg-transparent text-neutral-600 outline-none placeholder:text-neutral-300"
        />

        <div className="mt-8 space-y-1">
          {content.fields.map((field, i) => (
            <FieldBlock
              key={field.id}
              field={field}
              index={i}
              total={content.fields.length}
              autoFocus={focusId === field.id}
              onChange={(patch) => updateField(field.id, patch)}
              onRemove={() => removeField(field.id)}
              onMove={(dir) => moveField(field.id, dir)}
              onDuplicate={() => duplicateField(field.id)}
              onInsertBelow={(type) => addField(type, i + 1)}
            />
          ))}
        </div>

        <div className="mt-4">
          <BlockInserter onInsert={(type) => addField(type)} emptyForm={content.fields.length === 0} />
        </div>

        <div className="mt-10">
          <button type="button" disabled className="btn-primary pointer-events-none px-5 py-2.5">
            {content.settings.submitLabel || "Submit"}
          </button>
        </div>

        <details className="group mt-16 rounded-xl border border-neutral-200">
          <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-sm font-medium">
            Form settings
            <span className="text-neutral-400 transition group-open:rotate-180">▾</span>
          </summary>
          <div className="space-y-4 border-t border-neutral-200 px-5 py-5">
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-neutral-200 p-3.5 hover:bg-neutral-50">
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-neutral-900"
                checked={content.settings.oneResponsePerUser}
                onChange={(e) => update({ settings: { ...content.settings, oneResponsePerUser: e.target.checked } })}
              />
              <span>
                <span className="block text-sm font-medium">One response per person</span>
                <span className="block text-xs text-neutral-500">
                  Respondents must sign in (Google or email) and can submit only once. Their email is shown with each response.
                </span>
              </span>
            </label>
            <SettingInput
              label="Submit button text"
              value={content.settings.submitLabel}
              maxLength={40}
              onChange={(v) => update({ settings: { ...content.settings, submitLabel: v } })}
            />
            <SettingInput
              label="Thank-you title"
              value={content.settings.thankYouTitle}
              maxLength={120}
              onChange={(v) => update({ settings: { ...content.settings, thankYouTitle: v } })}
            />
            <SettingInput
              label="Thank-you message"
              value={content.settings.thankYouMessage}
              maxLength={1000}
              multiline
              onChange={(v) => update({ settings: { ...content.settings, thankYouMessage: v } })}
            />
          </div>
        </details>
      </main>
    </div>
  );
}

function SaveIndicator({ status }: { status: SaveStatus }) {
  const map: Record<SaveStatus, [string, string]> = {
    saved: ["Saved", "text-neutral-400"],
    saving: ["Saving…", "text-neutral-400"],
    unsaved: ["Unsaved changes", "text-neutral-400"],
    error: ["Couldn't save, retrying on next edit", "text-red-600"],
  };
  const [text, cls] = map[status];
  return <span className={`ml-1 hidden text-xs md:inline ${cls}`}>{text}</span>;
}

function SharePanel({ url, onClose }: { url: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="border-t border-neutral-200 bg-emerald-50/60">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-5 py-3 text-sm">
        <span className="font-medium text-emerald-800">🎉 Your form is live:</span>
        <input readOnly value={url} onFocus={(e) => e.target.select()} className="input max-w-sm flex-1 py-1.5 text-sm" />
        <button
          className="btn-primary px-3 py-1.5"
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? "Copied!" : "Copy link"}
        </button>
        <a href={url} target="_blank" rel="noreferrer" className="btn-ghost px-3 py-1.5">
          Open ↗
        </a>
        <button aria-label="Close" onClick={onClose} className="btn-ghost ml-auto px-2 py-1.5">
          ✕
        </button>
      </div>
    </div>
  );
}

function SettingInput(props: {
  label: string;
  value: string;
  maxLength: number;
  multiline?: boolean;
  onChange: (v: string) => void;
}) {
  const common = {
    value: props.value,
    maxLength: props.maxLength,
    className: "input",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => props.onChange(e.target.value),
  };
  return (
    <label className="block">
      <span className="label">{props.label}</span>
      {props.multiline ? <textarea rows={2} {...common} /> : <input {...common} />}
    </label>
  );
}
