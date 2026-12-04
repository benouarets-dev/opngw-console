"use client"

import { AlertCircleIcon, DownloadIcon } from "lucide-react"
import * as React from "react"
import { requestFormReset, useFormStatus } from "react-dom"
import { toast } from "sonner"

import { SecretValue } from "@/components/opngw/secret-value"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

/** What an action returns: success, an error to show, or a one-time secret or file. */
export interface FormState {
  ok?: boolean
  error?: string
  /** One-time secret to show after success (token, invitation link). */
  secret?: string
  /** One-time file to save after success (exported key). */
  download?: { name: string; type: string; base64: string }
}

/** The texts of an action form; every one has an English default. */
export interface ActionFormLabels {
  confirmTitle: string
  cancel: string
  /** Toast after success. */
  saved: string
  secretTitle: string
  secretDescription: string
  downloadOnce: string
  /** Name of the secret's copy button. */
  copy?: string
}

export const ACTION_FORM_LABELS: ActionFormLabels = {
  confirmTitle: "Are you sure?",
  cancel: "Cancel",
  saved: "Saved",
  secretTitle: "Secret value",
  secretDescription: "Copy it now – it is shown only once.",
  downloadOnce:
    "Save this file now – it is offered only once. Reload the page afterwards.",
  copy: "Copy",
}

/**
 * A Server Action (or any async function) as `useActionState` calls it: bind the ids first.
 * Return `{ ok: true }` on success or `{ error }` to show it.
 */
export type Action = (
  state: FormState,
  formData: FormData
) => Promise<FormState>

type ButtonProps = React.ComponentProps<typeof Button>

/** Whether the surrounding action form's action is running (null outside an action form). */
const PendingContext = React.createContext<boolean | null>(null)

/** Pending from the action form, or from `useFormStatus` in a plain `<form action>`. */
function usePending() {
  const status = useFormStatus()
  return React.useContext(PendingContext) ?? status.pending
}

/** The submit button of an action form: disabled with a spinner while the action runs. */
export function SubmitButton({
  children,
  pendingLabel,
  variant,
  size,
  className,
}: {
  children: React.ReactNode
  pendingLabel?: string
  variant?: ButtonProps["variant"]
  size?: ButtonProps["size"]
  className?: string
}) {
  const pending = usePending()
  return (
    <Button
      type="submit"
      disabled={pending}
      variant={variant}
      size={size}
      className={className}
    >
      {pending && <Spinner data-icon="inline-start" />}
      {pending && pendingLabel ? pendingLabel : children}
    </Button>
  )
}

