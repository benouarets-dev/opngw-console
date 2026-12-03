import Link from "next/link"

import { cn } from "@/lib/utils"

/** A detail page: the main column of cards and a rail on the right for summary and next steps. */
export function DetailLayout({
  rail,
  children,
}: {
  rail: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex min-w-0 flex-col gap-6">{children}</div>
      <aside className="flex min-w-0 flex-col gap-6">{rail}</aside>
    </div>
  )
}

export interface TocEntry {
  id: string
  label: React.ReactNode
  /** Red entry (danger zone). */
  danger?: boolean
}

/**
 * A long settings page (Cloudflare style): a stack of cards with a sticky table of contents on the
 * right that jumps to each card (`id`). The contents hide below `xl`.
 */
export function TocLayout({
  toc,
  label,
  children,
}: {
  toc: TocEntry[]
  /** Accessible name of the contents. */
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_13rem]">
      <div className="flex min-w-0 flex-col gap-6">{children}</div>
      <nav
        aria-label={label}
        className="sticky top-20 hidden flex-col gap-0.5 border-l text-sm xl:flex"
      >
        {toc.map((entry) => (
          <Link
            key={entry.id}
            href={`#${entry.id}`}
            className={cn(
              "-ml-px border-l border-transparent py-1 pl-4 text-muted-foreground transition-colors hover:border-foreground hover:text-foreground",
              entry.danger && "text-destructive hover:text-destructive"
            )}
          >
            {entry.label}
          </Link>
        ))}
      </nav>
    </div>
  )
}
