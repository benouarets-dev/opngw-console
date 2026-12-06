"use client"

import { CheckIcon, CopyIcon } from "lucide-react"
import * as React from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export interface CopyButtonLabels {
  /** Tooltip and accessible name of the button. */
  copy: string
  /** Announced to screen readers after copying. */
  copied: string
  /** Toast after copying. */
  toast: string
  /** Toast and announcement when the clipboard refused the value. */
  failed: string
}

export const COPY_BUTTON_LABELS: CopyButtonLabels = {
  copy: "Copy",
  copied: "Copied",
  toast: "Copied to the clipboard",
  failed: "Could not copy to the clipboard",
}

/**
 * Copies a value (id, URL, key), swaps the icon for a check and announces "Copied" through a
 * polite live region. Unless `toast` is `false` it also shows a toast (mount the shadcn `Toaster`
 * once in your layout).
 */
export function CopyButton({
  value,
  labels: custom,
  label,
  copied,
  toast: showToast = true,
  disabled,
  size = "icon-xs",
  onCopy,
  className,
}: {
  /** The text that goes to the clipboard. */
  value: string
  /** Texts of the button; see `COPY_BUTTON_LABELS`. */
  labels?: Partial<CopyButtonLabels>
  /** @deprecated Use `labels.copy`. */
  label?: string
  /** @deprecated Use `labels.toast`, or `toast={false}` for no toast. */
  copied?: string | false
  /** Show a toast after copying. */
  toast?: boolean
  disabled?: boolean
  /** Button size; `icon-sm` next to inputs, `icon-xs` inline. */
  size?: "icon-xs" | "icon-sm" | "icon"
  /** Called after the value reached the clipboard. */
  onCopy?: (value: string) => void
  className?: string
}) {
  const labels = {
    ...COPY_BUTTON_LABELS,
    ...(label ? { copy: label } : null),
    ...(typeof copied === "string" ? { toast: copied } : null),
    ...custom,
  }
  const toastOn = showToast && copied !== false
  const [state, setState] = React.useState<"idle" | "done" | "failed">("idle")
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)

  // Clears a pending reset when the button unmounts.
  const track = React.useCallback(() => () => clearTimeout(timer.current), [])

  const copy = async () => {
    clearTimeout(timer.current)
    try {
      await navigator.clipboard.writeText(value)
      setState("done")
      if (toastOn) toast.success(labels.toast)
      onCopy?.(value)
    } catch {
      setState("failed")
      if (toastOn) toast.error(labels.failed)
    }
    timer.current = setTimeout(() => setState("idle"), 1500)
  }

  return (
    <>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              ref={track}
              type="button"
              variant="ghost"
              size={size}
              disabled={disabled}
              aria-label={labels.copy}
              data-slot="copy-button"
              data-copied={state === "done" || undefined}
              className={className}
              onClick={copy}
            />
          }
        >
          {state === "done" ? <CheckIcon /> : <CopyIcon />}
        </TooltipTrigger>
        <TooltipContent>{labels.copy}</TooltipContent>
      </Tooltip>
      <span aria-live="polite" className="sr-only">
        {state === "done"
          ? labels.copied
          : state === "failed"
            ? labels.failed
            : ""}
      </span>
    </>
  )
}

/** A monospaced value with a copy button (ids, hosts, image references). */
export function CopyValue({
  value,
  display,
  labels,
  label,
  copied,
  toast,
  className,
}: {
  /** The text that goes to the clipboard. */
  value: string
  /** Shown instead of `value`, e.g. a shortened id. */
  display?: React.ReactNode
  /** Texts of the button; see `COPY_BUTTON_LABELS`. */
  labels?: Partial<CopyButtonLabels>
  /** @deprecated Use `labels.copy`. */
  label?: string
  /** @deprecated Use `labels.toast`, or `toast={false}`. */
  copied?: string | false
  /** Show a toast after copying. */
  toast?: boolean
  className?: string
}) {
  return (
    <span
      data-slot="copy-value"
      className={cn("inline-flex min-w-0 items-center gap-1", className)}
    >
      <code className="truncate font-mono text-xs" title={value}>
        {display ?? value}
      </code>
      <CopyButton
        value={value}
        labels={labels}
        label={label}
        copied={copied}
        toast={toast}
      />
    </span>
  )
}
