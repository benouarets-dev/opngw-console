"use client"

import { PlusIcon, XIcon } from "lucide-react"
import * as React from "react"

import { type Action, ActionForm } from "@/components/page/action-form"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { useI18n } from "@/lib/i18n/client"
import { cn } from "@/lib/utils"

/**
 * A "New …" button that opens the form as a full-height, full-width dialog: the steps as a table of
 * contents on the left (the current one follows the scrolling), the form in the middle with
 * numbered sections, cancel and submit in a footer that stays in view. Closes on success unless the
 * action returns a one-time secret or download.
 */
export function CreateDialog({
  trigger,
  title,
  description,
  action,
  submit,
  children,
  sections,
  wide: _wide,
  variant: variantProp = "default",
  size: sizeProp,
  icon: iconProp,
  compact,
  iconOnly,
}: {
  trigger: React.ReactNode
  title: string
  description?: React.ReactNode
  action: Action
  submit: React.ReactNode
  children?: React.ReactNode
  /** Parts of a long form, each under its own heading (implies `wide`). */
  sections?: {
    value: string
    label: React.ReactNode
    content: React.ReactNode
  }[]
  /** Kept for callers; every create dialog is full-screen now. */
  wide?: boolean
  variant?: React.ComponentProps<typeof Button>["variant"]
  /** Trigger size, e.g. `sm` inside cards and table rows. */
  size?: React.ComponentProps<typeof Button>["size"]
  /** Leading icon of the trigger: a plus by default, another icon, or `false` for none. */
  icon?: boolean | React.ReactElement
  /** A small outline trigger without icon, for card headers and table rows. */
  compact?: boolean
  /** Only the `icon` as a ghost button with `trigger` as tooltip and name (table row actions). */
  iconOnly?: boolean
}) {
  const { t } = useI18n()
  const [open, setOpen] = React.useState(false)
  const variant = compact ? "outline" : variantProp
  const size = compact ? "sm" : sizeProp
  const icon = iconProp ?? !compact
  const button = iconOnly ? (
    <Button variant="ghost" size="icon-sm">
      {icon}
      <span className="sr-only">{trigger}</span>
    </Button>
  ) : (
    <Button variant={variant} size={size}>
      {icon === true ? <PlusIcon data-icon="inline-start" /> : icon || null}
      {trigger}
    </Button>
  )
  const withTip = (el: React.ReactElement) =>
    iconOnly ? (
      <Tooltip>
        <TooltipTrigger render={el} />
        <TooltipContent>{trigger}</TooltipContent>
      </Tooltip>
    ) : (
      el
    )
  const steps = [
    ...(children
      ? [
          {
            value: "details",
            label: sections ? t("create.general") : title,
            content: children,
          },
        ]
      : []),
    ...(sections ?? []),
  ]
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {withTip(<DialogTrigger render={button} />)}
      <DialogContent
        showCloseButton={false}
        className="top-0 left-0 flex h-svh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 p-0 sm:max-w-none"
      >
        <StepsForm
          title={title}
          description={description}
          steps={steps}
          action={action}
          submit={submit}
          onDone={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  )
}

function StepsForm({
  title,
  description,
  steps,
  action,
  submit,
  onDone,
}: {
  title: string
  description?: React.ReactNode
  steps: { value: string; label: React.ReactNode; content: React.ReactNode }[]
  action: Action
  submit: React.ReactNode
  onDone: () => void
}) {
  const { t } = useI18n()
  const id = React.useId()
  const ids = steps.map((s) => `${id}-${s.value}`)
  const key = ids.join(" ")
  const [current, setCurrent] = React.useState<string | null>(null)
  // The scroll container follows the step at its top (listener attached by a ref callback).
  const track = React.useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return
      const onScroll = () => {
        const top = node.getBoundingClientRect().top + 120
        const list = key.split(" ")
        let found = list[0]
        for (const step of list) {
          const el = document.getElementById(step)
          if (el && el.getBoundingClientRect().top <= top) found = step
        }
        setCurrent(found)
      }
      node.addEventListener("scroll", onScroll, { passive: true })
      return () => node.removeEventListener("scroll", onScroll)
    },
    [key]
  )
  const active = current ?? ids[0]
  return (
    <ActionForm
      action={action}
      submit={submit}
      onSuccess={onDone}
      className="flex h-full min-h-0 flex-col gap-0"
      footer={(button) => (
        <div className="shrink-0 border-t bg-background py-3">
          <div className="mx-auto flex w-full max-w-5xl items-center justify-end gap-2 px-4 lg:px-8">
            <DialogClose render={<Button type="button" variant="outline" />}>
              {t("common.cancel")}
            </DialogClose>
            {button}
          </div>
        </div>
      )}
    >
      <header className="shrink-0 border-b">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center gap-3 px-4 lg:px-8">
          <div className="flex min-w-0 flex-1 flex-col">
            <DialogTitle className="truncate text-base">{title}</DialogTitle>
            {description && (
              <DialogDescription className="truncate text-xs">
                {description}
              </DialogDescription>
            )}
          </div>
          <DialogClose
            render={<Button type="button" variant="ghost" size="icon-sm" />}
            aria-label={t("common.close")}
          >
            <XIcon />
          </DialogClose>
        </div>
      </header>
      <div ref={track} className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto grid w-full max-w-5xl gap-10 px-4 py-10 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-12 lg:px-8">
          <nav aria-label={title} className="hidden lg:block">
            <ol className="sticky top-0 flex flex-col gap-1">
              {steps.map((step, index) => {
                const on = active === ids[index]
                return (
                  <li key={step.value}>
                    <a
                      href={`#${ids[index]}`}
                      aria-current={on ? "step" : undefined}
                      onClick={(event) => {
                        event.preventDefault()
                        setCurrent(ids[index])
                        document.getElementById(ids[index])?.scrollIntoView({
                          behavior: "smooth",
                          block: "start",
                        })
                      }}
                      className={cn(
                        "flex items-center gap-3 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground",
                        on && "font-medium text-foreground"
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs tabular-nums",
                          on &&
                            "border-foreground bg-foreground text-background"
                        )}
                      >
                        {index + 1}
                      </span>
                      <span className="truncate">{step.label}</span>
                    </a>
                  </li>
                )
              })}
            </ol>
          </nav>
          <div className="flex min-w-0 flex-col gap-12">
            {steps.map((step, index) => (
              <section
                key={step.value}
                id={ids[index]}
                aria-labelledby={`${ids[index]}-title`}
                className="flex scroll-mt-8 flex-col gap-5"
              >
                <h3
                  id={`${ids[index]}-title`}
                  className="flex items-center gap-3 text-lg font-semibold tracking-tight"
                >
                  <span className="flex size-7 items-center justify-center rounded-full border text-sm font-medium text-muted-foreground tabular-nums">
                    {index + 1}
                  </span>
                  {step.label}
                </h3>
                <div className="flex flex-col gap-4">{step.content}</div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </ActionForm>
  )
}
