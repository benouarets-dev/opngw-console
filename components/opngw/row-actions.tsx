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
  /** Shown but not selectable (e.g. missing permission). */
  disabled?: boolean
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
  /** Shown but not selectable (e.g. missing permission). */
  disabled?: boolean
}

/** One entry of a row's `…` menu. */
export type RowAction =
  | RunAction
  | {
      kind: "link"
      label: string
      href: string
      /** Opens in a new tab with a plain `<a>`. */
      external?: boolean
      /** Downloads the target with a plain `<a download>` (a file name, or `true`). */
      download?: string | boolean
      disabled?: boolean
    }
  | {
      /** Copies `value` (e.g. a share link) to the clipboard and confirms with a toast. */
      kind: "copy"
      label: string
      value: string
      /** Toast after copying; defaults to `labels.copied` ("Copied"). */
      success?: string
      disabled?: boolean
    }
  | FormAction

/**
 * The `…` menu of a table row: Server Actions (confirmed with an alert dialog when they are
 * irreversible), links and downloads, copying a value (a share link) and short forms in a dialog. Errors show as a toast (mount the shadcn
 * `Toaster`). `linkAs` takes a framework link (e.g. Next.js `Link`); it defaults to `<a>`.
 */
export function RowActions({
  actions,
  label = "Actions",
  linkAs: LinkAs = "a",
  labels: custom,
}: {
  /** The menu's entries; destructive ones follow a separator. Nothing renders without any. */
  actions: RowAction[]
  /** Accessible name of the menu button (e.g. the row's name). */
  label?: string
  /** A framework link (e.g. Next.js `Link`); defaults to `<a>`. */
  linkAs?: React.ElementType
  /** Texts of the dialogs and toasts; see `ACTION_FORM_LABELS`. */
  labels?: Partial<ActionFormLabels>
}) {
  const labels = { ...ACTION_FORM_LABELS, ...custom }
  const [pending, start] = React.useTransition()
  const [asking, setAsking] = React.useState<RunAction | null>(null)
  const [form, setForm] = React.useState<FormAction | null>(null)
  if (actions.length === 0) return null

  const run = (entry: RunAction) =>
    start(async () => {
      try {
        const result = await entry.action({}, new FormData())
        if (result.error) toast.error(result.error)
        else if (entry.success !== false)
          toast.success(entry.success ?? labels.saved)
      } catch (error) {
        // A thrown action (network, server crash) must not leave an unhandled rejection.
        toast.error(error instanceof Error ? error.message : String(error))
      }
    })

  const firstDestructive = actions.findIndex(
    (a) => (a.kind === undefined || a.kind === "run") && a.destructive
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
              aria-busy={pending || undefined}
            />
          }
        >
          {pending ? <Spinner /> : <MoreHorizontalIcon aria-hidden />}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-44">
          {actions.map((entry, index) => {
            if (entry.kind === "copy") {
              return (
                <DropdownMenuItem
                  key={entry.label}
                  disabled={entry.disabled}
                  onClick={() =>
                    navigator.clipboard.writeText(entry.value).then(
                      () =>
                        toast.success(
                          entry.success ?? labels.copied ?? "Copied"
                        ),
                      (error: unknown) =>
                        toast.error(
                          error instanceof Error ? error.message : String(error)
                        )
                    )
                  }
                >
                  {entry.label}
                </DropdownMenuItem>
              )
            }
            if (entry.kind === "link") {
              return (
                <DropdownMenuItem
                  key={entry.label}
                  disabled={entry.disabled}
                  render={
                    entry.download !== undefined && entry.download !== false ? (
                      <a
                        href={entry.href}
                        download={entry.download === true ? "" : entry.download}
                      />
                    ) : entry.external ? (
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
                  disabled={entry.disabled}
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
                  disabled={entry.disabled}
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
