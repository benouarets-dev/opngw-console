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

const noSubscribe = () => () => {}
const isMac = () =>
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)

/** "Quick search" in the top bar: a command dialog (also ⌘K / Ctrl+K) to jump to pages and tenants. */
export function SearchCommand({ items }: { items: SearchItem[] }) {
  const { t } = useI18n()
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const mac = React.useSyncExternalStore(noSubscribe, isMac, () => false)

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

  const sections = [...new Set(items.map((i) => i.section))]
  return (
    <>
      <Button
        ref={shortcut}
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="w-9 justify-start gap-2 px-2 text-muted-foreground sm:w-56"
        aria-label={t("search.placeholder")}
      >
        <SearchIcon />
        <span className="hidden flex-1 text-left sm:inline">
          {t("search.placeholder")}
        </span>
        <Kbd className="hidden sm:inline-flex">{mac ? "⌘K" : "Ctrl K"}</Kbd>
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
