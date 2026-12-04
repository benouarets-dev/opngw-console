import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

/**
 * Settings that each take one line (Vercel style): a card with rows of label and description on
 * the left and the control (switch, select, button) on the right; stacked on small screens.
 */
export function SettingsRows({
  id,
  title,
  description,
  rows,
}: {
  id?: string
  title?: React.ReactNode
  description?: React.ReactNode
  rows: {
    key?: string
    label: React.ReactNode
    description?: React.ReactNode
    control?: React.ReactNode
  }[]
}) {
  return (
    <Card id={id} className="scroll-mt-20">
      {title && (
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
      )}
      <CardContent className="flex flex-col divide-y">
        {rows.map((row, i) => (
          <div
            key={row.key ?? i}
            className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="font-medium">{row.label}</span>
              {row.description && (
                <span className="text-muted-foreground">{row.description}</span>
              )}
            </div>
            {row.control && <div className="shrink-0">{row.control}</div>}
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
