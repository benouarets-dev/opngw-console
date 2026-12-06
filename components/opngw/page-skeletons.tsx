import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

/** The page layouts with a skeleton. */
export type PageSkeletonType =
  | "list"
  | "table"
  | "detail"
  | "dashboard"
  | "settings"
  | "form"
  | "cards"
  | "split"

/** The texts of the page skeletons. */
export interface PageSkeletonLabels {
  loading: string
}

export const PAGE_SKELETON_LABELS: PageSkeletonLabels = {
  loading: "Loading…",
}

/** Fixed widths so server and client agree and lines look natural. */
const W = ["w-2/3", "w-1/2", "w-3/4", "w-2/5", "w-3/5", "w-1/3"]

function HeaderSkeleton({ tabs = false }: { tabs?: boolean }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-full max-w-md" />
        </div>
        <div className="hidden gap-2 sm:flex">
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-8 w-28" />
        </div>
      </div>
      {tabs && (
        <div className="flex gap-4 border-b pb-2">
          {[16, 20, 14, 18].map((w, i) => (
            <Skeleton key={i} className="h-4" style={{ width: `${w * 4}px` }} />
          ))}
        </div>
      )}
    </div>
  )
}

function Rows({ count }: { count: number }) {
  return (
    <div className="divide-y rounded-xl border">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-center gap-3 p-4">
          <Skeleton className="size-8 rounded-lg" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className={cn("h-4", W[i % W.length])} />
            <Skeleton className={cn("h-3", W[(i + 3) % W.length])} />
          </div>
          <Skeleton className="hidden h-5 w-16 rounded-full sm:block" />
        </div>
      ))}
    </div>
  )
}

