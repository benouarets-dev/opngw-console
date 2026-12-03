import { Trash2Icon } from "lucide-react"
import Link from "next/link"

import { ActionForm } from "@/components/action-form"
import { CreateDialog } from "@/components/create-dialog"
import { DataTable } from "@/components/data-table"
import { SelectField, TextField } from "@/components/field"
import { PageHeader } from "@/components/page-header"
import { Pager } from "@/components/pager"
import { SearchBar } from "@/components/search-bar"
import { TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TabOnly, UrlTabs } from "@/components/url-tabs"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type { HostedDatabase, PostgresInstance } from "@/lib/types"

import { createDatabase, createPostgres, deleteDatabase } from "./actions"
import { InstanceStatus } from "./instance-status"

/**
 * Databases of the tenant: SQLite (ADR-0064/0065) and managed PostgreSQL (ADR-0068/0080/0081),
 * one tab each; only the open tab's list is loaded.
 */
export default async function DatabasesPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ tab?: string; q?: string; page?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const tab =
    (["sqlite", "postgres"] as const).find((t) => t === query.tab) ?? "sqlite"
  const { entry } = await getTenant(tenant)
  const page = pageOf(query.page)
  const search = new URLSearchParams({
    q: query.q ?? "",
    offset: String((page - 1) * PAGE_SIZE),
    limit: String(PAGE_SIZE),
  })
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const time = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const size = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  const base = `/t/${tenant}/databases`

  const sqlite =
    tab === "sqlite"
      ? await load<{ databases: HostedDatabase[]; total: number }>(
          `/tenants/${tenant}/databases?${search}`
        )
      : null
  const postgres =
    tab === "postgres"
      ? await load<{ instances: PostgresInstance[]; total: number }>(
          `/tenants/${tenant}/postgres?${search}`
        )
      : null

  return (
    <UrlTabs key={tab} defaultValue={tab} serverNavigation>
      <PageHeader
        title={t("databases.title")}
        description={t("databases.hint")}
      >
        {writable && (
          <>
            <TabOnly value="sqlite">
              <CreateDialog
                trigger={t("databases.newSqlite")}
                title={t("databases.newSqlite")}
                description={t("databases.newSqliteHint")}
                action={createDatabase.bind(null, tenant)}
                submit={t("common.create")}
              >
                <TextField
                  name="name"
                  label={t("common.name")}
                  required
                  maxLength={63}
                  pattern="[a-z0-9]([a-z0-9-]*[a-z0-9])?"
                  placeholder="shop"
                />
                <TextField
                  name="max_megabytes"
                  type="number"
                  min={1}
                  max={10240}
                  label={t("databases.maxSize")}
                  hint={t("databases.maxSizeHint")}
                />
              </CreateDialog>
            </TabOnly>
            <TabOnly value="postgres">
              <CreateDialog
                trigger={t("databases.newPostgres")}
                title={t("databases.newPostgres")}
                description={t("databases.newPostgresHint")}
                action={createPostgres.bind(null, tenant)}
                submit={t("common.create")}
              >
                <TextField
                  name="name"
                  label={t("common.name")}
                  required
                  maxLength={63}
                  pattern="[a-z0-9]([a-z0-9-]*[a-z0-9])?"
                  placeholder="shop"
                />
                <SelectField
                  name="version"
                  label={t("databases.version")}
                  defaultValue="18"
                >
                  <option value="18">PostgreSQL 18</option>
                  <option value="17">PostgreSQL 17</option>
                  <option value="16">PostgreSQL 16</option>
                </SelectField>
              </CreateDialog>
            </TabOnly>
          </>
        )}
      </PageHeader>
      <TabsList className="mt-4">
        <TabsTrigger value="sqlite">{t("databases.tabSqlite")}</TabsTrigger>
        <TabsTrigger value="postgres">{t("databases.tabPostgres")}</TabsTrigger>
      </TabsList>
      <TabsContent value="sqlite" className="flex flex-col gap-4 pt-4">
        {sqlite && (
          <>
            <SearchBar
              placeholder={t("search.table")}
              value={query.q}
              reload={t("search.reload")}
            />
            <DataTable
              columns={[
                t("common.name"),
                "ID",
                t("databases.maxSize"),
                t("databases.created"),
                "",
              ]}
              empty={t("databases.empty")}
              rows={sqlite.databases.map((d) => [
                <Link key="n" href={`${base}/${d.id}`} className="link-cell">
                  {d.name}
                </Link>,
                <code key="i" className="text-xs">
                  {d.id}
                </code>,
                `${size.format(d.max_bytes / 1024 / 1024)} MiB`,
                date.format(new Date(d.created_at)),
                <div key="x" className="flex justify-end">
                  {writable && (
                    <ActionForm
                      action={deleteDatabase.bind(null, tenant, d.id)}
                      submit={t("databases.delete")}
                      confirm={t("databases.deleteConfirm")}
                      icon={<Trash2Icon />}
                    />
                  )}
                </div>,
              ])}
            />
            <Pager
              page={page}
              total={sqlite.total}
              params={{ tab, q: query.q }}
            />
          </>
        )}
      </TabsContent>
      <TabsContent value="postgres" className="flex flex-col gap-4 pt-4">
        {postgres && (
          <>
            <SearchBar
              placeholder={t("search.table")}
              value={query.q}
              reload={t("search.reload")}
            />
            <DataTable
              columns={[
                t("common.name"),
                t("databases.usedBy"),
                t("databases.version"),
                t("databases.status"),
                t("databases.latestBackup"),
              ]}
              empty={t("databases.emptyPostgres")}
              rows={postgres.instances.map((p) => [
                <Link
                  key="n"
                  href={`${base}/postgres/${encodeURIComponent(p.id)}`}
                  className="link-cell"
                >
                  {p.resource}
                </Link>,
                p.application ? (
                  <span key="a" className="flex flex-col">
                    <Link
                      href={`/t/${tenant}/applications/${p.application.id}`}
                      className="hover:underline"
                    >
                      {p.application.name}
                    </Link>
                    <span className="text-xs text-muted-foreground">
                      {p.environment}
                    </span>
                  </span>
                ) : (
                  <span key="a" className="text-muted-foreground">
                    {t("databases.standalone")}
                  </span>
                ),
                p.version,
                <InstanceStatus
                  key="s"
                  instance={p}
                  labels={{
                    notDeployed: t("databases.notDeployed"),
                    running: t("databases.running"),
                    unknown: t("databases.unknown"),
                  }}
                />,
                p.backups.latest_base_backup_at
                  ? time.format(new Date(p.backups.latest_base_backup_at))
                  : "–",
              ])}
            />
            <Pager
              page={page}
              total={postgres.total}
              params={{ tab, q: query.q }}
            />
          </>
        )}
      </TabsContent>
    </UrlTabs>
  )
}
