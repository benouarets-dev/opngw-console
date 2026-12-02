import type { LucideIcon } from "lucide-react"
import { ArrowRightIcon } from "lucide-react"
import Link from "next/link"

/** Section of a dashboard page: title, optional "view all" link, content. */
export function DashboardSection({
  title,
  more,
  children,
}: {
  title: string
  more?: { href: string; label: string }
  children: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-base font-semibold">{title}</h2>
        {more && (
          <Link
            href={more.href}
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            {more.label}
            <ArrowRightIcon className="size-3.5" aria-hidden />
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}

/** A button-like card that starts a task (quick actions). */
export function QuickAction({
  href,
  icon: Icon,
  label,
}: {
  href: string
  icon: LucideIcon
  label: string
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-lg border bg-card px-4 py-3 text-sm font-medium transition-colors hover:bg-muted"
    >
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      {label}
    </Link>
  )
}

/** A row of a resource list: icon, linked title, description, arrow. */
export function ResourceLink({
  href,
  icon: Icon,
  title,
  description,
}: {
  href: string
  icon?: LucideIcon
  title: string
  description: string
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-4 rounded-lg border bg-card px-4 py-3 transition-colors hover:bg-muted"
    >
      {Icon && (
        <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-medium">{title}</span>
        <span className="text-sm text-muted-foreground">{description}</span>
      </span>
      <ArrowRightIcon
        className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
        aria-hidden
      />
    </Link>
  )
}

/** A key figure in its own card. */
export function MetricCard({
  label,
  value,
  href,
}: {
  label: string
  value: React.ReactNode
  href?: string
}) {
  const body = (
    <>
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-2xl font-semibold tabular-nums">{value}</span>
    </>
  )
  return href ? (
    <Link
      href={href}
      className="flex flex-col gap-1 rounded-lg border bg-card px-4 py-3 transition-colors hover:bg-muted"
    >
      {body}
    </Link>
  ) : (
    <div className="flex flex-col gap-1 rounded-lg border bg-card px-4 py-3">
      {body}
    </div>
  )
}
