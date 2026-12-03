"use client"

import { SearchIcon } from "lucide-react"
import { useRouter } from "next/navigation"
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
import { Kbd } from "@/components/ui/kbd"
import { useI18n } from "@/lib/i18n/client"

/** A destination in the quick search. */
export type SearchItem = { title: string; href: string; section: string }
type Group = { label: string; items: SearchItem[] }

const noSubscribe = () => () => {}
const isMac = () =>
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)

/**
 * "Quick search" field in the sidebar: opens the shadcn/ui command dialog (also with ⌘K / Ctrl+K)
 * to jump to pages and tenants.
 */
export function CommandSearch({ items }: { items: SearchItem[] }) {
  const { t } = useI18n()
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  // The platform is only known in the browser; the server renders the Ctrl hint.
  const mac = React.useSyncExternalStore(noSubscribe, isMac, () => false)

  // Global shortcut, attached while the button is mounted (ref callback with cleanup).
  const shortcut = React.useCallback((node: HTMLButtonElement | null) => {
    if (!node) return
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setOpen((o) => !o)
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [])

  const groups = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    const matches = items.filter(
      (i) =>
        !q ||
        i.title.toLowerCase().includes(q) ||
        i.section.toLowerCase().includes(q)
    )
    const bySection = new Map<string, SearchItem[]>()
    for (const item of matches) {
      bySection.set(item.section, [
        ...(bySection.get(item.section) ?? []),
        item,
      ])
    }
    return [...bySection].map(([label, list]): Group => ({
      label,
      items: list,
    }))
  }, [items, query])

  const go = (item: SearchItem, newTab = false) => {
    setOpen(false)
    setQuery("")
    if (newTab) window.open(item.href, "_blank", "noopener")
    else router.push(item.href)
  }

  return (
    <>
      <button
        ref={shortcut}
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-md border bg-background px-3 text-sm text-muted-foreground shadow-xs transition-colors group-data-[collapsible=icon]:hidden hover:bg-accent hover:text-foreground"
      >
        <SearchIcon className="size-4" />
        <span className="flex-1 text-left">{t("search.placeholder")}</span>
        <Kbd>{mac ? "⌘K" : "Ctrl K"}</Kbd>
      </button>
      <CommandDialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o)
          if (!o) setQuery("")
        }}
        title={t("search.placeholder")}
        description={t("search.placeholder")}
      >
        <Command shouldFilter={false}>
          <CommandInput
            placeholder={t("search.placeholder")}
            value={query}
            onValueChange={setQuery}
          />
          <CommandList>
            <CommandEmpty>{t("search.empty")}</CommandEmpty>
            {groups.map((group) => (
              <CommandGroup key={group.label} heading={group.label}>
                {group.items.map((item) => (
                  <CommandItem
                    key={item.href}
                    value={item.href}
                    onSelect={() => go(item)}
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
