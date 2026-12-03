"use client"

import { ChevronDownIcon } from "lucide-react"

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { useI18n } from "@/lib/i18n/client"
import { cn } from "@/lib/utils"

/**
 * The bordered panel of the application diagram; the chevron at its bottom folds the whole
 * diagram away (only the collapsing is client-side, the content is rendered on the server).
 */
export function DiagramPanel({
  summary,
  children,
}: {
  /** One line shown while the diagram is folded. */
  summary: React.ReactNode
  children: React.ReactNode
}) {
  const { t } = useI18n()
  return (
    <Collapsible
      defaultOpen
      render={
        <section className="group/diagram rounded-xl border bg-muted/40 dark:bg-muted/20" />
      }
    >
      <CollapsibleContent className="p-4 sm:p-6">{children}</CollapsibleContent>
      <div className="hidden px-4 pt-3 text-sm text-muted-foreground group-data-[closed]/diagram:block sm:px-6">
        {summary}
      </div>
      <div className="flex justify-center pb-1">
        <CollapsibleTrigger
          type="button"
          aria-label={t("appOverview.toggleDiagram")}
          className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ChevronDownIcon className="size-4 rotate-180 transition-transform group-data-[closed]/diagram:rotate-0" />
        </CollapsibleTrigger>
      </div>
    </Collapsible>
  )
}

/**
 * A card of the diagram that folds to its header: icon, title and a count. The header is
 * `h-10`, so the connector lines can meet it at a fixed height.
 */
export function DiagramCard({
  icon,
  title,
  count,
  defaultOpen = true,
  className,
  children,
}: {
  icon: React.ReactNode
  title: React.ReactNode
  count?: number
  defaultOpen?: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <Collapsible
      defaultOpen={defaultOpen}
      render={
        <div
          className={cn(
            "group/card overflow-hidden rounded-lg border bg-card text-sm shadow-xs",
            className
          )}
        />
      }
    >
      <CollapsibleTrigger
        type="button"
        className="flex h-10 w-full items-center gap-2 px-3 text-left transition-colors hover:bg-muted/50"
      >
        <span className="text-muted-foreground [&_svg]:size-4">{icon}</span>
        <span className="min-w-0 flex-1 truncate font-medium">{title}</span>
        {count !== undefined && (
          <span className="text-muted-foreground tabular-nums">{count}</span>
        )}
        <ChevronDownIcon className="size-4 shrink-0 -rotate-90 text-muted-foreground transition-transform group-data-[open]/card:rotate-0" />
      </CollapsibleTrigger>
      <CollapsibleContent className="border-t">{children}</CollapsibleContent>
    </Collapsible>
  )
}
