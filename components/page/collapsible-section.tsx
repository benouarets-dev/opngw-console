"use client"

import { ChevronDownIcon } from "lucide-react"

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"

/**
 * A part of a long form that folds away: title and description are the trigger, an action sits
 * on the right. The content stays mounted while folded, so its fields still submit.
 */
export function CollapsibleSection({
  title,
  description,
  action,
  defaultOpen = true,
  children,
}: {
  title: React.ReactNode
  description?: React.ReactNode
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
          <ChevronDownIcon className="mt-0.5 size-4 shrink-0 -rotate-90 text-muted-foreground transition-transform group-data-[panel-open]/section:rotate-0" />
          <span className="flex flex-col gap-0.5">
            <span className="font-medium">{title}</span>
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
