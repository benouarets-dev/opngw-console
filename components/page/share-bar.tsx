import Link from "next/link"

export interface Share {
  key: string
  label: string
  count: number
  /** A CSS colour, e.g. `var(--success)`. */
  color: string
  href?: string
}

/** Shares of a whole as one stacked bar with a legend (status classes, firewall actions). */
export function ShareBar({
  shares,
  format,
}: {
  shares: Share[]
  format: (count: number, share: number) => string
}) {
  const total = shares.reduce((sum, s) => sum + s.count, 0)
  if (total === 0) return null
  return (
    <div className="flex flex-col gap-3">
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full">
        {shares
          .filter((s) => s.count > 0)
          .map((s) => (
            <span
              key={s.key}
              style={{ flexGrow: s.count, backgroundColor: s.color }}
            />
          ))}
      </div>
      <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {shares.map((s) => {
          const body = (
            <>
              <span
                aria-hidden
                className="size-2 rounded-full"
                style={{ backgroundColor: s.color }}
              />
              <span>{s.label}</span>
              <span className="text-muted-foreground tabular-nums">
                {format(s.count, s.count / total)}
              </span>
            </>
          )
          return (
            <li key={s.key}>
              {s.href ? (
                <Link
                  href={s.href}
                  className="flex items-center gap-2 underline-offset-4 hover:underline"
                >
                  {body}
                </Link>
              ) : (
                <span className="flex items-center gap-2">{body}</span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
