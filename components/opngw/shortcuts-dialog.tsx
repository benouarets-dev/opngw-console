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

const LABELS = {
  title: "Keyboard shortcuts",
  hint: "Press ? anywhere to show this list.",
  search: "Search pages and tenants",
  listSearch: "Search the current list",
  theme: "Toggle light and dark",
  help: "Show keyboard shortcuts",
  close: "Close a dialog or menu",
}

/**
 * "?" (not while typing in a field) opens a list of every keyboard shortcut of the console. ⌘ or
 * Ctrl is shown by platform; the server renders the Ctrl variant. Renders nothing visible until
 * opened.
 */
export function ShortcutsDialog({
  labels: custom,
}: {
  labels?: Partial<typeof LABELS>
}) {
  const labels = { ...LABELS, ...custom }
  const [open, setOpen] = React.useState(false)
  const mac = React.useSyncExternalStore(noSubscribe, isMac, () => false)
  // "?" while the hidden marker is mounted: a plain ref callback with cleanup (no effect, no
  // manual memoization; re-attaching on a render is cheap and keeps the compiler lint clean).
  const listen = (node: HTMLSpanElement | null) => {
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
  }
  const shortcuts: { keys: string[]; label: string }[] = [
    { keys: [mac ? "⌘" : "Ctrl", "K"], label: labels.search },
    { keys: ["/"], label: labels.listSearch },
    { keys: ["D"], label: labels.theme },
    { keys: ["?"], label: labels.help },
    { keys: ["Esc"], label: labels.close },
  ]
  return (
    <>
      <span ref={listen} hidden />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{labels.title}</DialogTitle>
            <DialogDescription>{labels.hint}</DialogDescription>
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
