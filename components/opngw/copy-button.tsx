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

/**
 * Copies a value (id, URL, key) and confirms with a check and, unless `copied` is `false`, a
 * toast (mount the shadcn `Toaster` once in your layout).
 */
export function CopyButton({
  value,
  label = "Copy",
  copied = "Copied to the clipboard",
}: {
  value: string
  /** Tooltip and accessible name. */
  label?: string
  /** Toast text after copying; `false` for none. */
  copied?: string | false
}) {
  const [done, setDone] = React.useState(false)
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={label}
            onClick={async () => {
              await navigator.clipboard.writeText(value)
              setDone(true)
              if (copied !== false) toast.success(copied)
              setTimeout(() => setDone(false), 1500)
            }}
          />
        }
      >
        {done ? <CheckIcon /> : <CopyIcon />}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/** A monospaced value with a copy button (ids, hosts, image references). */
export function CopyValue({
  value,
  label,
  copied,
}: {
  value: string
  label?: string
  copied?: string | false
}) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1">
      <code className="truncate font-mono text-xs">{value}</code>
      <CopyButton value={value} label={label} copied={copied} />
    </span>
  )
}
