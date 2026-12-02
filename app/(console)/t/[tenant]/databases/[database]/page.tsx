import { BanIcon } from "lucide-react"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/action-form"
import { CreateDialog } from "@/components/create-dialog"
import { DataTable } from "@/components/data-table"
import { TextField } from "@/components/field"
import { PageHeader } from "@/components/page-header"
import { DetailLayout, Panel, SummaryRow } from "@/components/panel"
import { ApiError, control, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { DatabaseToken, HostedDatabase } from "@/lib/types"

import { createToken, deleteToken, restoreDatabase } from "../actions"

/** One database: its query address and the tokens that may use it. */
export default async function DatabasePage({
  params,
}: {
  params: Promise<{ tenant: string; database: string }>
}) {
  const { tenant, database: id } = await params
  const { entry } = await getTenant(tenant)
  let database: HostedDatabase
  try {
    database = await control<HostedDatabase>(
      `/tenants/${tenant}/databases/${id}`
    )
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  }
  const [t, locale, tokens] = await Promise.all([
    getT(),
    getLocale(),
    load<DatabaseToken[]>(`/tenants/${tenant}/databases/${id}/tokens`),
  ])
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  return (
    <>
      <PageHeader title={database.name} description={t("databases.queryHint")}>
        {writable && (
          <CreateDialog
            trigger={t("databases.newToken")}
            title={t("databases.newToken")}
            description={t("databases.newTokenHint")}
            action={createToken.bind(null, tenant, id)}
            submit={t("common.create")}
          >
            <TextField
              name="name"
              label={t("common.name")}
              required
              maxLength={100}
              placeholder="web"
            />
          </CreateDialog>
        )}
      </PageHeader>
      <DetailLayout
        rail={
          <>
            <Panel title={t("apps.configuration")}>
              <SummaryRow label="ID">
                <code className="text-xs">{database.id}</code>
              </SummaryRow>
              <SummaryRow label={t("databases.maxSize")}>
                {Math.round(database.max_bytes / 1024 / 1024)}
              </SummaryRow>
              <SummaryRow label={t("databases.created")}>
                {date.format(new Date(database.created_at))}
              </SummaryRow>
            </Panel>
            <Panel title={t("databases.restore")}>
              <div className="flex flex-col items-start gap-3 p-4 text-sm">
                <p className="text-muted-foreground">
                  {database.restored_to
                    ? `${t("databases.restoredTo")} ${date.format(new Date(database.restored_to))}`
                    : t("databases.restoreHint")}
                </p>
                {writable && (
                  <CreateDialog
                    compact
                    trigger={t("databases.restore")}
                    title={t("databases.restore")}
                    description={t("databases.restoreConfirm")}
                    action={restoreDatabase.bind(null, tenant, id)}
                    submit={t("databases.restore")}
                  >
                    <TextField
                      name="at"
                      type="datetime-local"
                      label={t("databases.restoreAt")}
                      required
                    />
                  </CreateDialog>
                )}
              </div>
            </Panel>
          </>
        }
      >
        <Panel title={t("databases.query")}>
          <div className="p-4">
            <code className="block rounded-md bg-muted p-3 text-xs break-all">
              POST /v1/databases/{database.id}/query
            </code>
          </div>
        </Panel>
        <Panel title={t("databases.tokens")}>
          <DataTable
            bare
            columns={[t("common.name"), t("databases.created"), ""]}
            empty={t("databases.noTokens")}
            rows={tokens.map((token) => [
              <span key="n" className="font-medium">
                {token.name}
              </span>,
              date.format(new Date(token.created_at)),
              <div key="x" className="flex justify-end">
                {writable && (
                  <ActionForm
                    action={deleteToken.bind(null, tenant, id, token.id)}
                    submit={t("databases.revokeToken")}
                    confirm={t("databases.revokeConfirm")}
                    icon={<BanIcon />}
                  />
                )}
              </div>,
            ])}
          />
        </Panel>
      </DetailLayout>
    </>
  )
}
