export default function ApplicationSummaryLoading() {
  return (
    <div className="min-h-screen bg-[#f7f7f5] text-zinc-900 md:flex">
      <div className="hidden w-64 shrink-0 border-r border-zinc-200/80 bg-white/85 p-6 md:block">
        <div className="h-8 w-36 animate-pulse rounded-xl bg-zinc-200/80" />
        <div className="mt-8 space-y-2">
          <div className="h-9 w-full animate-pulse rounded-xl bg-zinc-100" />
          <div className="h-9 w-full animate-pulse rounded-xl bg-zinc-200/80" />
        </div>
      </div>

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8 lg:px-12 lg:py-10">
        <div className="mx-auto max-w-6xl">
          <div className="border-b border-zinc-200/80 pb-6">
            <div className="h-3.5 w-48 animate-pulse rounded bg-zinc-200/80" />
            <div className="mt-3 h-9 w-64 animate-pulse rounded-lg bg-zinc-200/80" />
            <div className="mt-2 h-4 w-80 max-w-full animate-pulse rounded bg-zinc-100" />
          </div>

          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-7">
              <div className="h-4 w-28 animate-pulse rounded bg-zinc-200/80" />
              <div className="h-20 animate-pulse rounded-2xl border border-zinc-200/80 bg-white p-5" />
              <div className="h-56 animate-pulse rounded-2xl border border-zinc-200/80 bg-white p-5" />
              <div className="h-16 animate-pulse rounded-2xl border border-zinc-200/80 bg-white p-5" />
            </div>

            <div className="space-y-3 lg:col-span-5">
              <div className="h-4 w-24 animate-pulse rounded bg-zinc-200/80" />
              <div className="h-72 animate-pulse rounded-3xl border border-zinc-200/80 bg-white p-5" />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}