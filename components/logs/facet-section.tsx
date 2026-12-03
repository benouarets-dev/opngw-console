"use client"

import { ChevronDownIcon, SearchIcon } from "lucide-react"
import Link from "next/link"
import * as React from "react"

import { Checkbox } from "@/components/ui/checkbox"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Input } from "@/components/ui/input"
import { useI18n } from "@/lib/i18n/client"
import type { FacetOption } from "@/lib/logs"
import { cn } from "@/lib/utils"

export type { FacetOption }

/**
 * A section of the filter panel that folds away behind its title. The content stays mounted
 * while folded, so the fields of a text filter keep their value.
 */
export function PanelSection({
  title,
  active,
  defaultOpen = true,
  children,
}: {
  title: string
  /** A filter of this section is set: a dot next to the title. */
  active?: boolean
  defaultOpen?: boolean
  children: React.ReactNode
}) {
  return (
    // Remounts when a filter of the section is set or cleared: it opens with it.
    <Collapsible
      key={String(defaultOpen || active)}
      defaultOpen={defaultOpen || active}
      render={<section className="border-b" />}
    >
      <CollapsibleTrigger
        type="button"
        className="group/facet flex h-9 w-full items-center gap-2 px-3 text-left text-xs font-medium hover:bg-muted/50"
      >
        <ChevronDownIcon className="size-3.5 shrink-0 -rotate-90 text-muted-foreground transition-transform group-data-[panel-open]/facet:rotate-0" />
        <span className="min-w-0 flex-1 truncate">{title}</span>
        {active && (
          <span aria-hidden className="size-1.5 rounded-full bg-primary" />
        )}
      </CollapsibleTrigger>
      <CollapsibleContent
        keepMounted
        className="flex flex-col gap-2 px-3 pb-3 data-[closed]:hidden"
      >
        {children}
      </CollapsibleContent>
    </Collapsible>
  )
}

/**
 * The values of one facet as a bordered list: checkbox, label and count. Long lists get a search
 * above that narrows the list in the browser.
 */
export function FacetList({
  options,
  searchAbove = 6,
}: {
  options: FacetOption[]
  /** From this many values on, a search sits above the list. */
  searchAbove?: number
}) {
  const { t } = useI18n()
  const [search, setSearch] = React.useState("")
  const needle = search.trim().toLowerCase()
  const shown = needle
    ? options.filter(
        (o) =>
          o.label.toLowerCase().includes(needle) ||
          o.value.toLowerCase().includes(needle)
      )
    : options
  return (
    <>
      {options.length >= searchAbove && (
        <div className="relative">
          <SearchIcon
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("logs.facetSearch")}
            aria-label={t("logs.facetSearch")}
            className="h-7 pl-7 text-xs"
          />
        </div>
      )}
      <ul className="flex flex-col divide-y overflow-hidden rounded-md border">
        {shown.length === 0 && (
          <li className="px-2 py-1.5 text-xs text-muted-foreground">
            {t("logs.facetEmpty")}
          </li>
        )}
        {shown.map((option) => (
          <li key={option.value}>
            <Link
              href={option.href}
              prefetch={false}
              aria-current={option.checked ? "true" : undefined}
              title={option.label === option.value ? undefined : option.value}
              className={cn(
                "flex h-8 items-center gap-2 px-2 text-xs hover:bg-muted/50",
                option.checked && "bg-muted/40"
              )}
            >
              <Checkbox
                checked={option.checked}
                tabIndex={-1}
                aria-hidden
                className="pointer-events-none"
              />
              {option.swatch && (
                <span
                  aria-hidden
                  className="size-2.5 shrink-0 rounded-[2px]"
                  style={{ background: option.swatch }}
                />
              )}
              <span className="min-w-0 flex-1 truncate">{option.label}</span>
              {option.count !== undefined && (
                <span className="text-muted-foreground tabular-nums">
                  {option.count}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

/** A facet of the filter panel: a folding section with the list of its values. */
export function FacetSection({
  title,
  options,
  defaultOpen = true,
  searchAbove,
}: {
  title: string
  options: FacetOption[]
  defaultOpen?: boolean
  searchAbove?: number
}) {
  return (
    <PanelSection
      title={title}
      active={options.some((o) => o.checked)}
      defaultOpen={defaultOpen}
    >
      <FacetList options={options} searchAbove={searchAbove} />
    </PanelSection>
  )
}
