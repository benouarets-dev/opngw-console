"use client"

import { SearchIcon } from "lucide-react"
import * as React from "react"

import { ShortcutHint } from "@/components/opngw/shortcut-hint"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { cn } from "@/lib/utils"

/** A destination of the quick search. */
export type SearchItem = {
  title: string
  href: string
  /** The group heading. */
  section: string
  /** Further words that should find the item (synonyms, ids). */
  keywords?: string[]
  /** A small icon left of the title. */
  icon?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>
}

export interface SearchCommandLabels {
  /** Placeholder of the input; also the button text. */
  placeholder: string
  /** When nothing matches. */
  empty: string
  /** The dialog's accessible title. */
  title: string
  /** The dialog's accessible description. */
  description: string
}

export const SEARCH_COMMAND_LABELS: SearchCommandLabels = {
  placeholder: "Quick search…",
  empty: "Nothing found.",
  title: "Quick search",
  description: "Type to find a page, then press Enter to open it.",
}

/**
 * The quick search: a command dialog opened with ⌘K / Ctrl+K to jump to pages, grouped by
 * section; arrow keys move, Enter opens, Escape closes and focus returns to where it was.
 * `trigger` adds a visible opener (a search field look-alike, or an icon button for narrow top
 * bars and touch devices, which have no shortcut). `onNavigate` takes the router (e.g.
 * `router.push`); by default the page is loaded. Open state can be controlled.
 */
export function SearchCommand({
  items,
  onNavigate,
  placeholder,
  empty,
  trigger = "none",
  shortcut = true,
  open: openProp,
  onOpenChange,
  labels: custom,
  className,
}: {
  /** The destinations. */
  items: SearchItem[]
  /** Navigates to a chosen item; defaults to `location.assign`. */
  onNavigate?: (href: string) => void
  /** @deprecated Use `labels.placeholder`. */
  placeholder?: string
  /** @deprecated Use `labels.empty`. */
  empty?: string
  /** A visible opener: `button` (a search field look-alike) or `icon`. */
  trigger?: "none" | "button" | "icon"
  /** Listen for ⌘K / Ctrl+K on the whole page. */
  shortcut?: boolean
  /** Controlled open state. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Texts; see `SEARCH_COMMAND_LABELS`. */
  labels?: Partial<SearchCommandLabels>
  /** Classes of the trigger. */
  className?: string
}) {
  const labels = {
    ...SEARCH_COMMAND_LABELS,
    ...(placeholder ? { placeholder } : null),
    ...(empty ? { empty } : null),
    ...custom,
  }
  const [openState, setOpenState] = React.useState(false)
  const open = openProp ?? openState
  const setOpen = (next: boolean) => {
    setOpenState(next)
    onOpenChange?.(next)
  }
  // ⌘K / Ctrl+K while the hidden marker is mounted: a ref callback with cleanup (no effect). It
  // is a new function on every render, so it re-attaches with the current `open`.
  const listen = (node: HTMLSpanElement | null) => {
    if (!node || !shortcut) return
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setOpen(!open)
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }

  const sections = [...new Set(items.map((i) => i.section))]
  return (
    <>
      <span ref={listen} hidden />
      {trigger === "button" && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
          className={cn(
            "w-full max-w-64 justify-start gap-2 font-normal text-muted-foreground",
            className
          )}
        >
          <SearchIcon data-icon="inline-start" />
          <span className="flex-1 truncate text-left">
            {labels.placeholder}
          </span>
          <ShortcutHint
            keys="mod+k"
            size="sm"
            className="pointer-events-none max-sm:hidden"
          />
        </Button>
      )}
      {trigger === "icon" && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={labels.title}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
          className={className}
        >
          <SearchIcon />
        </Button>
      )}
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title={labels.title}
        description={labels.description}
      >
        <Command>
          <CommandInput placeholder={labels.placeholder} />
          <CommandList>
            <CommandEmpty>{labels.empty}</CommandEmpty>
            {sections.map((section) => (
              <CommandGroup key={section} heading={section}>
                {items
                  .filter((i) => i.section === section)
                  .map((item) => {
                    const Icon = item.icon
                    return (
                      <CommandItem
                        key={item.href}
                        value={`${item.title} ${item.section} ${item.href}`}
                        keywords={item.keywords}
                        onSelect={() => {
                          setOpen(false)
                          if (onNavigate) onNavigate(item.href)
                          else window.location.assign(item.href)
                        }}
                      >
                        {Icon && <Icon aria-hidden />}
                        {item.title}
                      </CommandItem>
                    )
                  })}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  )
}