function TableRows({ count }: { count: number }) {
  return (
    <div className="overflow-hidden rounded-xl border">
      <div className="flex gap-4 border-b bg-muted/40 px-4 py-3">
        {[1, 2, 1, 1].map((f, i) => (
          <Skeleton key={i} className="h-3" style={{ flex: f }} />
        ))}
      </div>
      {Array.from({ length: count }, (_, r) => (
        <div key={r} className="flex gap-4 border-b px-4 py-3.5 last:border-0">
          {[1, 2, 1, 1].map((f, c) => (
            <div key={c} style={{ flex: f }}>
              <Skeleton className={cn("h-4", W[(r + c) % W.length])} />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

function Fields({ count }: { count: number }) {
  return (
    <div className="flex flex-col gap-5">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-9 w-full" />
          {i % 2 === 0 && <Skeleton className="h-3 w-2/3" />}
        </div>
      ))}
    </div>
  )
}

/**
 * Loading placeholders in the shape of the main page types, so the layout does not jump when the
 * data arrives: `list` (rows with avatars), `table`, `detail` (header, facts and a side panel),
 * `dashboard` (KPI tiles and chart cards), `settings` (section nav and forms), `form`, `cards`
 * (a grid) and `split` (master list and detail). The wrapper is a polite `role="status"` with a
 * hidden "Loading…"; `rows` sets the repeat count; `header={false}` drops the page header.
 */
export function PageSkeleton({
  type,
  rows = 6,
  header = true,
  labels: custom,
  className,
}: {
  /** The page layout to imitate. */
  type: PageSkeletonType
  /** How many rows, cards or fields repeat. */
  rows?: number
  /** Include the page header (title, description, actions). */
  header?: boolean
  /** Texts; see `PAGE_SKELETON_LABELS`. */
  labels?: Partial<PageSkeletonLabels>
  className?: string
}) {
  const labels = { ...PAGE_SKELETON_LABELS, ...custom }
  let body: React.ReactNode
  switch (type) {
    case "list":
      body = (
        <>
          <div className="flex gap-2">
            <Skeleton className="h-9 flex-1 sm:max-w-xs" />
            <Skeleton className="h-9 w-24" />
          </div>
          <Rows count={rows} />
        </>
      )
      break
    case "table":
      body = (
        <>
          <div className="flex justify-between gap-2">
            <Skeleton className="h-9 w-full max-w-xs" />
            <Skeleton className="h-9 w-28" />
          </div>
          <TableRows count={rows} />
          <div className="flex justify-end gap-2">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-8 w-20" />
          </div>
        </>
      )
      break
    case "detail":
      body = (
        <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
          <div className="flex flex-col gap-6">
            <div className="grid grid-cols-2 gap-4 rounded-xl border p-4 sm:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="flex flex-col gap-1.5">
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className={cn("h-4", W[i % W.length])} />
                </div>
              ))}
            </div>
            <Skeleton className="h-64 w-full rounded-xl" />
          </div>
          <div className="flex flex-col gap-3 rounded-xl border p-4">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className={cn("h-4", W[i % W.length])} />
            ))}
          </div>
        </div>
      )
      break
    case "dashboard":
      body = (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <div
                key={i}
                className="flex flex-col gap-2 rounded-xl border p-4"
              >
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-7 w-24" />
                <Skeleton className="h-3 w-14" />
              </div>
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="flex flex-col gap-3 rounded-xl border p-4 lg:col-span-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-56 w-full" />
            </div>
            <div className="flex flex-col gap-3 rounded-xl border p-4">
              <Skeleton className="h-4 w-24" />
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className={cn("h-5", W[i % W.length])} />
              ))}
            </div>
          </div>
        </>
      )
      break
    case "settings":
      body = (
        <div className="grid gap-8 md:grid-cols-[12rem_1fr]">
          <div className="hidden flex-col gap-2 md:flex">
            {Array.from({ length: 7 }, (_, i) => (
              <Skeleton
                key={i}
                className={cn("h-7", i === 0 ? "w-full" : W[i % W.length])}
              />
            ))}
          </div>
          <div className="flex flex-col gap-6">
            {[0, 1].map((s) => (
              <div
                key={s}
                className="flex flex-col gap-4 rounded-xl border p-5"
              >
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-3 w-2/3" />
                <Fields count={2} />
              </div>
            ))}
          </div>
        </div>
      )
      break
    case "form":
      body = (
        <div className="flex max-w-xl flex-col gap-6">
          <Fields count={Math.min(rows, 6)} />
          <div className="flex justify-end gap-2 border-t pt-4">
            <Skeleton className="h-9 w-20" />
            <Skeleton className="h-9 w-28" />
          </div>
        </div>
      )
      break
    case "cards":
      body = (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="flex flex-col gap-3 rounded-xl border p-4">
              <div className="flex items-center gap-2">
                <Skeleton className="size-8 rounded-lg" />
                <Skeleton className={cn("h-4", W[i % W.length])} />
              </div>
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-4/5" />
              <Skeleton className="mt-2 h-5 w-20 rounded-full" />
            </div>
          ))}
        </div>
      )
      break
    case "split":
      body = (
        <div className="grid min-h-96 overflow-hidden rounded-xl border md:grid-cols-[18rem_1fr]">
          <div className="flex flex-col gap-3 border-r p-3">
            <Skeleton className="h-8 w-full" />
            {Array.from({ length: rows }, (_, i) => (
              <div key={i} className="flex flex-col gap-1.5 rounded-md p-2">
                <Skeleton className={cn("h-4", W[i % W.length])} />
                <Skeleton className={cn("h-3", W[(i + 2) % W.length])} />
              </div>
            ))}
          </div>
          <div className="hidden flex-col gap-4 p-6 md:flex">
            <Skeleton className="h-6 w-1/2" />
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-5/6" />
          </div>
        </div>
      )
      break
  }
  return (
    <div
      data-slot="page-skeleton"
      data-type={type}
      role="status"
      aria-busy="true"
      className={cn("flex flex-col gap-6", className)}
    >
      <span className="sr-only">{labels.loading}</span>
      {header && (
        <HeaderSkeleton tabs={type === "detail" || type === "settings"} />
      )}
      {body}
    </div>
  )
}
