import { DatabaseIcon, Trash2Icon } from "lucide-react"
import Link from "next/link"

import { ActionForm } from "@/components/page/action-form"
import { CreateDialog } from "@/components/page/create-dialog"
import { DataTable, SearchField } from "@/components/page/data-table"
import { SelectField, TextField } from "@/components/page/fields"
import { LinkTabs } from "@/components/page/link-tabs"
import { PageHeader } from "@/components/page/page-header"
import { Pager } from "@/components/page/pager"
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
  const nameField = (
    <TextField
      name="name"
      label={t("common.name")}
      required
      maxLength={63}
      pattern="[a-z0-9]([a-z0-9-]*[a-z0-9])?"
      placeholder="shop"
    />
  )
  const toolbar = (
    <SearchField
      placeholder={t("search.table")}
      value={query.q}
      keep={{ tab }}
    />
  )

  return (
    <>
      <PageHeader
        title={t("databases.title")}
        description={t("databases.hint")}
      >
        {writable && tab === "sqlite" && (
          <CreateDialog
            trigger={t("databases.newSqlite")}
            title={t("databases.newSqlite")}
            description={t("databases.newSqliteHint")}
            action={createDatabase.bind(null, tenant)}
            submit={t("common.create")}
          >
            {nameField}
            <TextField
              name="max_megabytes"
              type="number"
              min={1}
              max={10240}
              label={t("databases.maxSize")}
              description={t("databases.maxSizeHint")}
            />
          </CreateDialog>
        )}
        {writable && tab === "postgres" && (
          <CreateDialog
            trigger={t("databases.newPostgres")}
            title={t("databases.newPostgres")}
            description={t("databases.newPostgresHint")}
            action={createPostgres.bind(null, tenant)}
            submit={t("common.create")}
          >
            {nameField}
            <SelectField
              name="version"
              label={t("databases.version")}
              defaultValue="18"
              options={["18", "17", "16"].map((v) => ({
                value: v,
                label: `PostgreSQL ${v}`,
              }))}
            />
          </CreateDialog>
        )}
      </PageHeader>
      <LinkTabs
        value={tab}
        tabs={[
          {
            value: "sqlite",
            label: t("databases.tabSqlite"),
            href: "?tab=sqlite",
          },
          {
            value: "postgres",
            label: t("databases.tabPostgres"),
            href: "?tab=postgres",
          },
        ]}
      />
      {tab === "sqlite" && <SqliteList />}
      {tab === "postgres" && <PostgresList />}
    </>
  )

  async function SqliteList() {
    const list = await load<{ databases: HostedDatabase[]; total: number }>(
      `/tenants/${tenant}/databases?${search}`
    )
    return (
      <DataTable
        toolbar={toolbar}
        columns={[
          t("common.name"),
          "ID",
          { label: t("databases.maxSize"), align: "right" },
          t("databases.created"),
          { label: "", align: "right", className: "w-0" },
        ]}
        empty={t("databases.empty")}
        emptyIcon={DatabaseIcon}
        rows={list.databases.map((d) => ({
          key: d.id,
          cells: [
            <Link
              key="n"
              href={`${base}/${d.id}`}
              className="font-medium underline-offset-4 hover:underline"
            >
              {d.name}
            </Link>,
            <code key="i" className="font-mono text-xs text-muted-foreground">
              {d.id}
            </code>,
            `${size.format(d.max_bytes / 1024 / 1024)} MiB`,
            date.format(new Date(d.created_at)),
            writable ? (
              <ActionForm
                key="x"
                action={deleteDatabase.bind(null, tenant, d.id)}
                submit={t("databases.delete")}
                confirm={t("databases.deleteConfirm")}
                icon={<Trash2Icon />}
                variant="destructive"
              />
            ) : null,
          ],
        }))}
        footer={
          <Pager page={page} total={list.total} params={{ tab, q: query.q }} />
        }
      />
    )
  }

  async function PostgresList() {
    const list = await load<{ instances: PostgresInstance[]; total: number }>(
      `/tenants/${tenant}/postgres?${search}`
    )
    return (
      <DataTable
        toolbar={toolbar}
        columns={[
          t("common.name"),
          t("databases.usedBy"),
          t("databases.version"),
          t("databases.status"),
          t("databases.latestBackup"),
        ]}
        empty={t("databases.emptyPostgres")}
        emptyIcon={DatabaseIcon}
        rows={list.instances.map((p) => ({
          key: p.id,
          cells: [
            <Link
              key="n"
              href={`${base}/postgres/${encodeURIComponent(p.id)}`}
              className="font-medium underline-offset-4 hover:underline"
            >
              {p.resource}
            </Link>,
            p.application ? (
              <span key="a" className="flex flex-col">
                <Link
                  href={`/t/${tenant}/applications/${p.application.id}`}
                  className="underline-offset-4 hover:underline"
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
            p.backups.latest_base_backup_at ? (
              time.format(new Date(p.backups.latest_base_backup_at))
            ) : (
              <span className="text-muted-foreground">–</span>
            ),
          ],
        }))}
        footer={
          <Pager page={page} total={list.total} params={{ tab, q: query.q }} />
        }
      />
    )
  }
}
