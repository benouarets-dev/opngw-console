import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

/** Facts of one resource as a card with a label/value list. */
export function DetailList({
  title,
  description,
  action,
  items,
  columns = 2,
}: {
  title?: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode
  items: { label: React.ReactNode; value: React.ReactNode }[]
  columns?: 1 | 2 | 3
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
      </CardContent>
    </Card>
  )
}
