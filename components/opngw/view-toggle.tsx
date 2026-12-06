import { LayoutGridIcon, ListIcon } from "lucide-react"

import { cn } from "@/lib/utils"

export type View = "grid" | "list"

export const VIEW_TOGGLE_LABELS: Record<View, string> = {
  grid: "Grid",
  list: "List",
}

/** Grid or list for a resource list (`?view=`), next to the search like on Vercel. */
export function ViewToggle({
  view,
  href,
  labels = VIEW_TOGGLE_LABELS,
  label = "View",
  linkAs: LinkAs = "a",
  className,
}: {
  /** The current view. */
  view: View
  /** The URL of a view, keeping the other parameters. */
  href: (view: View) => string
  /** The accessible names of the two options. */
  labels?: Record<View, string>
  /** The accessible name of the group. */
  label?: string
  /** A framework link (e.g. Next.js `Link`); defaults to `<a>`. */
  linkAs?: React.ElementType
  /** Classes of the group. */
  className?: string
}) {
  const option = (value: View, Icon: typeof ListIcon) => (
    <LinkAs
      href={href(value)}
      aria-label={labels[value]}
      title={labels[value]}
      aria-current={view === value ? "true" : undefined}
      className={cn(
        "flex size-8 items-center justify-center rounded-[5px] text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 [&_svg]:size-4",
        view === value && "bg-accent text-foreground"
      )}
    >
      <Icon />
    </LinkAs>
  )
  return (
    <div
      role="group"
      aria-label={label}
      // 32px options inside the 36px toolbar height: touch targets stay at least 32px.
      className={cn(
        "flex h-9 shrink-0 items-center gap-px rounded-md border bg-background p-px shadow-xs dark:bg-input/30",
        className
      )}
    >
      {option("grid", LayoutGridIcon)}
      {option("list", ListIcon)}
    </div>
  )
}
