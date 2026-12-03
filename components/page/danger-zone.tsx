import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

/**
 * Irreversible actions of a resource: a red-edged card, one row per action with what it does on
 * the left and the destructive button (behind a confirmation) on the right.
 */
export function DangerZone({
  id,
  title,
  description,
  rows,
}: {
  id?: string
  title: React.ReactNode
  description?: React.ReactNode
  rows: {
    title: React.ReactNode
    description: React.ReactNode
    action: React.ReactNode
  }[]
}) {
  return (
    <Card id={id} className="scroll-mt-20 ring-destructive/40">
      <CardHeader>
        <CardTitle className="text-destructive">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="flex flex-col divide-y divide-destructive/20">
        {rows.map((row, i) => (
          <div
            key={i}
            className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex flex-col gap-1">
              <span className="font-medium">{row.title}</span>
              <span className="text-muted-foreground">{row.description}</span>
            </div>
            <div className="shrink-0">{row.action}</div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
