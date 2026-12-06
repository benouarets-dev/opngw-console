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
import { cn } from "@/lib/utils"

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

export interface ShortcutsDialogLabels {
  title: string
  /** The dialog's description. */
  hint: string
  search: string
  listSearch: string
  theme: string
  help: string
  close: string
}

export const SHORTCUTS_DIALOG_LABELS: ShortcutsDialogLabels = {
  title: "Keyboard shortcuts",
  hint: "Press ? anywhere to show this list.",
  search: "Search pages and tenants",
  listSearch: "Search the current list",
  theme: "Toggle light and dark",
  help: "Show keyboard shortcuts",
  close: "Close a dialog or menu",
}

const LABELS = SHORTCUTS_DIALOG_LABELS

/** A row of the shortcuts dialog: the key caps and what they do. */
export interface ShortcutsDialogItem {
  /** One string per key cap, e.g. `["⌘", "K"]`; `"mod"` shows ⌘ or Ctrl by platform. */
  keys: string[]
  label: string
}

/**
 * "?" (not while typing in a field) opens a list of every keyboard shortcut of the console. ⌘ or
 * Ctrl is shown by platform; the server renders the Ctrl variant. Renders nothing visible until
 * opened; the dialog traps focus and returns it on close. `items` replaces the default list, and
 * the open state can be controlled (e.g. from a "Keyboard shortcuts" menu entry).
 */
export function ShortcutsDialog({
  items,
  open: openProp,
  onOpenChange,
  labels: custom,
  className,
}: {
  /** The shortcuts to list; defaults to the console's own. */
  items?: ShortcutsDialogItem[]
  /** Controlled open state. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Texts; see `SHORTCUTS_DIALOG_LABELS`. */
  labels?: Partial<ShortcutsDialogLabels>
  /** Classes of the dialog content. */
  className?: string
}) {
  const labels = { ...LABELS, ...custom }
  const [openState, setOpenState] = React.useState(false)
  const open = openProp ?? openState
  const setOpen = (next: boolean) => {
    setOpenState(next)
    onOpenChange?.(next)
  }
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
        setOpen(!open)
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }
  const shortcuts: ShortcutsDialogItem[] = items ?? [
    { keys: ["mod", "K"], label: labels.search },
    { keys: ["/"], label: labels.listSearch },
    { keys: ["D"], label: labels.theme },
    { keys: ["?"], label: labels.help },
    { keys: ["Esc"], label: labels.close },
  ]
  return (
    <>
      <span ref={listen} hidden />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className={cn("sm:max-w-md", className)}>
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
                    <Kbd key={k}>{k === "mod" ? (mac ? "⌘" : "Ctrl") : k}</Kbd>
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
