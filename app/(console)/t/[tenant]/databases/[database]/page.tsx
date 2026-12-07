import { BanIcon, HistoryIcon, KeyRoundIcon, TableIcon } from "lucide-react"
import Link from "next/link"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/app/action-form"
import { CopyValue } from "@/components/app/copy-button"
import { CreateDialog } from "@/components/app/create-dialog"
import { NewButton } from "@/components/app/new-button"
import { DataTable } from "@/components/app/data-table"
import { DetailList } from "@/components/opngw/detail-list"
import { TextField } from "@/components/page/fields"
import { DetailLayout } from "@/components/page/layouts"
import { NameCell } from "@/components/app/name-cell"
import { PageHeader } from "@/components/opngw/page-header"
import { SectionCard } from "@/components/app/section-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ApiError, control, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { DatabaseToken, HostedDatabase } from "@/lib/types"

import { deleteToken, restoreDatabase } from "../actions"
import { DatabaseTabs } from "./tabs"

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
  const day = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const newToken = writable && (
    <NewButton href={`/t/${tenant}/databases/${id}/tokens/new`}>
      {t("databases.newToken")}
    </NewButton>
  )
  return (
    <>
      <PageHeader title={database.name} description={t("databases.queryHint")}>
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href={`/t/${tenant}/databases/${id}/editor`} />}
        >
          <TableIcon data-icon="inline-start" />
          {t("editor.open")}
        </Button>
        {newToken}
      </PageHeader>
      {(database.kind ?? "sqlite") === "sqlite" && (
        <DatabaseTabs
          tenant={tenant}
          database={id}
          standalone={database.application === null}
          value="overview"
        />
      )}
      <DetailLayout
        rail={
          <>
            <DetailList
              title={t("apps.configuration")}
              rows
              items={[
                { label: "ID", value: <CopyValue value={database.id} /> },
                {
                  label: t("databases.kind"),
                  value: (
                    <span className="flex flex-col items-end gap-1">
                      <Badge variant="secondary" className="font-normal">
                        {t(`databases.kind.${database.kind ?? "sqlite"}`)}
                      </Badge>
                      {database.kind && database.kind !== "sqlite" && (
                        <span className="text-right text-xs text-muted-foreground">
                          {t(`databases.kindHint.${database.kind}`)}
                        </span>
                      )}
                    </span>
                  ),
                },
                {
                  label: t("databases.maxSize"),
                  value: `${Math.round(database.max_bytes / 1024 / 1024)} MiB`,
                },
                {
                  label: t("databases.created"),
                  value: day.format(new Date(database.created_at)),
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
            id="database-tokens"
            columns={[
              { id: "name", header: t("common.name"), sortable: true },
              { id: "created", header: t("common.created"), sortable: true },
              { id: "actions", header: "", align: "right", className: "w-0" },
            ]}
            empty={t("databases.noTokens")}
            emptyIcon={KeyRoundIcon}
            emptyAction={newToken}
            rows={tokens.map((token) => ({
              id: token.id,
              sortValues: { name: token.name, created: token.created_at },
              cells: {
                name: <NameCell icon={KeyRoundIcon}>{token.name}</NameCell>,
                created: day.format(new Date(token.created_at)),
                actions: writable ? (
                  <ActionForm
                    action={deleteToken.bind(null, tenant, id, token.id)}
                    submit={t("databases.revokeToken")}
                    confirm={t("databases.revokeConfirm")}
                    variant="destructive"
                    icon={<BanIcon />}
                  />
                ) : null,
              },
            }))}
          />
        </SectionCard>
      </DetailLayout>
    </>
  )
}
