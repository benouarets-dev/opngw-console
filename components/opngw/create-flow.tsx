"use client"

import { ArrowRightIcon, XIcon } from "lucide-react"
import * as React from "react"

import {
  ACTION_FORM_LABELS,
  type Action,
  ActionForm,
  type ActionFormLabels,
} from "@/components/opngw/action-form"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** One step of a create flow: a card with its own title and fields. */
export type CreateStep = {
  value: string
  label: React.ReactNode
  description?: React.ReactNode
  content: React.ReactNode
}

/** The texts of a create flow; every one has an English default. */
export interface CreateFlowLabels extends ActionFormLabels {
  back: string
  next: string
  done: string
  close: string
}

export const CREATE_FLOW_LABELS: CreateFlowLabels = {
  ...ACTION_FORM_LABELS,
  back: "Back",
  next: "Next",
  done: "Done",
  close: "Close",
}

/**
 * The page of a create flow (own route, no sidebar): the flow's name on the left, one step at a
 * time as a card in the middle (Back / Next, submit on the last step), the steps on the right, all
 * on dashed guides. All fields stay in one form, so the last step submits every step; Next checks
 * the fields of the current step first. Leaves for `doneHref` on success unless the action returns
 * a one-time secret or download, which then stays on screen with a "Done" link.
 *
 * The header holds `brand` on the left (a logo, or an organization switcher) and `actions` next
 * to the close button. `linkAs` takes a framework link (e.g. Next.js `Link`); `onDone` navigates
 * after success (e.g. `router.push`), by default a full page load of `doneHref`.
 */
