import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

/**
 * Facts of one resource as a card with a label/value list: a grid of 1–3 columns, or `rows`
 * (label left, value right, one fact per line) for narrow places such as a detail page's rail.
 */
export function DetailList({
  title,
  description,
  action,
  items,
  columns = 2,
  rows,
}: {
  title?: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode
  items: { label: React.ReactNode; value: React.ReactNode }[]
  columns?: 1 | 2 | 3
  rows?: boolean
}) {
  return (
    <Card>
      {title && (
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
          {action && <CardAction>{action}</CardAction>}
        </CardHeader>
      )}
      <CardContent>
        {rows ? (
          <dl className="flex flex-col divide-y">
            {items.map((item, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-4 py-2 first:pt-0 last:pb-0"
              >
                <dt className="shrink-0 text-muted-foreground">{item.label}</dt>
                <dd className="min-w-0 truncate text-right font-medium">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <dl
            className={
              columns === 1
                ? "grid gap-4"
                : columns === 3
                  ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                  : "grid gap-4 sm:grid-cols-2"
            }
          >
            {items.map((item, i) => (
              <div key={i} className="flex min-w-0 flex-col gap-1">
                <dt className="text-sm text-muted-foreground">{item.label}</dt>
                <dd className="min-w-0 text-sm font-medium break-words">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </CardContent>
    </Card>
  )
}
