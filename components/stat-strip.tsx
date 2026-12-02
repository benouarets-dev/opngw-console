/** Key figures in one joined strip of cells. */
export function StatStrip({
  stats,
}: {
  stats: { label: string; value: React.ReactNode }[]
}) {
  return (
    <dl className="grid divide-y overflow-hidden rounded-lg border bg-card sm:grid-cols-2 sm:divide-y-0 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none lg:divide-x">
      {stats.map((s) => (
        <div key={s.label} className="flex flex-col gap-1 px-4 py-3">
          <dt className="text-sm text-muted-foreground">{s.label}</dt>
          <dd className="text-xl font-medium tabular-nums">{s.value}</dd>
        </div>
      ))}
    </dl>
  )
}
