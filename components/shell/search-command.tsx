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

const noSubscribe = () => () => {}
const isMac = () =>
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)

/** A destination of the quick search. */
export type SearchItem = { title: string; href: string; section: string }

/** "Find" in the top bar: a command dialog (also ⌘K / Ctrl+K) to jump to pages and tenants. */
export function SearchCommand({ items }: { items: SearchItem[] }) {
  const { t } = useI18n()
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  // The platform is only known in the browser; the server renders the Ctrl hint.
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
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        aria-label={t("search.find")}
        className="w-8 justify-start gap-2 border border-border bg-transparent px-2 text-muted-foreground hover:bg-transparent hover:text-foreground sm:w-52 dark:bg-transparent dark:hover:bg-transparent"
      >
        <SearchIcon />
        <span className="hidden flex-1 text-left sm:inline">
          {t("search.find")}…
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
