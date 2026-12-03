import { DatabaseIcon, Trash2Icon } from "lucide-react"
import Link from "next/link"

import { ActionForm } from "@/components/page/action-form"
import { CreateDialog } from "@/components/page/create-dialog"
import { DataTable, SearchField } from "@/components/page/data-table"
import { FilterMenu } from "@/components/page/filter-menu"
import { ResourceCard, ResourceGrid } from "@/components/page/resource-grid"
import { type View, ViewToggle } from "@/components/page/view-toggle"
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
  searchParams: Promise<{
    tab?: string
    q?: string
    page?: string
    view?: string
    sort?: string
    kind?: string
  }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const tab =
    (["sqlite", "postgres"] as const).find((t) => t === query.tab) ?? "sqlite"
  const { entry } = await getTenant(tenant)
  const page = pageOf(query.page)
  const view: View = query.view === "grid" ? "grid" : "list"
  const sort =
    (tab === "sqlite"
      ? (["newest", "size"] as const)
      : (["version"] as const)
    ).find((s) => s === query.sort) ?? "name"
  const kind = (["application", "standalone"] as const).find(
    (k) => k === query.kind && tab === "postgres"
  )
  // The URL with some parameters changed (`undefined` removes one); paging starts over.
  const url = (change: Record<string, string | undefined>) => {
    const next = new URLSearchParams()
    const state = {
      tab,
      q: query.q,
      view: query.view,
      sort: sort === "name" ? undefined : sort,
      kind,
      ...change,
    }
    for (const [k, v] of Object.entries(state)) if (v) next.set(k, v)
    return `?${next}`
  }
  // Sorting and the kind are not parameters of the API: then up to 200 entries are loaded and
  // sorted, filtered and paged here.
  const local = sort !== "name" || !!kind
  const search = new URLSearchParams({
    q: query.q ?? "",
    offset: local ? "0" : String((page - 1) * PAGE_SIZE),
    limit: local ? "200" : String(PAGE_SIZE),
  })
  const slice = <T,>(rows: T[], total: number) =>
    local
      ? {
          rows: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
          total: rows.length,
        }
      : { rows, total }
  const pagerParams = {
    tab,
    q: query.q,
    view: query.view,
    sort: sort === "name" ? undefined : sort,
    kind,
  }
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
    <>
      <SearchField
        placeholder={t("search.table")}
        value={query.q}
        keep={{
          tab,
          view: query.view,
          sort: sort === "name" ? undefined : sort,
          kind,
        }}
      />
      <FilterMenu
        label={t("filter.title")}
        active={sort !== "name" || !!kind}
        groups={[
          ...(tab === "postgres"
            ? [
                {
                  label: t("filter.by"),
                  items: [
                    {
                      label: t("filter.all"),
                      href: url({ kind: undefined }),
                      checked: !kind,
                    },
                    {
                      label: t("databases.fromApplications"),
                      href: url({ kind: "application" }),
                      checked: kind === "application",
                    },
                    {
                      label: t("databases.standalone"),
                      href: url({ kind: "standalone" }),
                      checked: kind === "standalone",
                    },
                  ],
                },
              ]
            : []),
          {
            label: t("filter.sortBy"),
            items: [
              {
                label: t("common.name"),
                href: url({ sort: undefined }),
                checked: sort === "name",
              },
              ...(tab === "sqlite"
                ? [
                    {
                      label: t("filter.newest"),
                      href: url({ sort: "newest" }),
                      checked: sort === "newest",
                    },
                    {
                      label: t("databases.maxSize"),
                      href: url({ sort: "size" }),
                      checked: sort === "size",
                    },
                  ]
                : [
                    {
                      label: t("databases.version"),
                      href: url({ sort: "version" }),
                      checked: sort === "version",
                    },
                  ]),
            ],
          },
        ]}
      />
      <ViewToggle
        view={view}
        href={(v) => url({ view: v === "grid" ? "grid" : undefined })}
        labels={{ grid: t("view.grid"), list: t("view.list") }}
      />
    </>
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
    const loaded = await load<{ databases: HostedDatabase[]; total: number }>(
      `/tenants/${tenant}/databases?${search}`
    )
    const sorted = [...loaded.databases].sort((a, b) =>
      sort === "newest"
        ? b.created_at.localeCompare(a.created_at)
        : sort === "size"
          ? b.max_bytes - a.max_bytes
          : a.name.localeCompare(b.name)
    )
    const { rows: databases, total } = slice(sorted, loaded.total)
    const list = { databases, total }
    if (view === "grid") {
      return (
        <>
          <div className="flex items-center gap-2">{toolbar}</div>
          {databases.length === 0 ? (
            <DataTable
              columns={[]}
              rows={[]}
              empty={t("databases.empty")}
              emptyIcon={DatabaseIcon}
            />
          ) : (
            <ResourceGrid>
              {databases.map((d) => (
                <ResourceCard
                  key={d.id}
                  href={`${base}/${d.id}`}
                  icon={DatabaseIcon}
                  title={d.name}
                  meta={<span className="font-mono text-xs">{d.id}</span>}
                  footer={`${size.format(d.max_bytes / 1024 / 1024)} MiB · ${date.format(new Date(d.created_at))}`}
                />
              ))}
            </ResourceGrid>
          )}
          <Pager page={page} total={total} params={pagerParams} />
        </>
      )
    }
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
        footer={<Pager page={page} total={list.total} params={pagerParams} />}
      />
    )
  }

  async function PostgresList() {
    const loaded = await load<{ instances: PostgresInstance[]; total: number }>(
      `/tenants/${tenant}/postgres?${search}`
    )
    const sorted = loaded.instances
      .filter((p) => !kind || p.kind === kind)
      .sort((a, b) =>
        sort === "version"
          ? b.version.localeCompare(a.version, undefined, { numeric: true })
          : a.resource.localeCompare(b.resource)
      )
    const { rows: instances, total } = slice(sorted, loaded.total)
    const list = { instances, total }
    if (view === "grid") {
      return (
        <>
          <div className="flex items-center gap-2">{toolbar}</div>
          {instances.length === 0 ? (
            <DataTable
              columns={[]}
              rows={[]}
              empty={t("databases.emptyPostgres")}
              emptyIcon={DatabaseIcon}
            />
          ) : (
            <ResourceGrid>
              {instances.map((p) => (
                <ResourceCard
                  key={p.id}
                  href={`${base}/postgres/${encodeURIComponent(p.id)}`}
                  icon={DatabaseIcon}
                  title={p.resource}
                  status={
                    <InstanceStatus
                      instance={p}
                      labels={{
                        notDeployed: t("databases.notDeployed"),
                        running: t("databases.running"),
                        unknown: t("databases.unknown"),
                      }}
                    />
                  }
                  meta={
                    p.application
                      ? `${p.application.name} · ${p.environment}`
                      : t("databases.standalone")
                  }
                  footer={`PostgreSQL ${p.version}`}
                />
              ))}
            </ResourceGrid>
          )}
          <Pager page={page} total={total} params={pagerParams} />
        </>
      )
    }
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
        footer={<Pager page={page} total={list.total} params={pagerParams} />}
      />
    )
  }
}
