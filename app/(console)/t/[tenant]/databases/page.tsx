import { DatabaseIcon, Trash2Icon } from "lucide-react"
import Link from "next/link"

import { ActionForm } from "@/components/app/action-form"
import { LinkTabs } from "@/components/app/link-tabs"
import { ListToolbar } from "@/components/app/list-toolbar"
import { NameCell } from "@/components/app/name-cell"
import { NewButton } from "@/components/app/new-button"
import { PageHeader } from "@/components/opngw/page-header"
import { Pager } from "@/components/app/pager"
import { ResourceCard } from "@/components/app/resource-grid"
import { ResourceList } from "@/components/app/resource-list"
import { Badge } from "@/components/ui/badge"
import type { View } from "@/components/opngw/view-toggle"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { listUrl, newestFirst, oneOf } from "@/lib/list"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type { HostedDatabase, PostgresInstance } from "@/lib/types"

import { deleteDatabase } from "./actions"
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
  const tab = oneOf(["sqlite", "postgres"] as const, query.tab) ?? "sqlite"
  const { entry } = await getTenant(tenant)
  const page = pageOf(query.page)
  const view: View = query.view === "grid" ? "grid" : "list"
  const sort =
    tab === "sqlite"
      ? oneOf(["newest", "size"] as const, query.sort)
      : oneOf(["version"] as const, query.sort)
  // The kind filter: managed or standalone PostgreSQL; SQLite, KV namespace or queues (ADR-0090).
  const kind =
    tab === "postgres"
      ? oneOf(["application", "standalone"] as const, query.kind)
      : oneOf(["sqlite", "kv", "queues"] as const, query.kind)
  const state = {
    tab,
    q: query.q,
    sort,
    kind,
    view: view === "grid" ? view : undefined,
  }
  const url = listUrl(state)
  // Sorting and the kind are not parameters of the API: then up to 200 entries are loaded and
  // sorted, filtered and paged here.
  const local = !!sort || !!kind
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
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const time = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const size = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  const base = `/t/${tenant}/databases`
  const newSqlite = writable && (
    <NewButton href={`${base}/new`}>{t("databases.newSqlite")}</NewButton>
  )
  const newPostgres = writable && (
    <NewButton href={`${base}/postgres/new`}>
      {t("databases.newPostgres")}
    </NewButton>
  )
  const toolbar = (
    <ListToolbar
      state={state}
      view={view}
      filters={
        tab === "postgres"
          ? [
              {
                param: "kind",
                options: [
                  {
                    value: "application",
                    label: t("databases.fromApplications"),
                  },
                  { value: "standalone", label: t("databases.standalone") },
                ],
              },
            ]
          : [
              {
                param: "kind",
                options: (["sqlite", "kv", "queues"] as const).map((k) => ({
                  value: k,
                  label: t(`databases.kind.${k}`),
                })),
              },
            ]
      }
      sorts={[
        { label: t("common.name") },
        ...(tab === "sqlite"
          ? [
              { value: "newest", label: t("filter.newest") },
              { value: "size", label: t("databases.maxSize") },
            ]
          : [{ value: "version", label: t("databases.version") }]),
      ]}
    />
  )

  return (
    <>
      <PageHeader
        title={t("databases.title")}
        description={t("databases.hint")}
      >
        {tab === "sqlite" ? newSqlite : newPostgres}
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
    const sorted = loaded.databases
      .filter((d) => !kind || (d.kind ?? "sqlite") === kind)
      .sort((a, b) =>
        sort === "newest"
          ? newestFirst(a.created_at, b.created_at)
          : sort === "size"
            ? b.max_bytes - a.max_bytes
            : a.name.localeCompare(b.name)
      )
    const { rows: databases, total } = slice(sorted, loaded.total)
    const mib = (d: HostedDatabase) =>
      `${size.format(d.max_bytes / 1024 / 1024)} MiB`
    return (
      <ResourceList
        view={view}
        id="databases"
        toolbar={toolbar}
        filtered={!!query.q || !!kind}
        columns={[
          {
            id: "name",
            header: t("common.name"),
            sortHref: url({ sort: undefined }),
            sorted: !sort ? "asc" : undefined,
          },
          { id: "kind", header: t("databases.kind") },
          { id: "id", header: "ID" },
          {
            id: "size",
            header: t("databases.maxSize"),
            align: "right",
            sortHref: url({ sort: "size" }),
            sorted: sort === "size" ? "desc" : undefined,
          },
          {
            id: "created",
            header: t("databases.created"),
            sortHref: url({ sort: "newest" }),
            sorted: sort === "newest" ? "desc" : undefined,
          },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={t("databases.empty")}
        emptyIcon={DatabaseIcon}
        emptyAction={newSqlite}
        rows={databases.map((d) => ({
          id: d.id,
          cells: {
            name: (
              <NameCell icon={DatabaseIcon} href={`${base}/${d.id}`}>
                {d.name}
              </NameCell>
            ),
            kind: (
              <Badge variant="secondary" className="font-normal">
                {t(`databases.kind.${d.kind ?? "sqlite"}`)}
              </Badge>
            ),
            id: (
              <code className="font-mono text-xs text-muted-foreground">
                {d.id}
              </code>
            ),
            size: mib(d),
            created: date.format(new Date(d.created_at)),
            actions: writable ? (
              <ActionForm
                action={deleteDatabase.bind(null, tenant, d.id)}
                submit={t("databases.delete")}
                confirm={t("databases.deleteConfirm")}
                icon={<Trash2Icon />}
                variant="destructive"
              />
            ) : null,
          },
        }))}
        cards={databases.map((d) => (
          <ResourceCard
            key={d.id}
            href={`${base}/${d.id}`}
            icon={DatabaseIcon}
            title={d.name}
            meta={<span className="font-mono text-xs">{d.id}</span>}
            footer={`${t(`databases.kind.${d.kind ?? "sqlite"}`)} · ${mib(d)} · ${date.format(new Date(d.created_at))}`}
          />
        ))}
        footer={<Pager page={page} total={total} params={state} />}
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
    const status = (p: PostgresInstance) => (
      <InstanceStatus
        instance={p}
        labels={{
          notDeployed: t("databases.notDeployed"),
          running: t("databases.running"),
          unknown: t("databases.unknown"),
        }}
      />
    )
    const href = (p: PostgresInstance) =>
      `${base}/postgres/${encodeURIComponent(p.id)}`
    return (
      <ResourceList
        view={view}
        id="postgres"
        toolbar={toolbar}
        filtered={!!query.q || !!kind}
        columns={[
          {
            id: "name",
            header: t("common.name"),
            sortHref: url({ sort: undefined }),
            sorted: !sort ? "asc" : undefined,
          },
          { id: "usedBy", header: t("databases.usedBy") },
          {
            id: "version",
            header: t("databases.version"),
            sortHref: url({ sort: "version" }),
            sorted: sort === "version" ? "desc" : undefined,
          },
          { id: "status", header: t("databases.status") },
          { id: "backup", header: t("databases.latestBackup") },
        ]}
        empty={t("databases.emptyPostgres")}
        emptyIcon={DatabaseIcon}
        emptyAction={newPostgres}
        rows={instances.map((p) => ({
          id: p.id,
          cells: {
            name: (
              <NameCell icon={DatabaseIcon} href={href(p)}>
                {p.resource}
              </NameCell>
            ),
            usedBy: p.application ? (
              <span className="flex flex-col">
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
              <span className="flex flex-col">
                <span className="text-muted-foreground">
                  {t("databases.standalone")}
                </span>
                {p.bindings.length > 0 && (
                  <span className="text-xs text-muted-foreground">
                    {t("databases.boundBy", { count: p.bindings.length })}
                  </span>
                )}
              </span>
            ),
            version: p.version,
            status: status(p),
            backup: p.backups.latest_base_backup_at ? (
              time.format(new Date(p.backups.latest_base_backup_at))
            ) : (
              <span className="text-muted-foreground">–</span>
            ),
          },
        }))}
        cards={instances.map((p) => (
          <ResourceCard
            key={p.id}
            href={href(p)}
            icon={DatabaseIcon}
            title={p.resource}
            status={status(p)}
            meta={
              p.application
                ? `${p.application.name} · ${p.environment}`
                : t("databases.standalone")
            }
            footer={`PostgreSQL ${p.version}`}
          />
        ))}
        footer={<Pager page={page} total={total} params={state} />}
      />
    )
  }
}
