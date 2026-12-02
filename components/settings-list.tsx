import { cn } from "cn"

/** Titled group on a settings page: heading above, content below (row card or table). */
export function SettingsSection({
  title,
  description,
  action,
  children,
}: {
  title: string
  description?: string
  /** Button on the right of the heading, e.g. "Invite". */
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-2">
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
