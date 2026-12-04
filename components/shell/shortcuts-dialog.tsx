"use client"

import * as React from "react"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Kbd, KbdGroup } from "@/components/ui/kbd"
import { useI18n } from "@/lib/i18n/client"

const noSubscribe = () => () => {}
const isMac = () =>
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)

/** Whether a key press happens while typing, where single-key shortcuts must not fire. */
function typing(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  )
}

/** "?" opens a list of every keyboard shortcut of the console. */
export function ShortcutsDialog() {
  const { t } = useI18n()
  const [open, setOpen] = React.useState(false)
  // The platform is only known in the browser; the server renders the Ctrl variant.
  const mac = React.useSyncExternalStore(noSubscribe, isMac, () => false)
  const listen = React.useCallback((node: HTMLSpanElement | null) => {
    if (!node) return
    const onKey = (event: KeyboardEvent) => {
      if (
        event.key === "?" &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !typing(event.target)
      ) {
        event.preventDefault()
        setOpen((o) => !o)
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [])
  const shortcuts: { keys: string[]; label: string }[] = [
    { keys: [mac ? "⌘" : "Ctrl", "K"], label: t("shortcuts.search") },
    { keys: ["/"], label: t("shortcuts.listSearch") },
    { keys: ["D"], label: t("shortcuts.theme") },
    { keys: ["?"], label: t("shortcuts.help") },
    { keys: ["Esc"], label: t("shortcuts.close") },
  ]
  return (
    <>
      <span ref={listen} hidden />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("shortcuts.title")}</DialogTitle>
            <DialogDescription>{t("shortcuts.hint")}</DialogDescription>
          </DialogHeader>
          <ul className="flex flex-col divide-y">
            {shortcuts.map((s) => (
              <li
                key={s.label}
                className="flex items-center justify-between gap-4 py-2.5 text-sm"
              >
                <span>{s.label}</span>
                <KbdGroup>
                  {s.keys.map((k) => (
                    <Kbd key={k}>{k}</Kbd>
                  ))}
                </KbdGroup>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  )
}
