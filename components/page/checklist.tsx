import { CheckIcon, ChevronDownIcon } from "lucide-react"

import { ProgressMeter } from "@/components/page/form-controls"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { cn } from "@/lib/utils"

/**
 * A setup guide: progress, then numbered steps that open on click (native `<details>`, no script).
 * The first open step is the first one not done; done steps are checked and struck through.
 */
export function Checklist({
  title,
  description,
  progress,
  steps,
  footer,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  /** Label of the progress meter. */
  progress: string
  steps: {
    id: string
    title: React.ReactNode
    done: boolean
    content: React.ReactNode
  }[]
  /** E.g. a "Hide" button. */
  footer?: React.ReactNode
}) {
  const current = steps.find((s) => !s.done)?.id
  const done = steps.filter((s) => s.done).length
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="gap-1 border-b py-4 [.border-b]:pb-4">
        <CardTitle className="text-lg">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        <div className="mt-2 max-w-sm">
          <ProgressMeter
            label={progress}
            value={done}
            max={steps.length}
            valueLabel={`${done} / ${steps.length}`}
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
                <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50">
                  <span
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
                  </span>
                  <ChevronDownIcon className="size-4 text-muted-foreground transition-transform group-open/step:rotate-180" />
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
