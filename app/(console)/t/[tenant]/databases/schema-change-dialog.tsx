"use client"

import {
  AlertCircleIcon,
  ArrowLeftIcon,
  CheckIcon,
  EyeIcon,
  LockIcon,
} from "lucide-react"
import { useRouter } from "next/navigation"
import * as React from "react"

import { Code } from "@/components/app/code"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/lib/i18n/client"

import type { SchemaChangeState } from "./schema-actions"

type ChangeAction = (
  state: SchemaChangeState,
  formData: FormData
) => Promise<SchemaChangeState>

/**
 * A schema change in a dialog (opngw ADR-0126 addendum): the form runs a dry run first and shows
 * the generated SQL; only "Apply" runs it. Without deploy rights the SQL can be previewed but not
 * applied. Closing after an applied change reloads the page's schema.
 */
export function SchemaChangeDialog({
  trigger,
  icon,
  iconOnly = false,
  destructive = false,
  title,
  description,
  action,
  deploy,
  children,
}: {
  trigger: string
  icon: React.ReactElement
  /** A small icon button with the trigger as its tooltip (row actions). */
  iconOnly?: boolean
  destructive?: boolean
  title: string
  description?: React.ReactNode
  /** `changeSchema` bound to the database and the change. */
  action: ChangeAction
  /** May apply (config:deploy); otherwise only the preview runs. */
  deploy: boolean
  /** The change's fields; a drop has none. */
  children?: React.ReactNode
}) {
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const applied = React.useRef(false)
  const button = iconOnly ? (
    <Button
      variant="ghost"
      size="icon-sm"
      className={destructive ? "text-destructive" : undefined}
    >
      {icon}
      <span className="sr-only">{trigger}</span>
    </Button>
  ) : (
    <Button variant="outline" size="sm">
      {icon}
      {trigger}
    </Button>
  )
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next && applied.current) {
          applied.current = false
          router.refresh()
        }
      }}
    >
      {iconOnly ? (
        <Tooltip>
          <TooltipTrigger render={<DialogTrigger render={button} />} />
          <TooltipContent>{trigger}</TooltipContent>
        </Tooltip>
      ) : (
        <DialogTrigger render={button} />
      )}
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <ChangeForm
          action={action}
          deploy={deploy}
          destructive={destructive}
          onApplied={() => {
            applied.current = true
          }}
        >
          {children}
        </ChangeForm>
      </DialogContent>
    </Dialog>
  )
}

/** The dialog's form; it mounts with the dialog, so every opening starts with the fields. */
function ChangeForm({
  action,
  deploy,
  destructive,
  onApplied,
  children,
}: {
  action: ChangeAction
  deploy: boolean
  destructive: boolean
  onApplied: () => void
  children?: React.ReactNode
}) {
  const { t } = useI18n()
  const [state, dispatch, pending] = React.useActionState(
    async (previous: SchemaChangeState, formData: FormData) => {
      const next = await action(previous, formData)
      if (next.applied) onApplied()
      return next
    },
    {}
  )
  // "Back" returns to the fields; the next preview replaces the state again.
  const [editing, setEditing] = React.useState(true)
  const result = !editing && Boolean(state.preview || state.applied)
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    // Dispatched by hand (not as the form's action) so the fields keep their values for "Apply".
    const submitter = (event.nativeEvent as SubmitEvent).submitter
    const data = new FormData(event.currentTarget, submitter)
    setEditing(false)
    React.startTransition(() => dispatch(data))
  }
  const canApply = deploy && !state.forbidden
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div hidden={result} className="flex flex-col gap-4">
        {children}
        {!state.preview && state.error && (
          <Alert variant="destructive">
            <AlertCircleIcon />
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}
      </div>
      {result && state.applied && (
        <>
          <Alert>
            <CheckIcon />
            <AlertTitle>{t("schema.applied")}</AlertTitle>
            <AlertDescription>
              {state.applied.durationMs !== null
                ? t("schema.appliedIn", {
                    ms: state.applied.durationMs.toFixed(1),
                  })
                : t("schema.appliedHint")}
            </AlertDescription>
          </Alert>
          <Code
            value={state.applied.sql}
            language="sql"
            title={t("schema.appliedSql")}
            wrap
            contentClassName="max-h-72"
          />
        </>
      )}
      {result && !state.applied && state.preview && (
        <>
          <p className="text-sm text-muted-foreground">
            {t("schema.previewHint")}
          </p>
          <Code
            value={state.preview}
            language="sql"
            title={t("schema.generatedSql")}
            wrap
            contentClassName="max-h-72"
          />
          {state.error && (
            <Alert variant="destructive">
              {state.forbidden ? <LockIcon /> : <AlertCircleIcon />}
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          )}
          {!deploy && !state.forbidden && (
            <Alert>
              <LockIcon />
              <AlertDescription>{t("schema.previewOnly")}</AlertDescription>
            </Alert>
          )}
        </>
      )}
      <DialogFooter>
        {result && state.applied ? (
          <DialogClose render={<Button />}>{t("common.done")}</DialogClose>
        ) : result ? (
          <>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => setEditing(true)}
            >
              <ArrowLeftIcon data-icon="inline-start" />
              {t("common.back")}
            </Button>
            <Button
              type="submit"
              name="intent"
              value="apply"
              variant={destructive ? "destructive" : "default"}
              disabled={pending || !canApply}
            >
              {pending ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <CheckIcon data-icon="inline-start" />
              )}
              {t("schema.apply")}
            </Button>
          </>
        ) : (
          <>
            <DialogClose render={<Button type="button" variant="outline" />}>
              {t("common.cancel")}
            </DialogClose>
            <Button
              type="submit"
              name="intent"
              value="preview"
              disabled={pending}
            >
              {pending ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <EyeIcon data-icon="inline-start" />
              )}
              {t("schema.preview")}
            </Button>
          </>
        )}
      </DialogFooter>
    </form>
  )
}
