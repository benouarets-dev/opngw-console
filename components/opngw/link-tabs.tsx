import { cn } from "@/lib/utils"

/**
 * Tabs of a page whose state is the URL (`?tab=` or sub-paths), in the style of the Vercel and
 * Supabase dashboards: a hairline across the full width, muted labels, the current tab in the
 * foreground with a 2px underline, optional counts; links, so a reload keeps the tab. `linkAs`
 * takes a framework link (e.g. Next.js `Link` with `scroll={false}`); it defaults to `<a>`.
 */
export function LinkTabs({
  value,
  tabs,
  label,
  linkAs: LinkAs = "a",
  className,
}: {
  value: string
  tabs: {
    value: string
    label: React.ReactNode
    href: string
    badge?: number
  }[]
  /** Accessible name of the tab list. */
  label?: string
  linkAs?: React.ElementType
  className?: string
}) {
  return (
    <nav
      aria-label={label}
      className={cn(
        "-mt-2 flex w-full [scrollbar-width:none] gap-0.5 overflow-x-auto overflow-y-hidden border-b [&::-webkit-scrollbar]:hidden",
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
              "group relative flex shrink-0 items-center pt-1 pb-2 text-sm whitespace-nowrap outline-none",
              "after:absolute after:inset-x-1 after:-bottom-px after:h-0.5 after:rounded-full",
              active && "after:bg-foreground"
            )}
          >
            <span
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-muted-foreground transition-colors group-hover:bg-muted group-hover:text-foreground group-focus-visible:ring-[3px] group-focus-visible:ring-ring/50",
                active && "text-foreground"
              )}
            >
              {tab.label}
              {tab.badge !== undefined && tab.badge > 0 && (
                <span className="rounded-full bg-muted px-1.5 py-px text-xs font-medium text-muted-foreground tabular-nums group-hover:bg-background">
                  {tab.badge}
                </span>
              )}
            </span>
          </LinkAs>
        )
      })}
    </nav>
  )
}
