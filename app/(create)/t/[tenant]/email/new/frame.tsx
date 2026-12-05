import { XIcon } from "lucide-react"
import Link from "next/link"

import { Mark } from "@/components/brand"
import { Stepper } from "@/components/opngw/stepper"
import { Button } from "@/components/ui/button"

/**
 * The page of the email domain wizard: own route without the sidebar like the create flows, the
 * steps on top and the current step as one card. Unlike @opngw/create-flow every step is its own
 * URL (`?step=`), since the domain exists on the server from the second step on.
 */
export function WizardFrame({
  title,
  description,
  context,
  closeHref,
  closeLabel,
  steps,
  current,
  stepsLabel,
  step,
  stepDescription,
  children,
}: {
  title: string
  description: React.ReactNode
  context: React.ReactNode
  closeHref: string
  closeLabel: string
  steps: React.ReactNode[]
  current: number
  stepsLabel: string
  step: React.ReactNode
  stepDescription?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-svh flex-col bg-muted/40 dark:bg-background">
      <header className="flex h-16 shrink-0 items-center justify-between gap-4 px-4 lg:px-6">
        <Link
          href={closeHref}
          className="flex min-w-0 items-center gap-3 text-sm font-medium"
        >
          <Mark className="size-6 shrink-0" />
          <span className="truncate">{context}</span>
        </Link>
        <Button
          variant="ghost"
          size="icon-sm"
          nativeButton={false}
          aria-label={closeLabel}
          render={<Link href={closeHref} />}
        >
          <XIcon />
        </Button>
      </header>
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 pt-4 pb-16 lg:pt-8">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <Stepper steps={steps} current={current} label={stepsLabel} />
        <section className="flex flex-col gap-6 rounded-xl border bg-card p-6 shadow-xs lg:p-7">
          <div className="flex flex-col gap-1">
            <h2 className="font-medium">{step}</h2>
            {stepDescription && (
              <p className="text-sm text-muted-foreground">{stepDescription}</p>
            )}
          </div>
          {children}
        </section>
      </main>
    </div>
  )
}
