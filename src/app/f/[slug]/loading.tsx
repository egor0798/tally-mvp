export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-xl animate-pulse px-5 py-20">
      <div className="h-10 w-2/3 rounded-lg bg-neutral-100" />
      <div className="mt-4 h-4 w-1/2 rounded bg-neutral-100" />
      <div className="mt-12 space-y-8">
        {[0, 1, 2].map((i) => (
          <div key={i}>
            <div className="h-5 w-1/3 rounded bg-neutral-100" />
            <div className="mt-3 h-10 rounded-lg bg-neutral-100" />
          </div>
        ))}
      </div>
    </div>
  );
}
