export default function SearchLoading() {
  return (
    <div className="pt-16 min-h-screen animate-pulse" aria-hidden="true">
      <div className="site-container py-4">
        <div className="h-12 bg-bg-secondary rounded-sm mb-3" />
        <div className="flex gap-2 mb-4 overflow-hidden">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-10 w-20 bg-bg-secondary rounded-sm shrink-0" />
          ))}
        </div>
        <div data-frame-results="" className="grid grid-cols-2 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="aspect-[5/3] rounded-sm bg-bg-elevated" />
              <div className="h-3 w-1/3 bg-bg-secondary" />
              <div className="h-4 w-2/3 bg-bg-elevated" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
