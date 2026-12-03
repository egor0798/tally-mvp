"use client";

import Link from "next/link";
import { use, useActionState, useId } from "react";
import { login, signup, type AuthState } from "@/app/actions/auth";
import { GoogleButton } from "@/components/google-button";

const GOOGLE_ERRORS: Record<string, string> = {
  google_cancelled: "Google sign-in was cancelled.",
  google_failed: "Google sign-in didn't work. Please try again.",
  google_unavailable: "Google sign-in isn't configured on this server.",
};

type Props = {
  mode: "login" | "signup";
  googleEnabled: boolean;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export function AuthForm({ mode, googleEnabled, searchParams }: Props) {
  // Unique ids: Next keeps previously visited pages mounted (hidden), so fixed ids like "email" would collide.
  const uid = useId();
  const sp = use(searchParams);
  const next = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : undefined;
  const urlError = typeof sp.error === "string" ? GOOGLE_ERRORS[sp.error] : undefined;

  const [state, action, pending] = useActionState<AuthState, FormData>(mode === "login" ? login : signup, undefined);
  const isSignup = mode === "signup";
  const error = state?.error ?? urlError;
  const switchHref = (isSignup ? "/login" : "/signup") + (next ? `?next=${encodeURIComponent(next)}` : "");

  return (
    <>
      <h1 className="text-xl font-semibold">{isSignup ? "Create your account" : "Welcome back"}</h1>
      <p className="mt-1 text-sm text-neutral-500">
        {next?.startsWith("/f/")
          ? "Sign in to fill in this form."
          : isSignup
            ? "Start building forms in seconds."
            : "Log in to manage your forms."}
      </p>

      {googleEnabled && (
        <>
          <div className="mt-6">
            <GoogleButton next={next} />
          </div>
          <div className="my-5 flex items-center gap-3 text-xs text-neutral-400">
            <span className="h-px flex-1 bg-neutral-200" />
            or
            <span className="h-px flex-1 bg-neutral-200" />
          </div>
        </>
      )}

      <form action={action} className={`${googleEnabled ? "" : "mt-6"} space-y-4`}>
        {next && <input type="hidden" name="next" value={next} />}
        {isSignup && (
          <div>
            <label htmlFor={`${uid}-name`} className="label">
              Name
            </label>
            <input id={`${uid}-name`} name="name" className="input" autoComplete="name" defaultValue={state?.values?.name} required />
          </div>
        )}
        <div>
          <label htmlFor={`${uid}-email`} className="label">
            Email
          </label>
          <input
            id={`${uid}-email`}
            name="email"
            type="email"
            className="input"
            autoComplete="email"
            defaultValue={state?.values?.email}
            required
          />
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <label htmlFor={`${uid}-password`} className="label">
              Password
            </label>
            {!isSignup && (
              <Link href="/forgot-password" className="text-xs text-neutral-500 hover:text-neutral-900 hover:underline">
                Forgot password?
              </Link>
            )}
          </div>
          <input
            id={`${uid}-password`}
            name="password"
            type="password"
            className="input"
            autoComplete={isSignup ? "new-password" : "current-password"}
            minLength={isSignup ? 8 : undefined}
            required
          />
          {isSignup && <p className="mt-1 text-xs text-neutral-500">At least 8 characters.</p>}
        </div>

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <button type="submit" className="btn-primary w-full py-2.5" disabled={pending}>
          {pending ? "Please wait…" : isSignup ? "Create account" : "Log in"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-neutral-500">
        {isSignup ? "Already have an account? " : "New here? "}
        <Link href={switchHref} className="font-medium text-neutral-900 underline underline-offset-2">
          {isSignup ? "Log in" : "Create an account"}
        </Link>
      </p>
    </>
  );
}
