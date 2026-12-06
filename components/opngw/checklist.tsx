import { CheckIcon, ChevronDownIcon } from "lucide-react"

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"

/** A labelled progress bar with the count on the right. */
function ProgressMeter({
  label,
  value,
  max,
  valueLabel,
}: {
  label: string
  value: number
  max: number
  valueLabel?: string
}) {
  const percent = Math.round((value / (max || 1)) * 100)
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground tabular-nums">
          {valueLabel ?? `${percent} %`}
        </span>
      </div>
      {/* A fixed locale: the runtime default differs between server and browser (hydration). */}
      <Progress value={percent} aria-label={label} locale="en-US" />
    </div>
  )
}

/** One step of a `Checklist`. */
export interface ChecklistStep {
  id: string
  title: React.ReactNode
  done: boolean
  /** Shown when the step is open: what to do and the button that does it. */
  content: React.ReactNode
}

export interface ChecklistLabels {
  /** Label of the progress meter. */
  progress: string
  /** The count next to the meter. */
  count: (done: number, total: number) => string
  /** Read after a done step's title. */
  done: string
}

export const CHECKLIST_LABELS: ChecklistLabels = {
  progress: "Progress",
  count: (done, total) => `${done} / ${total}`,
  done: "(done)",
}

/**
 * A setup guide: progress, then numbered steps that open on click (native `<details>`, no script).
 * The first open step is the first one not done; done steps are checked and struck through.
 */
export function Checklist({
  id,
  title,
  description,
  progress,
  steps,
  footer,
  labels: custom,
  className,
}: {
  /** Anchor for a table of contents. */
  id?: string
  title: React.ReactNode
  description?: React.ReactNode
  /** @deprecated Use `labels.progress`. */
  progress?: string
  /** The steps in order; the first one not done opens. */
  steps: ChecklistStep[]
  /** E.g. a "Hide" button. */
  footer?: React.ReactNode
  /** Texts; see `CHECKLIST_LABELS`. */
  labels?: Partial<ChecklistLabels>
  className?: string
}) {
  const labels = {
    ...CHECKLIST_LABELS,
    ...(progress ? { progress } : null),
    ...custom,
  }
  const current = steps.find((s) => !s.done)?.id
  const done = steps.filter((s) => s.done).length
  return (
    <Card
      id={id}
      data-slot="checklist"
      className={cn("scroll-mt-20 gap-0 py-0", className)}
    >
      <CardHeader className="gap-1 border-b py-4 [.border-b]:pb-4">
        <CardTitle className="text-lg">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        <div className="mt-2 max-w-sm">
          <ProgressMeter
            label={labels.progress}
            value={done}
            max={steps.length}
            valueLabel={labels.count(done, steps.length)}
          />
        </div>
      </CardHeader>
      <CardContent className="px-0">
        <ol className="divide-y">
          {steps.map((step, index) => (
            <li key={step.id}>
              <details
                open={step.id === current}
                className="group/step [&_summary::-webkit-details-marker]:hidden"
              >
                <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 transition-colors outline-none hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset">
                  <span
                    aria-hidden
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium tabular-nums",
                      step.done &&
                        "border-transparent bg-success text-background"
                    )}
                  >
                    {step.done ? <CheckIcon className="size-3.5" /> : index + 1}
                  </span>
                  <span
                    className={cn(
                      "flex-1 font-medium",
                      step.done && "text-muted-foreground line-through"
                    )}
                  >
                    {step.title}
                    {step.done && (
                      <span className="sr-only"> {labels.done}</span>
                    )}
                  </span>
                  <ChevronDownIcon
                    aria-hidden
                    className="size-4 text-muted-foreground transition-transform group-open/step:rotate-180"
                  />
                </summary>
                <div className="px-4 pb-4 pl-13">{step.content}</div>
              </details>
            </li>
          ))}
        </ol>
      </CardContent>
      {footer && (
        <CardFooter className="justify-end bg-muted/30 py-2">
          {footer}
        </CardFooter>
      )}
    </Card>
  )
}
