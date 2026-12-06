"use client"

import * as React from "react"

import { Kbd, KbdGroup } from "@/components/ui/kbd"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

/** The texts of the shortcut hints. */
export interface ShortcutHintLabels {
  /** Between the keys of a sequence (`g` then `d`). */
  then: string
  /** Spoken names of the modifier keys. */
  keys: Record<string, string>
}

export const SHORTCUT_HINT_LABELS: ShortcutHintLabels = {
  then: "then",
  keys: {
    mod: "Command",
    modOther: "Control",
    shift: "Shift",
    alt: "Option",
    altOther: "Alt",
    ctrl: "Control",
    enter: "Enter",
    esc: "Escape",
    up: "Up",
    down: "Down",
    left: "Left",
    right: "Right",
    backspace: "Backspace",
    tab: "Tab",
    space: "Space",
  },
}

const MAC: Record<string, string> = {
  mod: "⌘",
  shift: "⇧",
  alt: "⌥",
  ctrl: "⌃",
}
const OTHER: Record<string, string> = {
  mod: "Ctrl",
  shift: "Shift",
  alt: "Alt",
  ctrl: "Ctrl",
}
const COMMON: Record<string, string> = {
  enter: "↵",
  esc: "Esc",
  up: "↑",
  down: "↓",
  left: "←",
  right: "→",
  backspace: "⌫",
  tab: "Tab",
  space: "Space",
}

const subscribe = () => () => {}
const isMacSnapshot = () => /Mac|iPhone|iPad/.test(navigator.platform)

/** Whether the viewer is on an Apple platform (false while rendering on the server). */
export function useIsMac() {
  return React.useSyncExternalStore(subscribe, isMacSnapshot, () => false)
}

/**
 * A keyboard shortcut as key caps. `keys` uses `+` for chords and spaces for sequences:
 * `"mod+k"` is ⌘K on a Mac and Ctrl K elsewhere, `"g d"` is G then D, `"mod+shift+p"` three caps.
 * The accessible text spells the keys out (Command K). `size="sm"` for menus, `variant="outline"`
 * on coloured surfaces, `platform` forces a platform (screenshots, docs).
 */
export function ShortcutHint({
  keys,
  platform,
  size = "default",
  variant = "default",
  labels: custom,
  className,
}: {
  /** `+` joins a chord, spaces separate a sequence: `"mod+k"`, `"g d"`. */
  keys: string
  /** Force the Mac or the other key caps; detected by default. */
  platform?: "mac" | "other"
  /** `sm` for menus and tooltips. */
  size?: "sm" | "default"
  /** `outline` on coloured surfaces. */
  variant?: "default" | "outline"
  /** Texts; see `SHORTCUT_HINT_LABELS`. */
  labels?: Partial<ShortcutHintLabels>
  className?: string
}) {
  const labels = {
    ...SHORTCUT_HINT_LABELS,
    ...custom,
    keys: { ...SHORTCUT_HINT_LABELS.keys, ...custom?.keys },
  }
  const detected = useIsMac()
  const mac = platform ? platform === "mac" : detected
  const steps = keys.trim().split(/\s+/)
  const cap = (k: string) =>
    (mac ? MAC[k] : OTHER[k]) ?? COMMON[k] ?? k.toUpperCase()
  const spoken = (k: string) =>
    (!mac && labels.keys[`${k}Other`]) || labels.keys[k] || k.toUpperCase()
  const text = steps
    .map((s) => s.split("+").map(spoken).join(" "))
    .join(` ${labels.then} `)
  return (
    <span
      data-slot="shortcut-hint"
      className={cn("inline-flex items-center gap-1", className)}
    >
      <span className="sr-only">{text}</span>
      {steps.map((step, i) => (
        <React.Fragment key={i}>
          {i > 0 && (
            <span aria-hidden className="text-xs text-muted-foreground">
              {labels.then}
            </span>
          )}
          <KbdGroup aria-hidden>
            {step.split("+").map((k) => (
              <Kbd
                key={k}
                className={cn(
                  size === "sm" && "h-4 min-w-4 px-0.5 text-[10px]",
                  variant === "outline" && "border bg-transparent"
                )}
              >
                {cap(k)}
              </Kbd>
            ))}
          </KbdGroup>
        </React.Fragment>
      ))}
    </span>
  )
}

/**
 * A tooltip with a name and its shortcut, for icon buttons in toolbars: wrap the trigger element
 * (`children` must be a single element, rendered as the trigger).
 */
export function ShortcutTooltip({
  label,
  keys,
  side = "bottom",
  labels,
  className,
  children,
}: {
  /** The action's name, e.g. "Search". */
  label: React.ReactNode
  /** The shortcut, as for `ShortcutHint`. */
  keys: string
  side?: "top" | "bottom" | "left" | "right"
  /** Texts of the hint; see `SHORTCUT_HINT_LABELS`. */
  labels?: Partial<ShortcutHintLabels>
  /** Classes of the tooltip content. */
  className?: string
  /** The trigger, a single element (usually an icon button with an `aria-label`). */
  children: React.ReactElement
}) {
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent
        side={side}
        className={cn("flex items-center gap-2", className)}
      >
        {label}
        <ShortcutHint keys={keys} size="sm" variant="outline" labels={labels} />
      </TooltipContent>
    </Tooltip>
  )
}

/**
 * A row of hints for a footer or a command palette: "↑↓ to move · ↵ to open · Esc to close".
 * `layout="bar"` draws it as a bar with a top border.
 */
export function ShortcutLegend({
  items,
  layout = "inline",
  labels,
  className,
}: {
  /** The shortcuts and what they do. */
  items: { keys: string; label: string }[]
  /** `inline` a wrapping row, `bar` a footer bar, `list` a two-column list. */
  layout?: "inline" | "bar" | "list"
  /** Texts of the hints; see `SHORTCUT_HINT_LABELS`. */
  labels?: Partial<ShortcutHintLabels>
  className?: string
}) {
  if (layout === "list")
    return (
      <dl
        data-slot="shortcut-legend"
        className={cn(
          "grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 text-sm",
          className
        )}
      >
        {items.map((item) => (
          <React.Fragment key={item.keys}>
            <dt className="text-muted-foreground">{item.label}</dt>
            <dd className="justify-self-end">
              <ShortcutHint keys={item.keys} labels={labels} />
            </dd>
          </React.Fragment>
        ))}
      </dl>
    )
  return (
    <ul
      data-slot="shortcut-legend"
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground",
        layout === "bar" && "border-t bg-muted/40 px-3 py-2",
        className
      )}
    >
      {items.map((item) => (
        <li key={item.keys} className="inline-flex items-center gap-1.5">
          <ShortcutHint keys={item.keys} size="sm" labels={labels} />
          {item.label}
        </li>
      ))}
    </ul>
  )
}
