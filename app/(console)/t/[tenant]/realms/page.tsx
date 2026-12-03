import { UsersRoundIcon } from "lucide-react"

import { ListToolbar } from "@/components/page/list-toolbar"
import { NameCell } from "@/components/page/name-cell"
import { NewButton } from "@/components/page/new-button"
import { PageHeader } from "@/components/page/page-header"
import { Pager } from "@/components/page/pager"
import { ResourceCard } from "@/components/page/resource-grid"
import { ResourceList } from "@/components/page/resource-list"
import { StatusBadge } from "@/components/page/status-badge"
import type { View } from "@/components/page/view-toggle"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { listUrl, newestFirst, oneOf } from "@/lib/list"
import { paginate } from "@/lib/paging"
import { matches } from "@/lib/search"
import { canWrite, getTenant } from "@/lib/session"
import type { Realm } from "@/lib/types"

/** User directories: people of the tenant's applications and their sign-in pages (ADR-0048). */
export default async function RealmsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{
    q?: string
    page?: string
    sort?: string
    view?: string
    status?: string
  }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const { entry } = await getTenant(tenant)
  const view: View = query.view === "list" ? "list" : "grid"
  const sort = oneOf(["newest"] as const, query.sort)
  const status = oneOf(["verified", "pending"] as const, query.status)
  const state = {
    q: query.q,
    sort,
    status,
    view: view === "list" ? view : undefined,
  }
  const url = listUrl(state)
  const [t, locale, realms] = await Promise.all([
    getT(),
    getLocale(),
    load<Realm[]>(`/tenants/${tenant}/realms`),
  ])
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  // The API returns every directory: search, filter, sort and paging happen here.
  const { rows, page, total } = paginate(
    realms
      .filter((r) => matches(query.q, r.name, r.domain))
      .filter(
        (r) => !status || !!r.domain_verified_at === (status === "verified")
      )
      .sort((a, b) =>
        sort === "newest"
          ? newestFirst(a.created_at, b.created_at)
          : a.name.localeCompare(b.name)
      ),
    query.page
  )
  const newRealm = canWrite(entry) && (
    <NewButton href={`/t/${tenant}/realms/new`}>{t("realms.new")}</NewButton>
  )
  const badge = (realm: Realm) =>
    realm.domain_verified_at ? (
      <StatusBadge tone="success">{t("domains.verified")}</StatusBadge>
    ) : (
      <StatusBadge tone="warning">{t("domains.pending")}</StatusBadge>
    )
  const href = (realm: Realm) => `/t/${tenant}/realms/${realm.id}`
  return (
    <>
      <PageHeader title={t("realms.title")} description={t("realms.hint")}>
        {newRealm}
      </PageHeader>
      <ResourceList
        view={view}
        id="realms"
        toolbar={
          <ListToolbar
            state={state}
            view={view}
            defaultView="grid"
            filters={[
              {
                param: "status",
                options: [
                  { value: "verified", label: t("domains.verified") },
                  { value: "pending", label: t("domains.pending") },
                ],
              },
            ]}
            sorts={[
              { label: t("common.name") },
              { value: "newest", label: t("filter.newest") },
            ]}
          />
        }
        filtered={!!query.q || !!status}
        columns={[
          {
            id: "name",
            header: t("common.name"),
            sortHref: url({ sort: undefined }),
            sorted: !sort ? "asc" : undefined,
          },
          { id: "domain", header: t("domains.domain") },
          { id: "status", header: t("common.status") },
          {
            id: "created",
            header: t("common.created"),
            sortHref: url({ sort: "newest" }),
            sorted: sort === "newest" ? "desc" : undefined,
          },
        ]}
        empty={t("realms.empty")}
        emptyIcon={UsersRoundIcon}
        emptyAction={newRealm}
        rows={rows.map((realm) => ({
          id: realm.id,
          cells: {
            name: (
              <NameCell icon={UsersRoundIcon} href={href(realm)}>
                {realm.name}
              </NameCell>
            ),
            domain: (
              <code className="font-mono text-xs text-muted-foreground">
                {realm.domain}
              </code>
            ),
            status: badge(realm),
            created: date.format(new Date(realm.created_at)),
          },
        }))}
        cards={rows.map((realm) => (
          <ResourceCard
            key={realm.id}
            href={href(realm)}
            icon={UsersRoundIcon}
            title={realm.name}
            meta={<span className="font-mono text-xs">{realm.domain}</span>}
            status={badge(realm)}
            footer={date.format(new Date(realm.created_at))}
          />
        ))}
        footer={<Pager page={page} total={total} params={state} />}
      />
    </>
  )
}
