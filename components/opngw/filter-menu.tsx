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
    label: React.ReactNode
    /** The URL with this option applied (the other parameters kept). */
    href: string
    checked?: boolean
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
}: {
  /** Accessible name of the button. */
  label?: string
  groups: FilterGroup[]
  /** Whether a non-default option is chosen. */
  active?: boolean
  linkAs?: React.ElementType
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            aria-label={label}
            className={cn(
              "relative size-9 shrink-0",
              active && "text-foreground"
            )}
          />
        }
      >
        <ListFilterIcon />
        {active && (
          <span
            aria-hidden
            className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary"
          />
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        {groups.map((group, index) => (
          <DropdownMenuGroup key={group.label}>
            {index > 0 && <DropdownMenuSeparator />}
            <DropdownMenuLabel className="text-xs text-muted-foreground">
              {group.label}
            </DropdownMenuLabel>
            {group.items.map((item, i) => (
              <DropdownMenuItem key={i} render={<LinkAs href={item.href} />}>
                {item.icon}
                {item.label}
                {item.checked && <CheckIcon className="ml-auto" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
