"use client";

import { useTransition } from "react";
import { deleteSubmission } from "@/app/actions/forms";

export function DeleteSubmissionButton({ formId, submissionId }: { formId: string; submissionId: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      aria-label="Delete response"
      title="Delete response"
      disabled={pending}
      onClick={() => {
        if (confirm("Delete this response? This can't be undone.")) {
          startTransition(() => deleteSubmission(formId, submissionId));
        }
      }}
      className="grid size-7 cursor-pointer place-items-center rounded-md text-neutral-400 opacity-0 group-hover:opacity-100 hover:bg-red-50 hover:text-red-600 focus:opacity-100"
    >
      🗑
    </button>
  );
}
