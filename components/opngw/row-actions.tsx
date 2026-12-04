"use client"

import { MoreHorizontalIcon } from "lucide-react"
import * as React from "react"
import { toast } from "sonner"

import {
  ACTION_FORM_LABELS,
  type Action,
  ActionForm,
  type ActionFormLabels,
} from "@/components/opngw/action-form"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Spinner } from "@/components/ui/spinner"

/** Runs a Server Action (bound to the row), after a confirmation when `confirm` is set. */
type RunAction = {
  kind?: "run"
  label: string
  action: Action
  confirm?: string
  destructive?: boolean
  /** Toast after success; defaults to "Saved", `false` for none. */
  success?: string | false
}

/** Opens a dialog with a form (fields as `fields`). */
type FormAction = {
  kind: "form"
  label: string
  title: string
  description?: React.ReactNode
  action: Action
  submit: string
  fields: React.ReactNode
}

/** One entry of a row's `…` menu. */
export type RowAction =
  | RunAction
  | { kind: "link"; label: string; href: string; external?: boolean }
  | FormAction

/**
 * The `…` menu of a table row: Server Actions (confirmed with an alert dialog when they are
 * irreversible), links and short forms in a dialog. Errors show as a toast (mount the shadcn
 * `Toaster`). `linkAs` takes a framework link (e.g. Next.js `Link`); it defaults to `<a>`.
 */
export function RowActions({
  actions,
  label = "Actions",
  linkAs: LinkAs = "a",
  labels: custom,
}: {
  actions: RowAction[]
  /** Accessible name of the menu button (e.g. the row's name). */
  label?: string
  linkAs?: React.ElementType
  labels?: Partial<ActionFormLabels>
}) {
  const labels = { ...ACTION_FORM_LABELS, ...custom }
  const [pending, start] = React.useTransition()
  const [asking, setAsking] = React.useState<RunAction | null>(null)
  const [form, setForm] = React.useState<FormAction | null>(null)
  if (actions.length === 0) return null

  const run = (entry: RunAction) =>
    start(async () => {
      const result = await entry.action({}, new FormData())
      if (result.error) toast.error(result.error)
      else if (entry.success !== false)
        toast.success(entry.success ?? labels.saved)
    })

  const firstDestructive = actions.findIndex(
    (a) => a.kind !== "link" && a.kind !== "form" && a.destructive
  )

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              disabled={pending}
              aria-label={label}
            />
          }
        >
          {pending ? <Spinner /> : <MoreHorizontalIcon />}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-44">
          {actions.map((entry, index) => {
            if (entry.kind === "link") {
              return (
                <DropdownMenuItem
                  key={entry.label}
                  render={
                    entry.external ? (
                      <a href={entry.href} target="_blank" rel="noreferrer" />
                    ) : (
                      <LinkAs href={entry.href} />
                    )
                  }
                >
                  {entry.label}
                </DropdownMenuItem>
              )
            }
            if (entry.kind === "form") {
              return (
                <DropdownMenuItem
                  key={entry.label}
                  onClick={() => setForm(entry)}
                >
                  {entry.label}
                </DropdownMenuItem>
              )
            }
            return (
              <React.Fragment key={entry.label}>
                {index > 0 && index === firstDestructive && (
                  <DropdownMenuSeparator />
                )}
                <DropdownMenuItem
                  variant={entry.destructive ? "destructive" : "default"}
                  onClick={() =>
                    entry.confirm ? setAsking(entry) : run(entry)
                  }
                >
                  {entry.label}
                </DropdownMenuItem>
              </React.Fragment>
            )
          })}
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog
        open={asking !== null}
        onOpenChange={(open) => !open && setAsking(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{labels.confirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>{asking?.confirm}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{labels.cancel}</AlertDialogCancel>
            <AlertDialogAction
              variant={asking?.destructive ? "destructive" : "default"}
              onClick={() => {
                if (asking) run(asking)
                setAsking(null)
              }}
            >
              {asking?.label}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Dialog
        open={form !== null}
        onOpenChange={(open) => !open && setForm(null)}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{form?.title}</DialogTitle>
            {form?.description && (
              <DialogDescription>{form.description}</DialogDescription>
            )}
          </DialogHeader>
          {form && (
            <ActionForm
              action={form.action}
              submit={form.submit}
              onSuccess={() => setForm(null)}
              labels={custom}
            >
              {form.fields}
            </ActionForm>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
