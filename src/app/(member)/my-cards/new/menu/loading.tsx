/** Instant skeleton while a page in this area streams in (also the Suspense boundary Next needs for instant navigation). */
export default function AreaLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <div className="h-9 w-64 animate-pulse rounded-lg bg-muted" />
      <div className="h-64 animate-pulse rounded-2xl bg-muted" />
    </div>
  );
}
