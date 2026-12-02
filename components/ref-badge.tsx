import Link from "next/link"

import { cn } from "@/lib/utils"

/** A reference to another resource as a clickable badge (e.g. the pool of a route). */
export function RefBadge({
  href,
  children,
  mono,
}: {
  href: string
  children: React.ReactNode
  /** Addresses and prefixes in a monospace font. */
  mono?: boolean
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex max-w-full items-center truncate rounded-md border bg-muted/50 px-1.5 py-0.5 text-xs font-medium text-foreground transition-colors hover:border-kumo-brand hover:bg-muted hover:text-kumo-link",
        mono && "font-mono"
      )}
    >
      {children}
    </Link>
  )
}

/** Several references in one cell. */
export function RefList({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap gap-1">{children}</div>
}
