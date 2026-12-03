"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { deleteForm, duplicateForm } from "@/app/actions/forms";

export function FormCardMenu({ formId, slug, published }: { formId: string; slug: string; published: boolean }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const item = "block w-full rounded-md px-3 py-1.5 text-left text-sm hover:bg-neutral-100";

  return (
    <div ref={ref} className="relative">
      <button
        aria-label="Form actions"
        onClick={() => setOpen((o) => !o)}
        className="grid size-8 cursor-pointer place-items-center rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
      >
        ⋯
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-44 rounded-lg border border-neutral-200 bg-white p-1 shadow-lg">
          {published && (
            <a href={`/f/${slug}`} target="_blank" rel="noreferrer" className={item}>
              Open public link ↗
            </a>
          )}
          <button className={item} disabled={pending} onClick={() => startTransition(() => duplicateForm(formId))}>
            Duplicate
          </button>
          <button
            className={`${item} text-red-600`}
            disabled={pending}
            onClick={() => {
              if (confirm("Delete this form and all its responses? This can't be undone.")) {
                startTransition(() => deleteForm(formId));
              }
            }}
          >
            Delete
          </button>
        </div>
      )}
    </div>
  );
}
