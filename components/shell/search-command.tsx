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
import { Button } from "@/components/ui/button"
import { useI18n } from "@/lib/i18n/client"

/** A destination of the quick search. */
export type SearchItem = { title: string; href: string; section: string }

/** "Find" in the top bar: a command dialog (also `F` or ⌘K / Ctrl+K) to jump to pages and tenants. */
export function SearchCommand({ items }: { items: SearchItem[] }) {
  const { t } = useI18n()
  const router = useRouter()
  const [open, setOpen] = React.useState(false)

  const shortcut = React.useCallback((node: HTMLButtonElement | null) => {
    if (!node) return
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing =
        !!target &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
      const commandK =
        (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k"
      const f =
        event.key === "f" &&
        !typing &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      if (commandK || f) {
        event.preventDefault()
        setOpen((o) => (commandK ? !o : true))
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [])

  const sections = [...new Set(items.map((i) => i.section))]
  return (
    <>
      <Button
        ref={shortcut}
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        aria-label={t("search.find")}
        className="w-8 justify-start gap-2 px-2 text-muted-foreground sm:w-52"
      >
        <SearchIcon />
        <span className="hidden flex-1 text-left sm:inline">
          {t("search.find")}…
        </span>
        <Kbd className="hidden sm:inline-flex">F</Kbd>
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title={t("search.placeholder")}
        description={t("search.placeholder")}
      >
        <Command>
          <CommandInput placeholder={t("search.placeholder")} />
          <CommandList>
            <CommandEmpty>{t("search.empty")}</CommandEmpty>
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
                        router.push(item.href)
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
