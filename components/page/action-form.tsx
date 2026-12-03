"use client"

import { AlertCircleIcon, DownloadIcon } from "lucide-react"
import * as React from "react"
import { useFormStatus } from "react-dom"
import { toast } from "sonner"

import { SecretValue } from "@/components/page/secret-value"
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
import { useI18n } from "@/lib/i18n/client"
import type { FormState } from "@/lib/types"
import { cn } from "@/lib/utils"

/** A Server Action as `useActionState` calls it (bind the ids first). */
export type Action = (
  state: FormState,
  formData: FormData
) => Promise<FormState>

type ButtonProps = React.ComponentProps<typeof Button>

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
  const { pending } = useFormStatus()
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
}) {
  const { t } = useI18n()
  const { pending } = useFormStatus()
  return (
    <AlertDialog>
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
          <AlertDialogTitle>{t("common.confirmTitle")}</AlertDialogTitle>
          <AlertDialogDescription>{confirm}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant={destructive ? "destructive" : "default"}
            onClick={() => form.current?.requestSubmit()}
          >
            {confirmLabel ?? children}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** The result of an action: error alert, one-time secret or one-time download. */
function Outcome({ state }: { state: FormState }) {
  const { t } = useI18n()
  return (
    <>
      {state.error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      {state.secret && <SecretValue value={state.secret} />}
      {state.download && (
        <Alert>
          <DownloadIcon />
          <AlertDescription className="flex flex-wrap items-center gap-3">
            <span>{t("common.downloadOnce")}</span>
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
 * the error, secret or download it returns, and a toast on success. With `title` it is a settings
 * card (Vercel style): header, fields, footer with the hint on the left and the button on the right.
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
}) {
  const { t } = useI18n()
  const form = React.useRef<HTMLFormElement>(null)
  const [state, run] = React.useActionState(
    async (previous: FormState, data: FormData) => {
      const next = await action(previous, data)
      if (next.ok && !next.secret && !next.download) {
        if (success !== false) toast.success(success ?? t("common.saved"))
        onSuccess?.()
      }
      return next
    },
    {} as FormState
  )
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
      <form ref={form} action={run} className={className}>
        <Card className={cn(danger && "border-destructive/40")}>
          <CardHeader>
            <CardTitle>{title}</CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </CardHeader>
          {(children || state.error || state.secret || state.download) && (
            <CardContent className="flex flex-col gap-4">
              {children}
              <Outcome state={state} />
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
    )
  }
  return (
    <form
      ref={form}
      action={run}
      className={cn("flex flex-col gap-4", className)}
    >
      {layout ? (
        layout({
          outcome: <Outcome state={state} />,
          button,
          done: Boolean(state.ok && (state.secret || state.download)),
        })
      ) : (
        <>
          {children}
          <Outcome state={state} />
          {button}
        </>
      )}
    </form>
  )
}
