import { CheckIcon, ListFilterIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

export interface FilterGroup {
  /** "Filter by", "Sort by", "Preferences". */
  label: string
  items: {
    /** The option's text. */
    label: React.ReactNode
    /** The URL with this option applied (the other parameters kept). */
    href: string
    /** The option is applied (a check mark, `aria-current`). */
    checked?: boolean
    /** A leading icon (`size-4`). */
    icon?: React.ReactNode
  }[]
}

/**
 * The filter button of a list toolbar (Vercel style): a menu of option groups whose state is the
 * URL; the chosen options carry a check mark and the button shows that a filter is set.
 * `linkAs` takes a framework link (e.g. Next.js `Link`); it defaults to `<a>`.
 */
export function FilterMenu({
  label = "Filter and sort",
  groups,
  active,
  linkAs: LinkAs = "a",
  className,
}: {
  /** Accessible name of the button. */
  label?: string
  /** The option groups, in order (filters first, then sorting). */
  groups: FilterGroup[]
  /** Whether a non-default option is chosen. */
  active?: boolean
  /** A framework link (e.g. Next.js `Link`); defaults to `<a>`. */
  linkAs?: React.ElementType
  /** Classes of the button. */
  className?: string
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            aria-label={label}
            title={label}
            className={cn(
              "relative size-9 shrink-0",
              active && "text-foreground",
              className
            )}
          />
        }
      >
        <ListFilterIcon aria-hidden />
        {active && (
          <span
            aria-hidden
            className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary"
          />
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="max-h-(--available-height) min-w-56"
      >
        {groups.map((group, index) => (
          <DropdownMenuGroup key={group.label}>
            {index > 0 && <DropdownMenuSeparator />}
            <DropdownMenuLabel className="text-xs text-muted-foreground">
              {group.label}
            </DropdownMenuLabel>
            {group.items.map((item, i) => (
              <DropdownMenuItem
                key={i}
                render={
                  <LinkAs
                    href={item.href}
                    aria-current={item.checked ? "true" : undefined}
                  />
                }
              >
                {item.icon}
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.checked && (
                  <CheckIcon aria-hidden className="ml-auto size-4" />
                )}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
