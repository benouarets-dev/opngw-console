import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { cn } from "@/lib/utils"

/** One setting of `SettingsRows`. */
export interface SettingsRow {
  /** Stable key; defaults to the index. */
  key?: string
  label: React.ReactNode
  description?: React.ReactNode
  /** The control: a switch, a select, a button. */
  control?: React.ReactNode
  /** Id of the control, so the label becomes its `<label>`. */
  htmlFor?: string
  /** Dims the row (the control should be disabled itself). */
  disabled?: boolean
}

/**
 * Settings that each take one line (Vercel style): a card with rows of label and description on
 * the left and the control (switch, select, button) on the right; stacked on small screens.
 * A row with `htmlFor` renders its label as a `<label>` for the control; `disabled` dims it.
 */
export function SettingsRows({
  id,
  title,
  description,
  actions,
  rows,
  footer,
  className,
}: {
  /** Anchor for a table of contents. */
  id?: string
  title?: React.ReactNode
  description?: React.ReactNode
  /** Buttons on the right of the header (needs `title`). */
  actions?: React.ReactNode
  /** The settings, one per line. */
  rows: SettingsRow[]
  /** Under the rows, e.g. a save button or a hint. */
  footer?: React.ReactNode
  className?: string
}) {
  return (
    <Card
      id={id}
      data-slot="settings-rows"
      className={cn("scroll-mt-20", className)}
    >
      {title && (
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
          {actions && <CardAction>{actions}</CardAction>}
        </CardHeader>
      )}
      <CardContent className="flex flex-col divide-y">
        {rows.map((row, i) => (
          <div
            key={row.key ?? i}
            data-disabled={row.disabled || undefined}
            className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between data-disabled:opacity-60"
          >
            <div className="flex min-w-0 flex-col gap-0.5">
              {row.htmlFor ? (
                <label htmlFor={row.htmlFor} className="font-medium">
                  {row.label}
                </label>
              ) : (
                <span className="font-medium">{row.label}</span>
              )}
              {row.description && (
                <span className="text-muted-foreground">{row.description}</span>
              )}
            </div>
            {row.control && <div className="shrink-0">{row.control}</div>}
          </div>
        ))}
      </CardContent>
      {footer && <CardFooter className="justify-end">{footer}</CardFooter>}
    </Card>
  )
}
