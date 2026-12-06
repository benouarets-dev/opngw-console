import { TriangleAlertIcon } from "lucide-react"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { cn } from "@/lib/utils"

/** One irreversible action of a `DangerZone`. */
export interface DangerZoneRow {
  /** Stable key; defaults to the index. */
  key?: string
  title: React.ReactNode
  description: React.ReactNode
  /** The destructive button, usually behind a `ConfirmDialog`. */
  action: React.ReactNode
}

/**
 * Irreversible actions of a resource: a red-edged card, one row per action with what it does on
 * the left and the destructive button (behind a confirmation) on the right. The title carries a
 * warning icon, so the zone does not rely on its red edge alone. Rows stack below `sm`.
 */
export function DangerZone({
  id,
  title,
  description,
  rows,
  icon = true,
  className,
}: {
  /** Anchor for a table of contents. */
  id?: string
  /** E.g. "Danger zone". */
  title: React.ReactNode
  description?: React.ReactNode
  /** The irreversible actions. */
  rows: DangerZoneRow[]
  /** Show the warning icon left of the title. */
  icon?: boolean
  className?: string
}) {
  return (
    <Card
      id={id}
      data-slot="danger-zone"
      className={cn("scroll-mt-20 ring-destructive/40", className)}
    >
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-destructive">
          {icon && (
            <TriangleAlertIcon aria-hidden className="size-4 shrink-0" />
          )}
          {title}
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="flex flex-col divide-y divide-destructive/20">
        {rows.map((row, i) => (
          <div
            key={row.key ?? i}
            className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 flex-col gap-1">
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