function ConfirmSubmit({
  children,
  confirm,
  confirmLabel,
  form,
  variant,
  size,
  className,
  destructive = variant === "destructive",
  labels,
}: {
  children: React.ReactNode
  confirm: string
  confirmLabel?: React.ReactNode
  form: React.RefObject<HTMLFormElement | null>
  variant?: ButtonProps["variant"]
  size?: ButtonProps["size"]
  className?: string
  /** A destructive confirmation, also when the trigger itself is a plain icon. */
  destructive?: boolean
  labels: ActionFormLabels
}) {
  const pending = usePending()
  // Controlled, so the dialog is closed before the form submits (focus returns to the form).
  const [open, setOpen] = React.useState(false)
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger
        render={
          <Button
            type="button"
            disabled={pending}
            variant={variant}
            size={size}
            className={className}
          />
        }
      >
        {pending && <Spinner data-icon="inline-start" />}
        {children}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{labels.confirmTitle}</AlertDialogTitle>
          <AlertDialogDescription>{confirm}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{labels.cancel}</AlertDialogCancel>
          <AlertDialogAction
            variant={destructive ? "destructive" : "default"}
            onClick={() => {
              setOpen(false)
              form.current?.requestSubmit()
            }}
          >
            {confirmLabel ?? children}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** The result of an action: error alert, one-time secret or one-time download. */
function Outcome({
  state,
  labels,
}: {
  state: FormState
  labels: ActionFormLabels
}) {
  return (
    <>
      {state.error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      {state.secret && (
        <SecretValue
          value={state.secret}
          title={labels.secretTitle}
          description={labels.secretDescription}
          copyLabel={labels.copy}
        />
      )}
      {state.download && (
        <Alert>
          <DownloadIcon />
          <AlertDescription className="flex flex-wrap items-center gap-3">
            <span>{labels.downloadOnce}</span>
            <Button
              size="sm"
              variant="outline"
              nativeButton={false}
              render={
                <a
                  href={`data:${state.download.type};base64,${state.download.base64}`}
                  download={state.download.name}
                />
              }
            >
              <DownloadIcon />
              {state.download.name}
            </Button>
          </AlertDescription>
        </Alert>
      )}
    </>
  )
}

/**
 * A form that runs a Server Action: fields as children, a submit button (optionally confirmed),
 * the error, secret or download it returns, and a toast on success (mount the shadcn `Toaster`).
 * With `title` it is a settings card (Vercel style): header, fields, footer with the hint on the
 * left and the button on the right.
 */
export function ActionForm({
  action,
  children,
  submit,
  pendingLabel,
  success,
  variant,
  size,
  confirm,
  confirmLabel,
  hideSubmit,
  onSuccess,
  className,
  title,
  description,
  hint,
  danger,
  icon,
  layout,
  labels: custom,
}: {
  action: Action
  children?: React.ReactNode
  submit: React.ReactNode
  pendingLabel?: string
  /** Toast after success; defaults to "Saved", `false` for none. */
  success?: string | false
  variant?: ButtonProps["variant"]
  size?: ButtonProps["size"]
  /** Asks before submitting (irreversible actions). */
  confirm?: string
  confirmLabel?: React.ReactNode
  hideSubmit?: boolean
  onSuccess?: () => void
  className?: string
  /** Renders the form as a settings card. */
  title?: React.ReactNode
  description?: React.ReactNode
  /** Help text in the card footer. */
  hint?: React.ReactNode
  /** A destructive card (danger zone). */
  danger?: boolean
  /** An icon-only submit (row actions): `submit` becomes its tooltip and accessible name. */
  icon?: React.ReactNode
  /**
   * Lays the form out yourself (create pages): receives the outcome (error, one-time secret), the
   * submit button and whether the action succeeded with something to show (`done`).
   */
  layout?: (parts: {
    outcome: React.ReactNode
    button: React.ReactNode
    done: boolean
  }) => React.ReactNode
  labels?: Partial<ActionFormLabels>
}) {
  const labels = { ...ACTION_FORM_LABELS, ...custom }
  const form = React.useRef<HTMLFormElement>(null)
  const [state, run, pending] = React.useActionState(
    async (previous: FormState, data: FormData) => {
      const next = await action(previous, data)
      if (next.ok) {
        // Clear the fields only after success (back to their defaults, which a revalidated page
        // may have updated); after an error they keep what the user typed.
        const element = form.current
        if (element) React.startTransition(() => requestFormReset(element))
        if (!next.secret && !next.download) {
          if (success !== false) toast.success(success ?? labels.saved)
          onSuccess?.()
        }
      }
      return next
    },
    {} as FormState
  )
  // Submits through onSubmit instead of `<form action>`: React resets a form after every action,
  // also a failed one. The `action` prop stays only as a guard against a submit before hydration;
  // React does not call it once onSubmit prevented the default.
  const submitForm = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const submitter = (event.nativeEvent as SubmitEvent).submitter
    const data = new FormData(event.currentTarget, submitter)
    React.startTransition(() => run(data))
  }
  const label = icon ? (
    <>
      {icon}
      <span className="sr-only">{submit}</span>
    </>
  ) : (
    submit
  )
  // Icon actions have no background; a destructive one shows only a red icon.
  const quietDanger = Boolean(icon) && variant === "destructive"
  const buttonVariant = quietDanger
    ? "ghost"
    : icon
      ? (variant ?? "ghost")
      : variant
  const buttonClass = quietDanger
    ? "text-destructive hover:bg-transparent hover:text-destructive/70 dark:hover:bg-transparent"
    : undefined
  const buttonSize = icon ? (size ?? "icon-sm") : size
  const control = hideSubmit ? null : confirm ? (
    <ConfirmSubmit
      confirm={confirm}
      confirmLabel={confirmLabel ?? (icon ? submit : undefined)}
      form={form}
      variant={buttonVariant}
      size={buttonSize}
      className={buttonClass}
      destructive={variant === "destructive"}
      labels={labels}
    >
      {label}
    </ConfirmSubmit>
  ) : (
    <SubmitButton
      pendingLabel={icon ? undefined : pendingLabel}
      variant={buttonVariant}
      size={buttonSize}
      className={buttonClass}
    >
      {label}
    </SubmitButton>
  )
  const button =
    icon && control ? (
      <Tooltip>
        <TooltipTrigger render={<span className="inline-flex" />}>
          {control}
        </TooltipTrigger>
        <TooltipContent>{submit}</TooltipContent>
      </Tooltip>
    ) : (
      control
    )

  if (title) {
    return (
      <PendingContext value={pending}>
        <form
          ref={form}
          action={run}
          onSubmit={submitForm}
          className={className}
        >
          <Card className={cn(danger && "border-destructive/40")}>
            <CardHeader>
              <CardTitle>{title}</CardTitle>
              {description && <CardDescription>{description}</CardDescription>}
            </CardHeader>
            {(children || state.error || state.secret || state.download) && (
              <CardContent className="flex flex-col gap-4">
                {children}
                <Outcome state={state} labels={labels} />
              </CardContent>
            )}
            <CardFooter
              className={cn(
                "justify-between gap-4 border-t bg-muted/30",
                danger && "bg-destructive/5"
              )}
            >
              <p className="text-sm text-muted-foreground">{hint}</p>
              {button}
            </CardFooter>
          </Card>
        </form>
      </PendingContext>
    )
  }
  return (
    <PendingContext value={pending}>
      <form
        ref={form}
        action={run}
        onSubmit={submitForm}
        className={cn("flex flex-col gap-4", className)}
      >
        {layout ? (
          layout({
            outcome: <Outcome state={state} labels={labels} />,
            button,
            done: Boolean(state.ok && (state.secret || state.download)),
          })
        ) : (
          <>
            {children}
            <Outcome state={state} labels={labels} />
            {button}
          </>
        )}
      </form>
    </PendingContext>
  )
}
