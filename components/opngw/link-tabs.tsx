import { cn } from "@/lib/utils"

/**
 * Tabs of a page whose state is the URL (`?tab=` or sub-paths), in the look of `UnderlineTabs`:
 * a hairline across the full width, muted labels, the current tab in the foreground with a 2px
 * primary underline, optional count pills; links, so a reload keeps the tab. `linkAs`
 * takes a framework link (e.g. Next.js `Link` with `scroll={false}`); it defaults to `<a>`.
 */
export function LinkTabs({
  value,
  tabs,
  label,
  linkAs: LinkAs = "a",
  className,
}: {
  /** The current tab's `value`. */
  value: string
  /** The tabs in order; the row scrolls sideways when they do not fit. */
  tabs: {
    value: string
    label: React.ReactNode
    /** The tab's URL (keeping the other parameters). */
    href: string
    /** A count pill after the label; hidden at 0. */
    badge?: number
  }[]
  /** Accessible name of the tab list. */
  label?: string
  /** A framework link (e.g. Next.js `Link`); defaults to `<a>`. */
  linkAs?: React.ElementType
  /** Classes of the outer element. */
  className?: string
}) {
  return (
    <nav
      aria-label={label}
      className={cn(
        // The hairline is an inset shadow, so the active underline paints over it inside the
        // scroll container instead of being clipped like a border would be.
        "-mt-2 flex w-full [scrollbar-width:none] gap-1 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_var(--color-border)] [&::-webkit-scrollbar]:hidden",
        className
      )}
    >
      {tabs.map((tab) => {
        const active = tab.value === value
        return (
          <LinkAs
            key={tab.value}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex h-9 shrink-0 items-center gap-1.5 border-b-2 px-3 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
              active
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {tab.label}
            {tab.badge !== undefined && tab.badge > 0 && (
              <span className="rounded-full bg-muted px-1.5 text-xs tabular-nums">
                {tab.badge}
              </span>
            )}
          </LinkAs>
        )
      })}
    </nav>
  )
}
