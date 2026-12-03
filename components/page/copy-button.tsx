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
import { useI18n } from "@/lib/i18n/client"

/** Copies a value (id, URL, key) and confirms with a check and a toast. */
export function CopyButton({
  value,
  label,
}: {
  value: string
  label?: string
}) {
  const { t } = useI18n()
  const [done, setDone] = React.useState(false)
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={label ?? t("common.copy")}
            onClick={async () => {
              await navigator.clipboard.writeText(value)
              setDone(true)
              toast.success(t("common.copied"))
              setTimeout(() => setDone(false), 1500)
            }}
          />
        }
      >
        {done ? <CheckIcon /> : <CopyIcon />}
      </TooltipTrigger>
      <TooltipContent>{label ?? t("common.copy")}</TooltipContent>
    </Tooltip>
  )
}

/** A monospaced value with a copy button (ids, hosts, image references). */
export function CopyValue({ value, label }: { value: string; label?: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1">
      <code className="truncate font-mono text-xs">{value}</code>
      <CopyButton value={value} label={label} />
    </span>
  )
}
