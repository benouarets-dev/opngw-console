import { LayoutGridIcon, ListIcon } from "lucide-react"
import Link from "next/link"

import { cn } from "@/lib/utils"

export type View = "grid" | "list"

/** Grid or list for a resource list (`?view=`), next to the search like on Vercel. */
export function ViewToggle({
  view,
  href,
  labels,
}: {
  view: View
  /** The URL of a view, keeping the other parameters. */
  href: (view: View) => string
  labels: Record<View, string>
}) {
  const option = (value: View, Icon: typeof ListIcon) => (
    <Link
      href={href(value)}
      scroll={false}
      aria-label={labels[value]}
      aria-current={view === value ? "true" : undefined}
      className={cn(
        "flex size-7 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:text-foreground [&_svg]:size-4",
        view === value && "bg-accent text-foreground"
      )}
    >
      <Icon />
    </Link>
  )
  return (
    <div className="flex h-9 items-center gap-0.5 rounded-md border bg-background p-0.5 shadow-xs">
      {option("grid", LayoutGridIcon)}
      {option("list", ListIcon)}
    </div>
  )
}
