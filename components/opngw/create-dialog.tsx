"use client"

import { PlusIcon } from "lucide-react"
import * as React from "react"

import {
  type Action,
  ActionForm,
  type ActionFormLabels,
} from "@/components/opngw/action-form"
import { Button } from "@/components/ui/button"
import { FieldLegend, FieldSet } from "@/components/ui/field"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

/**
 * A button that opens a short form in a dialog: row and card actions, edits, small additions.
 * New resources get a create page of their own (`CreateFlow`, linked with `NewButton`). Closes on
 * success unless the action returns a one-time secret or download.
 */
export function CreateDialog({
  trigger,
  title,
  description,
  action,
  submit,
  children,
  sections,
  variant: variantProp = "default",
  size: sizeProp,
  icon: iconProp,
  compact,
  iconOnly,
  labels,
}: {
  /** The trigger's text (the tooltip and name with `iconOnly`). */
  trigger: React.ReactNode
  /** The dialog title. */
  title: string
  /** A muted text under the dialog title. */
  description?: React.ReactNode
  /** The Server Action the form runs; the dialog closes on success. */
  action: Action
  /** The submit button's text. */
  submit: React.ReactNode
  /** The fields of the form. */
  children?: React.ReactNode
  /** Parts of a long form, each under its own heading (implies `wide`). */
  sections?: {
    value: string
    label: React.ReactNode
    content: React.ReactNode
  }[]
  /** The trigger's button variant. */
  variant?: React.ComponentProps<typeof Button>["variant"]
  /** Trigger size, e.g. `sm` inside cards and table rows. */
  size?: React.ComponentProps<typeof Button>["size"]
  /** Leading icon of the trigger: a plus by default, another icon, or `false` for none. */
  icon?: boolean | React.ReactElement
  /** A small outline trigger without icon, for card headers and table rows. */
  compact?: boolean
  /** Only the `icon` as a ghost button with `trigger` as tooltip and name (table row actions). */
  iconOnly?: boolean
  /** Texts of the inner action form; see `ACTION_FORM_LABELS`. */
  labels?: Partial<ActionFormLabels>
}) {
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
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {withTip(<DialogTrigger render={button} />)}
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <ActionForm
          action={action}
          submit={submit}
          onSuccess={() => setOpen(false)}
          labels={labels}
        >
          {children}
          {sections?.map((section) => (
            <FieldSet
              key={section.value}
              className="gap-4 border-t pt-4 first:border-t-0 first:pt-0"
            >
              <FieldLegend>{section.label}</FieldLegend>
              {section.content}
            </FieldSet>
          ))}
        </ActionForm>
      </DialogContent>
    </Dialog>
  )
}
