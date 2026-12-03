import { cn } from "cn"

/** Titled group on a settings page: heading above, content below (row card or table). */
export function SettingsSection({
  id,
  title,
  description,
  action,
  children,
}: {
  /** Anchor of the section (table of contents of SettingsWithToc). */
  id?: string
  title: string
  description?: string
  /** Button on the right of the heading, e.g. "Invite". */
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section id={id} className="flex scroll-mt-20 flex-col gap-2">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-semibold">{title}</h2>
          {description && (
            <p className="text-sm text-muted-foreground">{description}</p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

/** Card around a form or free content of a section. */
export function SettingsPanel({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border bg-card p-4 sm:p-6">{children}</div>
}

/** Card with divided rows (`SettingsRow`). */
export function SettingsCard({ children }: { children: React.ReactNode }) {
  return <div className="divide-y rounded-lg border bg-card">{children}</div>
}

/** One setting: label and description left, control right (stacked on narrow screens). */
export function SettingsRow({
  label,
  description,
  children,
  className,
}: {
  label: string
  description?: React.ReactNode
  children?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm font-medium">{label}</span>
        {description && (
          <span className="text-sm text-muted-foreground">{description}</span>
        )}
      </div>
      {children && <div className="shrink-0">{children}</div>}
    </div>
  )
}

/**
 * Settings page with a table of contents on the right (like the Cloudflare dashboard's): each
 * entry jumps to its section; the danger zone comes last, in red.
 */
export function SettingsWithToc({
  toc,
  label,
  children,
}: {
  toc: { id: string; label: string; danger?: boolean }[]
  /** Accessible name of the table of contents. */
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_13rem]">
      <div className="flex min-w-0 flex-col gap-8">{children}</div>
      <nav
        aria-label={label}
        className="sticky top-20 hidden flex-col border-l xl:flex"
      >
        {toc.map((entry) => (
          <a
            key={entry.id}
            href={`#${entry.id}`}
            className={cn(
              "-ml-px border-l border-transparent px-4 py-1.5 text-sm text-muted-foreground hover:border-foreground hover:text-foreground",
              entry.danger && "text-destructive hover:text-destructive"
            )}
          >
            {entry.label}
          </a>
        ))}
      </nav>
    </div>
  )
}

/** Irreversible actions: a red-edged card with rows of title, consequence and button. */
export function DangerZone({
  rows,
}: {
  rows: { title: string; description: string; action: React.ReactNode }[]
}) {
  return (
    <div className="divide-y divide-destructive/20 rounded-lg border border-destructive/30 bg-card">
      {rows.map((row) => (
        <div
          key={row.title}
          className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-sm font-medium">{row.title}</span>
            <span className="text-sm text-muted-foreground">
              {row.description}
            </span>
          </div>
          <div className="shrink-0">{row.action}</div>
        </div>
      ))}
    </div>
  )
}
