import { ArrowRightIcon, CheckIcon, ChevronDownIcon } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import Link from "next/link"

import { ProgressMeter } from "@/components/form-controls"
import { cn } from "@/lib/utils"

/**
 * Card with a muted header bar (like the Cloudflare dashboard's "Metrics", "Deployments",
 * "Configuration summary"): title, optional chip and a "→" link or actions on the right.
 */
export function Panel({
  title,
  chip,
  href,
  actions,
  className,
  bodyClassName,
  children,
}: {
  title: string
  /** Small context next to the title, e.g. "Last 24 hours" or a status pill. */
  chip?: React.ReactNode
  /** The whole list or page behind the panel; shown as an arrow on the right. */
  href?: string
  actions?: React.ReactNode
  className?: string
  bodyClassName?: string
  children: React.ReactNode
}) {
  return (
    <section
      className={cn("overflow-hidden rounded-lg border bg-card", className)}
    >
      <header className="flex min-h-11 items-center gap-2 border-b bg-muted/60 px-4 py-2">
        <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
        {chip}
        <div className="ml-auto flex items-center gap-1">
          {actions}
          {href && (
            <Link
              href={href}
              aria-label={title}
              className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <ArrowRightIcon className="size-4" aria-hidden />
            </Link>
          )}
        </div>
      </header>
      <div className={bodyClassName}>{children}</div>
    </section>
  )
}

/** Label on the left, value (text, status pill, copy button) on the right; rows divide. */
export function SummaryRow({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b px-4 py-2.5 text-sm last:border-b-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="min-w-0 truncate text-right">{children}</span>
    </div>
  )
}

/** A status pill with a dot: green when good, amber while waiting, red on errors, grey when off. */
export function StatusPill({
  tone,
  children,
}: {
  tone: "success" | "warning" | "danger" | "neutral"
  children: React.ReactNode
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        tone === "success" && "bg-kumo-success-tint text-kumo-success",
        tone === "warning" && "bg-kumo-warning-tint text-kumo-warning",
        tone === "danger" && "bg-kumo-danger-tint text-kumo-danger",
        tone === "neutral" && "bg-kumo-fill text-muted-foreground"
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {children}
    </span>
  )
}

/** Suggested next tasks (right rail): icon, verb title, benefit sentence, whole row a link. */
export function NextSteps({
  title,
  steps,
}: {
  title: string
  steps: {
    href: string
    icon: LucideIcon
    title: string
    description: string
  }[]
}) {
  if (steps.length === 0) return null
  return (
    <Panel title={title}>
      <ul className="divide-y">
        {steps.map((step) => (
          <li key={step.href + step.title}>
            <Link
              href={step.href}
              className="group flex items-start gap-3 px-4 py-3 hover:bg-muted/50"
            >
              <step.icon
                className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                aria-hidden
              />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm font-medium">{step.title}</span>
                <span className="text-sm text-muted-foreground">
                  {step.description}
                </span>
              </span>
              <ArrowRightIcon
                className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                aria-hidden
              />
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

/**
 * Main column with a right rail (resource overviews like the Cloudflare dashboard's): panels on
 * the left, summary and next steps on the right; stacked on narrow screens.
 */
export function DetailLayout({
  rail,
  children,
}: {
  rail: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex min-w-0 flex-col gap-6">{children}</div>
      <aside className="flex flex-col gap-6">{rail}</aside>
    </div>
  )
}

/**
 * Quick start guide (like Cloudflare's): a card with a status sentence and steps that open one
 * below the other; done steps are ticked, the first open one is expanded. No JavaScript.
 */
export function QuickStart({
  title,
  description,
  progress,
  footer,
  steps,
}: {
  title: string
  description: string
  /** Label of the progress meter, e.g. "Progress". */
  progress: string
  /** E.g. a "Hide" button. */
  footer?: React.ReactNode
  steps: {
    id: string
    title: string
    done: boolean
    content: React.ReactNode
  }[]
}) {
  const current = steps.find((s) => !s.done)?.id
  const doneCount = steps.filter((s) => s.done).length
  return (
    <section className="overflow-hidden rounded-lg border bg-card">
      <div className="flex flex-col gap-3 p-5">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <div className="max-w-sm">
          <ProgressMeter
            label={progress}
            value={doneCount}
            max={steps.length}
            valueLabel={`${doneCount} / ${steps.length}`}
          />
        </div>
      </div>
      <ol className="border-t">
        {steps.map((step, index) => (
          <li key={step.id} className="border-b last:border-b-0">
            <details
              open={step.id === current}
              className="group [&_summary::-webkit-details-marker]:hidden"
            >
              <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-3.5 hover:bg-muted/50">
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium",
                    step.done && "border-transparent bg-kumo-success text-white"
                  )}
                >
                  {step.done ? (
                    <CheckIcon className="size-3.5" aria-hidden />
                  ) : (
                    index + 1
                  )}
                </span>
                <span
                  className={cn(
                    "flex-1 text-sm font-medium",
                    step.done && "text-muted-foreground line-through"
                  )}
                >
                  {step.title}
                </span>
                <ChevronDownIcon
                  className="size-4 text-muted-foreground transition-transform group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <div className="px-5 pb-4 pl-14 text-sm">{step.content}</div>
            </details>
          </li>
        ))}
      </ol>
      {footer && (
        <div className="flex justify-center border-t bg-muted/40 py-2">
          {footer}
        </div>
      )}
    </section>
  )
}
