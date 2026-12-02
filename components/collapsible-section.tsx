"use client"

import { ChevronDownIcon } from "lucide-react"

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"

/**
 * A section that folds away: title and description as the trigger, an optional action on the
 * right. The content stays mounted while folded, so its fields are still part of the page's form.
 */
export function CollapsibleSection({
  title,
  description,
  action,
  defaultOpen = true,
  children,
}: {
  title: string
  description?: string
  action?: React.ReactNode
  defaultOpen?: boolean
  children: React.ReactNode
}) {
  return (
    <Collapsible
      defaultOpen={defaultOpen}
      render={<section className="flex flex-col gap-3" />}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <CollapsibleTrigger
          type="button"
          className="group/section flex min-w-0 flex-1 items-start gap-2 text-left"
        >
          <ChevronDownIcon
            className="mt-0.5 size-4 shrink-0 -rotate-90 text-muted-foreground transition-transform group-data-[panel-open]/section:rotate-0"
            aria-hidden
          />
          <span className="flex flex-col gap-0.5">
            <span className="text-base font-semibold">{title}</span>
            {description && (
              <span className="text-sm text-muted-foreground">
                {description}
              </span>
            )}
          </span>
        </CollapsibleTrigger>
        {action}
      </div>
      <CollapsibleContent keepMounted className="data-[closed]:hidden">
        {children}
      </CollapsibleContent>
    </Collapsible>
  )
}
