import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { getCurrentUser } from "@/lib/session";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          <Suspense fallback={<GuestNav />}>
            <AuthNav />
          </Suspense>
        </nav>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center px-5 pt-16 pb-24 text-center sm:pt-24">
        <span className="mb-6 rounded-full border border-neutral-200 px-3 py-1 text-xs font-medium text-neutral-600">
          Free · No code · Shareable link
        </span>
        <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-balance sm:text-6xl">
          Forms as simple as writing a doc
        </h1>
        <p className="mt-5 max-w-xl text-lg text-pretty text-neutral-600">
          Type your questions, press <kbd className="rounded border border-neutral-300 px-1.5 font-mono text-sm">/</kbd> to
          add a field, publish, and share the link. Responses land in a table you can export.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/signup" className="btn-primary px-5 py-2.5 text-[15px]">
            Create a free form
          </Link>
          <Link href="/login" className="btn-secondary px-5 py-2.5 text-[15px]">
            Log in
          </Link>
        </div>

        <div className="mt-20 grid w-full gap-4 text-left sm:grid-cols-3">
          {[
            ["✍️  Doc-style editor", "No drag-and-drop canvas. Click, type, and use the / menu to insert any of 12 field types."],
            ["🔗  Publish in one click", "Every form gets a short public link. Respondents don't need an account."],
            ["📊  Responses & CSV", "See every submission in a table, delete spam, and export to CSV for Excel or Sheets."],
          ].map(([title, body]) => (
            <div key={title} className="rounded-xl border border-neutral-200 p-5">
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm text-neutral-600">{body}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

function GuestNav() {
  return (
    <>
      <Link href="/login" className="btn-ghost">
        Log in
      </Link>
      <Link href="/signup" className="btn-primary">
        Sign up
      </Link>
    </>
  );
}

async function AuthNav() {
  const user = await getCurrentUser();
  if (!user) return <GuestNav />;
  return (
    <Link href="/dashboard" className="btn-primary">
      Go to dashboard
    </Link>
  );
}