export function CreateFlow({
  title,
  description,
  context,
  steps,
  action,
  submit,
  cancelHref,
  doneHref = cancelHref,
  brand,
  actions,
  onDone,
  linkAs: LinkAs = "a",
  labels: custom,
}: {
  /** The page title, e.g. “New application”. */
  title: string
  /** A muted text under the title. */
  description?: React.ReactNode
  /** Where this is created (tenant, organization), shown when there is no `brand`. */
  context?: React.ReactNode
  /** The steps in order, each with its fields. */
  steps: CreateStep[]
  /** The Server Action that creates the resource. */
  action: Action
  /** The submit button's text on the last step. */
  submit: React.ReactNode
  /** Where “Cancel” and the close button lead. */
  cancelHref: string
  /** Where the flow leads after success; `cancelHref` by default. */
  doneHref?: string
  /** Left of the header: a logo or an organization switcher. */
  brand?: React.ReactNode
  /** Right of the header, before the close button (e.g. "Ask AI"). */
  actions?: React.ReactNode
  /** Navigation after success; defaults to loading `doneHref`. */
  onDone?: (href: string) => void
  /** A framework link (e.g. Next.js `Link`); defaults to `<a>`. */
  linkAs?: React.ElementType
  /** Texts; see `CREATE_FLOW_LABELS`. */
  labels?: Partial<CreateFlowLabels>
}) {
  const labels = { ...CREATE_FLOW_LABELS, ...custom }
  const [current, setCurrent] = React.useState(0)
  const [reached, setReached] = React.useState(0)
  const sections = React.useRef<(HTMLElement | null)[]>([])
  const last = current === steps.length - 1
  const step = steps[current]

  const go = (index: number) => {
    setCurrent(index)
    setReached((r) => Math.max(r, index))
  }
  // The fields of the current step must be valid before the next one opens.
  const next = () => {
    const fields =
      sections.current[current]?.querySelectorAll<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >("input, select, textarea") ?? []
    for (const field of fields) {
      if (!field.checkValidity()) {
        field.reportValidity()
        return
      }
    }
    go(current + 1)
  }

  return (
    <div className="relative flex min-h-svh flex-col bg-muted/40 dark:bg-background">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 hidden lg:grid lg:grid-cols-[1fr_40rem_1fr]"
      >
        <div />
        <div className="border-x border-dashed" />
        <div />
      </div>

      <header className="relative flex h-16 shrink-0 items-center justify-between gap-4 px-4 lg:px-6 [&>*:first-child]:min-w-0 [&>*:first-child]:shrink">
        {brand ?? (
          <LinkAs
            href={cancelHref}
            className="flex min-w-0 items-center gap-3 text-sm font-medium"
          >
            <span className="truncate">{context}</span>
          </LinkAs>
        )}
        <div className="flex shrink-0 items-center gap-1">
          {actions}
          <Button
            variant="ghost"
            size="icon-sm"
            nativeButton={false}
            aria-label={labels.close}
            render={<LinkAs href={cancelHref} />}
          >
            <XIcon />
          </Button>
        </div>
      </header>

      <main className="relative mt-6 border-dashed lg:mt-0 lg:border-y">
        <ActionForm
          action={action}
          submit={submit}
          success={false}
          labels={labels}
          onSuccess={() =>
            onDone ? onDone(doneHref) : window.location.assign(doneHref)
          }
          layout={({ outcome, button, done }) => (
            <div className="grid lg:grid-cols-[1fr_40rem_1fr]">
              <div className="px-4 pt-2 lg:px-10 lg:pt-10 lg:text-right">
                <h1 className="text-sm font-medium">{title}</h1>
                {description && (
                  <p className="mt-1 text-sm text-muted-foreground lg:ml-auto lg:max-w-64">
                    {description}
                  </p>
                )}
              </div>

              <div className="relative px-4 py-6 lg:px-8 lg:py-8">
                {[
                  "-top-1 -left-1",
                  "-top-1 -right-1",
                  "-bottom-1 -left-1",
                  "-bottom-1 -right-1",
                ].map((corner) => (
                  <span
                    key={corner}
                    aria-hidden
                    className={cn(
                      "absolute hidden size-2 rounded-[2px] border bg-background lg:block",
                      corner
                    )}
                  />
                ))}
                <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
                  <div
                    className="flex flex-col gap-6 p-6 lg:p-7"
                    onKeyDown={(event) => {
                      // Enter in a field moves on instead of submitting early.
                      if (
                        !last &&
                        event.key === "Enter" &&
                        event.target instanceof HTMLInputElement
                      ) {
                        event.preventDefault()
                        next()
                      }
                    }}
                  >
                    <div className="flex flex-col gap-1">
                      <h2 className="font-medium">{step.label}</h2>
                      {step.description && (
                        <p className="text-sm text-muted-foreground">
                          {step.description}
                        </p>
                      )}
                    </div>
                    {steps.map((s, index) => (
                      <section
                        key={s.value}
                        ref={(node) => {
                          sections.current[index] = node
                        }}
                        hidden={index !== current}
                        aria-label={
                          typeof s.label === "string" ? s.label : undefined
                        }
                        className="flex flex-col gap-4"
                      >
                        {s.content}
                      </section>
                    ))}
                    {outcome}
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t bg-muted/50 px-4 py-2.5">
                    {done ? (
                      <span />
                    ) : current === 0 ? (
                      <Button
                        variant="ghost"
                        nativeButton={false}
                        render={<LinkAs href={cancelHref} />}
                      >
                        {labels.cancel}
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => go(current - 1)}
                      >
                        {labels.back}
                      </Button>
                    )}
                    {done ? (
                      <Button
                        nativeButton={false}
                        render={<LinkAs href={doneHref} />}
                      >
                        {labels.done}
                      </Button>
                    ) : last ? (
                      button
                    ) : (
                      <Button type="button" onClick={next}>
                        {labels.next}
                        <ArrowRightIcon data-icon="inline-end" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {steps.length > 1 && (
                <nav aria-label={title} className="hidden px-10 pt-10 lg:block">
                  <ol className="flex flex-col gap-3">
                    {steps.map((s, index) => {
                      const on = index === current
                      const open = index <= reached && !done
                      return (
                        <li key={s.value}>
                          <button
                            type="button"
                            disabled={!open || on}
                            aria-current={on ? "step" : undefined}
                            onClick={() => setCurrent(index)}
                            className={cn(
                              "flex items-center gap-3 text-sm text-muted-foreground enabled:hover:text-foreground",
                              on && "font-medium text-foreground"
                            )}
                          >
                            <span
                              className={cn(
                                "size-1.5 rounded-full ring-1 ring-muted-foreground/60",
                                on && "bg-foreground ring-foreground"
                              )}
                            />
                            {s.label}
                          </button>
                        </li>
                      )
                    })}
                  </ol>
                </nav>
              )}
            </div>
          )}
        />
      </main>
    </div>
  )
}
