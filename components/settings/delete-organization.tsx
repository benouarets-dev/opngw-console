"use client"

import { Trash2Icon } from "lucide-react"
import * as React from "react"

import type { DeleteOrganizationState } from "@/app/(console)/settings/actions"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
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
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useI18n } from "@/lib/i18n/client"
import type { MessageKey } from "@/lib/i18n/en"
import type { DeletionBlocker } from "@/lib/types"

/** Labels of the known blocker kinds; unknown kinds show their raw name. */
const KINDS: Record<string, MessageKey> = {
  applications: "orgDelete.kind.applications",
  postgres: "orgDelete.kind.postgres",
  databases: "orgDelete.kind.databases",
  buckets: "orgDelete.kind.buckets",
  managed_dns_records: "orgDelete.kind.managedDnsRecords",
  registry_repositories: "orgDelete.kind.registryRepositories",
  github_installations: "orgDelete.kind.githubInstallations",
  domains: "orgDelete.kind.domains",
}

type DeleteAction = (
  state: DeleteOrganizationState,
  formData: FormData
) => Promise<DeleteOrganizationState>

/**
 * "Delete organization" with its confirmation dialog: lists what the organization still holds,
 * asks for cascade when it holds anything, and enables the button only once the slug is typed.
 * `blockers` is null when they could not be read; the cascade box is then offered, not required.
 */
export function DeleteOrganization({
  slug,
  name,
  blockers: initial,
  action,
}: {
  slug: string
  name: string
  blockers: DeletionBlocker[] | null
  action: DeleteAction
}) {
  const { t } = useI18n()
  const [state, formAction, pending] = React.useActionState(action, {})
  const [typed, setTyped] = React.useState("")
  const [cascade, setCascade] = React.useState(false)
  const blockers = state.blockers ?? initial
  const needsCascade = blockers === null || blockers.length > 0
  const ready = typed === slug && (!blockers?.length || cascade) && !pending
  const id = `delete-org-${slug}`
  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) {
          setTyped("")
          setCascade(false)
        }
      }}
    >
      <DialogTrigger
        render={
          <Button variant="destructive">
            <Trash2Icon data-icon="inline-start" />
            {t("orgDelete.action")}
          </Button>
        }
      />
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("orgDelete.title", { name })}</DialogTitle>
          <DialogDescription>{t("orgDelete.description")}</DialogDescription>
        </DialogHeader>
        <form action={formAction} className="flex flex-col gap-4">
          {blockers === null ? (
            <p className="text-sm text-muted-foreground">
              {t("orgDelete.blockersUnknown")}
            </p>
          ) : blockers.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("orgDelete.empty")}
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="text-sm">{t("orgDelete.blockers")}</p>
              <ul className="flex flex-col divide-y rounded-lg border text-sm">
                {blockers.map((b) => (
                  <li
                    key={b.kind}
                    className="flex items-center justify-between gap-4 px-3 py-2"
                  >
                    <span>
                      {b.kind in KINDS ? (
                        t(KINDS[b.kind])
                      ) : (
                        <code className="font-mono text-xs">{b.kind}</code>
                      )}
                    </span>
                    <span className="font-mono tabular-nums">{b.count}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {needsCascade && (
            <Field orientation="horizontal">
              <Checkbox
                id={`${id}-cascade`}
                checked={cascade}
                onCheckedChange={(checked) => setCascade(checked === true)}
              />
              <FieldContent>
                <FieldLabel htmlFor={`${id}-cascade`} className="font-normal">
                  {t("orgDelete.cascade")}
                </FieldLabel>
                <FieldDescription>
                  {t("orgDelete.cascadeHint")}
                </FieldDescription>
              </FieldContent>
            </Field>
          )}
          <input type="hidden" name="cascade" value={String(cascade)} />
          <Field>
            <FieldLabel htmlFor={`${id}-confirm`}>
              {t("orgDelete.type", { slug })}
            </FieldLabel>
            <Input
              id={`${id}-confirm`}
              name="confirm"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              required
              autoComplete="off"
              spellCheck={false}
              className="font-mono"
            />
          </Field>
          {state.error && (
            <Alert variant="destructive">
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <DialogClose
              render={<Button variant="outline">{t("common.cancel")}</Button>}
            />
            <Button type="submit" variant="destructive" disabled={!ready}>
              <Trash2Icon data-icon="inline-start" />
              {pending ? t("orgDelete.deleting") : t("orgDelete.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
