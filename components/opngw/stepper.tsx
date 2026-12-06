import { CheckIcon } from "lucide-react"

import { cn } from "@/lib/utils"

export interface StepperLabels {
  /** Accessible name of the list. */
  label: string
  /** Read after a finished step's name. */
  done: string
}

export const STEPPER_LABELS: StepperLabels = {
  label: "Progress",
  done: "(done)",
}

/**
 * The steps of a wizard page as an ordered list: done steps checked, the current one highlighted
 * and marked `aria-current="step"`. Horizontal from `sm` up and vertical on phones, or always
 * vertical with `orientation="vertical"`.
 */
export function Stepper({
  steps,
  current,
  label,
  orientation = "responsive",
  labels: custom,
  className,
}: {
  /** The step names in order. */
  steps: React.ReactNode[]
  /** Index of the current step (0-based); steps before it count as done. */
  current: number
  /** @deprecated Use `labels.label`. */
  label?: string
  /** `responsive` is vertical below `sm` and horizontal above. */
  orientation?: "responsive" | "vertical"
  /** Texts; see `STEPPER_LABELS`. */
  labels?: Partial<StepperLabels>
  className?: string
}) {
  const labels = {
    ...STEPPER_LABELS,
    ...(label ? { label } : null),
    ...custom,
  }
  const horizontal = orientation === "responsive"
  return (
    <ol
      aria-label={labels.label}
      data-slot="stepper"
      className={cn(
        "flex flex-col gap-3",
        horizontal && "sm:flex-row sm:items-center sm:gap-2",
        className
      )}
    >
      {steps.map((step, i) => (
        <li
          key={i}
          aria-current={i === current ? "step" : undefined}
          data-state={i < current ? "done" : i === current ? "current" : "todo"}
          className={cn(
            "flex min-w-0 items-center gap-2",
            horizontal && "sm:flex-1"
          )}
        >
          <span
            aria-hidden
            className={cn(
              "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium tabular-nums",
              i < current && "border-transparent bg-success text-background",
              i === current &&
                "border-transparent bg-primary text-primary-foreground"
            )}
          >
            {i < current ? <CheckIcon className="size-3.5" /> : i + 1}
          </span>
          <span
            className={cn(
              "min-w-0 text-sm",
              i === current ? "font-medium" : "text-muted-foreground"
            )}
          >
            {step}
            {i < current && <span className="sr-only"> {labels.done}</span>}
          </span>
          {horizontal && i < steps.length - 1 && (
            <span
              aria-hidden
              className="hidden h-px min-w-4 flex-1 bg-border sm:block"
            />
          )}
        </li>
      ))}
    </ol>
  )
}
