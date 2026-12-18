export default function AdminLoading() {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <span className="sr-only">Loading…</span>
      <div className="h-10 w-64 animate-pulse rounded-xl bg-tint" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-tint" />)}
      </div>
      <div className="h-64 animate-pulse rounded-2xl bg-tint" />
    </div>
  );
}
