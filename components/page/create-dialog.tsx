"use client"

import { PlusIcon } from "lucide-react"
import * as React from "react"

import { type Action, ActionForm } from "@/components/page/action-form"
import { Button } from "@/components/ui/button"
import { FieldLegend, FieldSet } from "@/components/ui/field"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"

/**
 * A "New …" button that opens a form: a dialog for short forms, a sheet on the right for long ones
 * (`wide`). Closes on success unless the action returns a one-time secret or download.
 */
export function CreateDialog({
  trigger,
  title,
  description,
  action,
  submit,
  children,
  sections,
  wide: wideProp,
  variant = "default",
  size,
  icon = true,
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
  /** A sheet for long forms with sections. */
  wide?: boolean
  variant?: React.ComponentProps<typeof Button>["variant"]
  /** Trigger size, e.g. `sm` inside cards and table rows. */
  size?: React.ComponentProps<typeof Button>["size"]
  /** Leading icon of the trigger: a plus by default, another icon, or `false` for none. */
  icon?: boolean | React.ReactElement
}) {
  const [open, setOpen] = React.useState(false)
  const wide = wideProp || Boolean(sections)
  const button = (
    <Button variant={variant} size={size}>
      {icon === true ? <PlusIcon data-icon="inline-start" /> : icon || null}
      {trigger}
    </Button>
  )
  const form = (
    <ActionForm
      action={action}
      submit={submit}
      onSuccess={() => setOpen(false)}
      className={wide ? "px-4 pb-4" : undefined}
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
  )
  if (wide) {
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger render={button} />
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>{title}</SheetTitle>
            {description && <SheetDescription>{description}</SheetDescription>}
          </SheetHeader>
          {form}
        </SheetContent>
      </Sheet>
    )
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={button} />
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {form}
      </DialogContent>
    </Dialog>
  )
}
