"use client"

import { useCallback, useId, useState } from "react"

import { cn } from "@/lib/utils"

/** A heading of the article: its id, its text and its level (2 for h2, 3 for h3, …). */
export interface PageHeading {
  id: string
  title: React.ReactNode
  depth: number
}

/** The texts of the "On this page" list. */
export interface OnThisPageLabels {
  title: string
}

export const ON_THIS_PAGE_LABELS: OnThisPageLabels = {
  title: "On this page",
}

/**
 * "On this page": links to the article's headings, the one being read highlighted (scroll-spy).
 * The headings are watched by an IntersectionObserver bound in a ref callback (no effect): the
 * topmost heading in the upper part of the viewport wins; between headings the last one stays
 * marked, and a click marks its target at once. Deeper levels are indented. `footer` takes links
 * such as "Edit this page".
 */
export function OnThisPage({
  headings,
  footer,
  labels: custom,
  className,
}: {
  headings: PageHeading[]
  footer?: React.ReactNode
  labels?: Partial<OnThisPageLabels>
  className?: string
}) {
  const labels = { ...ON_THIS_PAGE_LABELS, ...custom }
  const titleId = useId()
  const [active, setActive] = useState<string | undefined>(undefined)

  const observe = useCallback(
    (node: HTMLElement | null) => {
      if (!node) return
      const visible = new Set<string>()
      const order = headings.map((h) => h.id)
      const observer = new IntersectionObserver(
        (records) => {
          for (const r of records) {
            if (r.isIntersecting) visible.add(r.target.id)
            else visible.delete(r.target.id)
          }
          const first = order.find((id) => visible.has(id))
          if (first) setActive(first)
        },
        { rootMargin: "0% 0% -70% 0%" }
      )
      for (const id of order) {
        const el = document.getElementById(id)
        if (el) observer.observe(el)
      }
      return () => observer.disconnect()
    },
    [headings]
  )

  if (headings.length === 0) return null
  const top = Math.min(...headings.map((h) => h.depth))
  return (
    <nav
      ref={observe}
      aria-labelledby={titleId}
      data-slot="on-this-page"
      className={cn("flex flex-col gap-2 text-sm", className)}
    >
      <h2 id={titleId} className="font-medium">
        {labels.title}
      </h2>
      <ul className="flex flex-col gap-1.5">
        {headings.map((h) => (
          <li
            key={h.id}
            style={{ paddingLeft: `${(h.depth - top) * 0.75}rem` }}
          >
            <a
              href={`#${h.id}`}
              aria-current={active === h.id ? "location" : undefined}
              onClick={() => setActive(h.id)}
              className={cn(
                "block text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:text-foreground focus-visible:underline",
                active === h.id && "font-medium text-foreground"
              )}
            >
              {h.title}
            </a>
          </li>
        ))}
      </ul>
      {footer && (
        <div className="mt-2 flex flex-col gap-1.5 border-t pt-3 text-muted-foreground">
          {footer}
        </div>
      )}
    </nav>
  )
}
