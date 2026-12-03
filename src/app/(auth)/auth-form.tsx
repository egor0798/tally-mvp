"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, signup, type AuthState } from "@/app/actions/auth";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(mode === "login" ? login : signup, undefined);
  const isSignup = mode === "signup";

  return (
    <>
      <h1 className="text-xl font-semibold">{isSignup ? "Create your account" : "Welcome back"}</h1>
      <p className="mt-1 text-sm text-neutral-500">
        {isSignup ? "Start building forms in seconds." : "Log in to manage your forms."}
      </p>

      <form action={action} className="mt-6 space-y-4">
        {isSignup && (
          <div>
            <label htmlFor="name" className="label">
              Name
            </label>
            <input id="name" name="name" className="input" autoComplete="name" defaultValue={state?.values?.name} required />
          </div>
        )}
        <div>
          <label htmlFor="email" className="label">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            className="input"
            autoComplete="email"
            defaultValue={state?.values?.email}
            required
          />
        </div>
        <div>
          <label htmlFor="password" className="label">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            className="input"
            autoComplete={isSignup ? "new-password" : "current-password"}
            minLength={isSignup ? 8 : undefined}
            required
          />
          {isSignup && <p className="mt-1 text-xs text-neutral-500">At least 8 characters.</p>}
        </div>

        {state?.error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {state.error}
          </p>
        )}

        <button type="submit" className="btn-primary w-full py-2.5" disabled={pending}>
          {pending ? "Please wait…" : isSignup ? "Create account" : "Log in"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-neutral-500">
        {isSignup ? "Already have an account? " : "New here? "}
        <Link href={isSignup ? "/login" : "/signup"} className="font-medium text-neutral-900 underline underline-offset-2">
          {isSignup ? "Log in" : "Create an account"}
        </Link>
      </p>
    </>
  );
}
