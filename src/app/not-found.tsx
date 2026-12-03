import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-5 py-24 text-center">
      <div className="text-5xl">🔍</div>
      <h1 className="mt-5 text-2xl font-semibold">Page not found</h1>
      <p className="mt-2 text-neutral-500">This form doesn&apos;t exist, isn&apos;t published yet, or was deleted.</p>
      <Link href="/" className="btn-secondary mt-8">
        Go home
      </Link>
    </main>
  );
}
