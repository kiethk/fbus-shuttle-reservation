export function StudentPageSkeleton({ title }: { title?: string }) {
  return (
    <div
      className="flex min-h-[100dvh] bg-[#F8FAFC] text-[#0F172A]"
      aria-busy="true"
      aria-label={title || "Đang tải trang"}
    >
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white p-4 md:flex md:flex-col md:justify-between">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2 py-1">
            <div className="fbus-skeleton h-10 w-10 rounded-xl" />
            <div className="space-y-1.5">
              <div className="fbus-skeleton h-4 w-24 rounded-md" />
              <div className="fbus-skeleton h-2.5 w-16 rounded-md" />
            </div>
          </div>
          <div className="space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="fbus-skeleton h-11 w-full rounded-xl" />
            ))}
          </div>
        </div>
        <div className="fbus-skeleton h-14 w-full rounded-2xl" />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6">
          <div className="space-y-1.5">
            <div className="fbus-skeleton h-3 w-28 rounded-md" />
            <div className="fbus-skeleton h-5 w-48 rounded-md" />
          </div>
          <div className="fbus-skeleton hidden h-9 w-40 rounded-full sm:block" />
        </div>
        <div className="mx-auto w-full max-w-6xl space-y-5 p-4 sm:p-6 lg:p-8">
          <div className="fbus-skeleton h-20 w-full rounded-2xl" />
          <div className="space-y-4">
            <div className="fbus-skeleton h-32 w-full rounded-2xl" />
            <div className="fbus-skeleton h-32 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function TripCardSkeleton() {
  return (
    <div className="fbus-card rounded-2xl p-5 sm:p-6">
      <div className="grid items-center gap-5 lg:grid-cols-12">
        <div className="space-y-2.5 lg:col-span-5">
          <div className="flex items-center gap-3">
            <div className="fbus-skeleton h-8 w-20 rounded-lg" />
            <div className="fbus-skeleton h-5 w-20 rounded-full" />
          </div>
          <div className="fbus-skeleton h-5 w-56 rounded-md" />
          <div className="fbus-skeleton h-3.5 w-44 rounded-md" />
        </div>
        <div className="space-y-2.5 lg:col-span-4">
          <div className="flex justify-between">
            <div className="fbus-skeleton h-3.5 w-24 rounded-md" />
            <div className="fbus-skeleton h-5 w-20 rounded-full" />
          </div>
          <div className="fbus-skeleton h-2 w-full rounded-full" />
          <div className="fbus-skeleton h-3 w-32 rounded-md" />
        </div>
        <div className="lg:col-span-3">
          <div className="fbus-skeleton h-11 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export function TicketCardSkeleton() {
  return (
    <div className="fbus-card rounded-2xl p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="fbus-skeleton h-5 w-24 rounded-full" />
            <div className="fbus-skeleton h-5 w-24 rounded-md" />
          </div>
          <div className="fbus-skeleton h-7 w-64 rounded-md" />
          <div className="fbus-skeleton h-3.5 w-40 rounded-md" />
        </div>
        <div className="flex gap-2">
          <div className="fbus-skeleton h-11 w-32 rounded-xl" />
          <div className="fbus-skeleton h-11 w-24 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
