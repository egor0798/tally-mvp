"use client";

import Link from "next/link";
import { useActionState, useId } from "react";
import { requestPasswordReset, type ForgotState } from "@/app/actions/password";

export function ForgotForm() {
  const uid = useId();
  const [state, action, pending] = useActionState<ForgotState, FormData>(requestPasswordReset, undefined);

  if (state?.sent) {
    return (
      <>
        <div className="text-3xl">📬</div>
        <h1 className="mt-3 text-xl font-semibold">Check your email</h1>
        <p className="mt-2 text-sm text-neutral-600">
          If an account exists for <strong>{state.email}</strong>, we&apos;ve sent a link to reset your password. It&apos;s valid for
          60 minutes. Check your spam folder if you don&apos;t see it.
        </p>
        <Link href="/login" className="btn-secondary mt-6 w-full py-2.5">
          Back to log in
        </Link>
      </>
    );
  }

  return (
    <>
      <h1 className="text-xl font-semibold">Forgot your password?</h1>
      <p className="mt-1 text-sm text-neutral-500">Enter your email and we&apos;ll send you a link to set a new one.</p>
      <form action={action} className="mt-6 space-y-4">
        <div>
          <label htmlFor={`${uid}-email`} className="label">
            Email
          </label>
          <input id={`${uid}-email`} name="email" type="email" className="input" autoComplete="email" defaultValue={state?.email} required />
        </div>
        {state?.error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {state.error}
          </p>
        )}
        <button type="submit" className="btn-primary w-full py-2.5" disabled={pending}>
          {pending ? "Sending…" : "Send reset link"}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-neutral-500">
        Remembered it?{" "}
        <Link href="/login" className="font-medium text-neutral-900 underline underline-offset-2">
          Log in
        </Link>
      </p>
    </>
  );
}
