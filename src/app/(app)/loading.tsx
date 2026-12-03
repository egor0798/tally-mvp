export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-6xl animate-pulse px-5 py-10">
      <div className="h-8 w-48 rounded-lg bg-neutral-100" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-36 rounded-xl bg-neutral-100" />
        ))}
      </div>
    </div>
  );
}
