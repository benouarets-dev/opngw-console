import { BanIcon, HistoryIcon } from "lucide-react"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/page/action-form"
import { CopyValue } from "@/components/page/copy-button"
import { CreateDialog } from "@/components/page/create-dialog"
import { DataTable } from "@/components/page/data-table"
import { DetailList } from "@/components/page/detail-list"
import { TextField } from "@/components/page/fields"
import { DetailLayout } from "@/components/page/layouts"
import { PageHeader } from "@/components/page/page-header"
import { SectionCard } from "@/components/page/section-card"
import { ApiError, control, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { DatabaseToken, HostedDatabase } from "@/lib/types"

import { createToken, deleteToken, restoreDatabase } from "../actions"

/** One SQLite database: its query address, the tokens that may use it and point-in-time restore. */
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
            <DetailList
              title={t("apps.configuration")}
              rows
              items={[
                { label: "ID", value: <CopyValue value={database.id} /> },
                {
                  label: t("databases.maxSize"),
                  value: `${Math.round(database.max_bytes / 1024 / 1024)} MiB`,
                },
                {
                  label: t("databases.created"),
                  value: date.format(new Date(database.created_at)),
                },
              ]}
            />
            <SectionCard
              title={t("databases.restore")}
              description={
                database.restored_to
                  ? `${t("databases.restoredTo")} ${date.format(new Date(database.restored_to))}`
                  : t("databases.restoreHint")
              }
            >
              {writable && (
                <CreateDialog
                  variant="outline"
                  size="sm"
                  icon={<HistoryIcon data-icon="inline-start" />}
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
            </SectionCard>
          </>
        }
      >
        <SectionCard title={t("databases.query")}>
          <CopyValue value={`POST /v1/databases/${database.id}/query`} />
        </SectionCard>
        <SectionCard title={t("databases.tokens")} flush>
          <DataTable
            bare
            columns={[
              t("common.name"),
              t("databases.created"),
              { label: "", align: "right", className: "w-0" },
            ]}
            empty={t("databases.noTokens")}
            rows={tokens.map((token) => ({
              key: token.id,
              cells: [
                <span key="n" className="font-medium">
                  {token.name}
                </span>,
                date.format(new Date(token.created_at)),
                writable ? (
                  <ActionForm
                    key="x"
                    action={deleteToken.bind(null, tenant, id, token.id)}
                    submit={t("databases.revokeToken")}
                    confirm={t("databases.revokeConfirm")}
                    icon={<BanIcon />}
                  />
                ) : null,
              ],
            }))}
          />
        </SectionCard>
      </DetailLayout>
    </>
  )
}
