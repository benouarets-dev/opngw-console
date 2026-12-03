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
import { SidebarMenuButton } from "@/components/ui/sidebar"
import { useI18n } from "@/lib/i18n/client"

/** A destination of the quick search. */
export type SearchItem = { title: string; href: string; section: string }

const noSubscribe = () => () => {}
const isMac = () =>
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)

/** "Quick search" in the sidebar: a command dialog (also ⌘K / Ctrl+K) to jump to pages and tenants. */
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
      <SidebarMenuButton
        ref={shortcut}
        variant="outline"
        tooltip={t("search.placeholder")}
        onClick={() => setOpen(true)}
        className="text-muted-foreground"
      >
        <SearchIcon />
        <span className="flex-1">{t("search.placeholder")}</span>
        <Kbd className="group-data-[collapsible=icon]:hidden">
          {mac ? "⌘K" : "Ctrl K"}
        </Kbd>
      </SidebarMenuButton>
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
