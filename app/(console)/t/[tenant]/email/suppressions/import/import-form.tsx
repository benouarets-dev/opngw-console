"use client"

import { AlertCircleIcon } from "lucide-react"
import * as React from "react"

import { SubmitButton } from "@/components/app/action-form"
import { DataTable } from "@/components/opngw/data-table"
import { DetailList } from "@/components/opngw/detail-list"
import { StatusBadge } from "@/components/opngw/status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useI18n } from "@/lib/i18n/client"
import type { SuppressionImportState } from "@/lib/types"

/**
 * The bulk import form (ADR-0117 §6): the fields come from the server page; the Server Action
 * parses, sends the batches and returns the added-up result, shown under the form. Client code
 * only for the action's own result (which the shared action form does not show).
 */
export function ImportForm({
  action,
  submit,
  children,
}: {
  action: (
    state: SuppressionImportState,
    formData: FormData
  ) => Promise<SuppressionImportState>
  submit: string
  children: React.ReactNode
}) {
  const { t, locale } = useI18n()
  const [state, run] = React.useActionState(action, {})
  const number = new Intl.NumberFormat(locale)
  const result = state.result
  return (
    <div className="flex flex-col gap-6">
      <form action={run} className="flex flex-col gap-6">
        {children}
        {state.error && (
          <Alert variant="destructive">
            <AlertCircleIcon />
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}
        <div>
          <SubmitButton pendingLabel={t("email.import.running")}>
            {submit}
          </SubmitButton>
        </div>
      </form>
      {result && (
        <>
          <DetailList
            title={t("email.import.result")}
            columns={3}
            items={[
              {
                label: t("email.import.total"),
                value: number.format(result.total),
              },
              {
                label: t("email.import.processed"),
                value: number.format(result.processed),
              },
              {
                label: t("email.import.deduplicated"),
                value: number.format(result.deduplicated),
              },
              {
                label: t("email.import.invalid"),
                value: number.format(result.invalid),
              },
              {
                label: t("email.import.skipped"),
                value: number.format(result.skipped),
              },
              {
                label: t("email.import.errors"),
                value: number.format(result.errors),
              },
              ...(result.unsent > 0
                ? [
                    {
                      label: t("email.import.unsent"),
                      value: number.format(result.unsent),
                    },
                  ]
                : []),
            ]}
          />
          {result.failures.length > 0 && (
            <DataTable
              id="email-suppression-import-failures"
              columns={[
                { id: "line", header: t("email.import.line") },
                { id: "email", header: t("email.address") },
                { id: "status", header: t("common.status") },
                { id: "error", header: t("email.import.error") },
              ]}
              empty={t("common.empty")}
              rows={result.failures.map((f, i) => ({
                id: `${f.line}-${i}`,
                cells: {
                  line: number.format(f.line),
                  email: (
                    <code className="font-mono text-xs break-all">
                      {f.email || "–"}
                    </code>
                  ),
                  status: (
                    <StatusBadge
                      tone={f.status === "skipped" ? "neutral" : "danger"}
                    >
                      {t(`email.import.status.${f.status}`)}
                    </StatusBadge>
                  ),
                  error: (
                    <span className="text-xs text-muted-foreground">
                      {f.error ?? "–"}
                    </span>
                  ),
                },
              }))}
              footer={
                result.more > 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {t("email.import.more", {
                      count: number.format(result.more),
                    })}
                  </p>
                ) : undefined
              }
            />
          )}
        </>
      )}
    </div>
  )
}
