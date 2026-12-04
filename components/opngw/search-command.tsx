"use client"

import * as React from "react"

import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"

/** A destination of the quick search. */
export type SearchItem = { title: string; href: string; section: string }

/**
 * The quick search: a command dialog opened with ⌘K / Ctrl+K (there is no button; the shortcut is
 * listed by the shortcuts dialog) to jump to pages, grouped by section. `onNavigate` takes the
 * router (e.g. `router.push`); by default the page is loaded.
 */
export function SearchCommand({
  items,
  onNavigate,
  placeholder = "Quick search…",
  empty = "Nothing found.",
}: {
  items: SearchItem[]
  onNavigate?: (href: string) => void
  placeholder?: string
  empty?: string
}) {
  const [open, setOpen] = React.useState(false)

  // ⌘K / Ctrl+K while the hidden marker is mounted: a plain ref callback with cleanup (no
  // effect, no manual memoization).
  const shortcut = (node: HTMLSpanElement | null) => {
    if (!node) return
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setOpen((o) => !o)
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }

  const sections = [...new Set(items.map((i) => i.section))]
  return (
    <>
      <span ref={shortcut} hidden />
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title={placeholder}
        description={placeholder}
      >
        <Command>
          <CommandInput placeholder={placeholder} />
          <CommandList>
            <CommandEmpty>{empty}</CommandEmpty>
            {sections.map((section) => (
              <CommandGroup key={section} heading={section}>
                {items
                  .filter((i) => i.section === section)
                  .map((item) => (
                    <CommandItem
                      key={item.href}
                      value={`${item.title} ${item.section}`}
                      onSelect={() => {
                        setOpen(false)
                        if (onNavigate) onNavigate(item.href)
                        else window.location.assign(item.href)
                      }}
                    >
                      {item.title}
                    </CommandItem>
                  ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  )
}
