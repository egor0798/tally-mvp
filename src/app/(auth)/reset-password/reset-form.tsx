"use client";

import { useActionState, useId } from "react";
import { resetPassword, type ResetState } from "@/app/actions/password";

export function ResetForm({ token, email }: { token: string; email: string }) {
  const uid = useId();
  const [state, action, pending] = useActionState<ResetState, FormData>(resetPassword, undefined);

  return (
    <>
      <h1 className="text-xl font-semibold">Set a new password</h1>
      <p className="mt-1 text-sm text-neutral-500">
        For <strong className="font-medium text-neutral-800">{email}</strong>. You&apos;ll be signed out of other devices.
      </p>
      <form action={action} className="mt-6 space-y-4">
        <input type="hidden" name="token" value={token} />
        {/* Lets password managers save the new password for the right account. */}
        <input type="email" name="username" value={email} autoComplete="username" readOnly hidden />
        <div>
          <label htmlFor={`${uid}-password`} className="label">
            New password
          </label>
          <input id={`${uid}-password`} name="password" type="password" className="input" autoComplete="new-password" minLength={8} required />
          <p className="mt-1 text-xs text-neutral-500">At least 8 characters.</p>
        </div>
        <div>
          <label htmlFor={`${uid}-confirm`} className="label">
            Confirm new password
          </label>
          <input id={`${uid}-confirm`} name="confirm" type="password" className="input" autoComplete="new-password" minLength={8} required />
        </div>
        {state?.error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {state.error}
          </p>
        )}
        <button type="submit" className="btn-primary w-full py-2.5" disabled={pending}>
          {pending ? "Saving…" : "Save password and log in"}
        </button>
      </form>
    </>
  );
}
