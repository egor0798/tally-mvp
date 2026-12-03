import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { findResetTokenUser } from "@/lib/password-reset";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Reset password", robots: { index: false } };

export default function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  return (
    <Suspense fallback={<p className="text-sm text-neutral-500">Checking your link…</p>}>
      <ResetContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ResetContent({ searchParams }: Pick<PageProps<"/reset-password">, "searchParams">) {
  const { token } = await searchParams;
  const account = typeof token === "string" ? await findResetTokenUser(token) : null;

  if (!account) {
    return (
      <>
        <div className="text-3xl">⌛</div>
        <h1 className="mt-3 text-xl font-semibold">Link expired</h1>
        <p className="mt-2 text-sm text-neutral-600">
          This password reset link is invalid, has expired, or was already used.
        </p>
        <Link href="/forgot-password" className="btn-primary mt-6 w-full py-2.5">
          Request a new link
        </Link>
      </>
    );
  }

  return <ResetForm token={token as string} email={account.email} />;
}
