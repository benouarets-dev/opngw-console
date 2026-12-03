import { CheckIcon } from "lucide-react"

import { cn } from "@/lib/utils"

/** The steps of a wizard page: done steps checked, the current one highlighted. */
export function Stepper({
  steps,
  current,
  label,
}: {
  steps: React.ReactNode[]
  /** Index of the current step (0-based). */
  current: number
  /** Accessible name of the list. */
  label: string
}) {
  return (
    <ol
      aria-label={label}
      className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-2"
    >
      {steps.map((step, i) => (
        <li
          key={i}
          aria-current={i === current ? "step" : undefined}
          className="flex items-center gap-2 sm:flex-1"
        >
          <span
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
              "text-sm",
              i === current ? "font-medium" : "text-muted-foreground"
            )}
          >
            {step}
          </span>
          {i < steps.length - 1 && (
            <span
              aria-hidden
              className="hidden h-px flex-1 bg-border sm:block"
            />
          )}
        </li>
      ))}
    </ol>
  )
}
