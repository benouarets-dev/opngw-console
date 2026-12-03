import { GitBranchIcon, LayersIcon, SearchXIcon } from "lucide-react"
import Link from "next/link"

import { DeploymentBadge } from "@/components/apps/deployment-status"
import { DataTable, SearchField } from "@/components/page/data-table"
import { EmptyState } from "@/components/page/empty-state"
import { FilterMenu } from "@/components/page/filter-menu"
import { NewButton } from "@/components/page/new-button"
import { PageHeader } from "@/components/page/page-header"
import { Pager } from "@/components/page/pager"
import { ResourceCard, ResourceGrid } from "@/components/page/resource-grid"
import { type View, ViewToggle } from "@/components/page/view-toggle"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type {
  Application,
  GitHubConnection,
  GitHubRepository,
} from "@/lib/types"

const STATUSES = ["live", "deploying", "failed", "none"] as const
type Status = (typeof STATUSES)[number]

/** Where an application stands, from its newest deployment. */
function statusOf(app: Application): Status {
  const s = app.latest_deployment?.status
  if (!s) return "none"
  if (s === "succeeded" || s === "superseded") return "live"
  if (s === "failed") return "failed"
  return "deploying"
}

/** Hosted applications of the tenant (opngw.yaml): import from GitHub, a manifest or a starter. */
export default async function ApplicationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{
    q?: string
    page?: string
    view?: string
    status?: string
    sort?: string
  }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const { entry } = await getTenant(tenant)
  const page = pageOf(query.page)
  const view: View = query.view === "list" ? "list" : "grid"
  const status = STATUSES.find((s) => s === query.status)
  const sort = query.sort === "activity" ? "activity" : "name"
  // The URL with some parameters changed (`undefined` removes one); paging starts over.
  const url = (change: Record<string, string | undefined>) => {
    const next = new URLSearchParams()
    const state = {
      q: query.q,
      view: query.view,
      status,
      sort: query.sort,
      ...change,
    }
    for (const [k, v] of Object.entries(state)) if (v) next.set(k, v)
    const s = next.toString()
    return s ? `?${s}` : "?"
  }
  const viewHref = (v: View) => url({ view: v === "list" ? "list" : undefined })
  // Status and activity are not filters of the API: then all applications are loaded and
  // filtered, sorted and paged here.
  const local = !!status || sort === "activity"
  const search = new URLSearchParams({
    q: query.q ?? "",
    offset: local ? "0" : String((page - 1) * PAGE_SIZE),
    limit: local ? "200" : String(PAGE_SIZE),
  })
  const [t, locale, list, github] = await Promise.all([
    getT(),
    getLocale(),
    load<{ applications: Application[]; total: number }>(
      `/tenants/${tenant}/applications?${search}`
    ).then((result) => {
      if (!local) return result
      const filtered = result.applications
        .filter((app) => !status || statusOf(app) === status)
        .sort((a, b) =>
          sort === "activity"
            ? (b.latest_deployment?.created_at ?? "").localeCompare(
                a.latest_deployment?.created_at ?? ""
              )
            : a.name.localeCompare(b.name)
        )
      return {
        applications: filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
        total: filtered.length,
      }
    }),
    load<GitHubConnection>(`/tenants/${tenant}/github`),
  ])
  const repositories =
    github.installations.length > 0
      ? await load<GitHubRepository[]>(
          `/tenants/${tenant}/github/repositories`
        ).catch(() => [])
      : []
  const dateTime = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  return (
    <>
      <PageHeader title={t("apps.title")} description={t("apps.hint")}>
        {canWrite(entry) && (
          <>
            <NewButton href={`/t/${tenant}/applications/new`} variant="outline">
              {t("apps.new")}
            </NewButton>
            <NewButton
              href={`/t/${tenant}/applications/new/manifest`}
              variant="outline"
            >
              {t("apps.import")}
            </NewButton>
            <NewButton
              href={`/t/${tenant}/applications/new/github`}
              variant={repositories.length > 0 ? "outline" : "default"}
              icon={<GitBranchIcon data-icon="inline-start" />}
            >
              {t("apps.fromGitHub")}
            </NewButton>
            {repositories.length > 0 && (
              <NewButton
                href={`/t/${tenant}/applications/new/repository`}
                icon={<GitBranchIcon data-icon="inline-start" />}
              >
                {t("apps.fromRepository")}
              </NewButton>
            )}
          </>
        )}
      </PageHeader>
      <div className="flex items-center gap-2">
        <SearchField
          placeholder={t("apps.search")}
          value={query.q}
          keep={{
            view: view === "list" ? "list" : undefined,
            status,
            sort: query.sort,
          }}
        />
        <FilterMenu
          label={t("filter.title")}
          active={!!status || sort !== "name"}
          groups={[
            {
              label: t("filter.by"),
              items: [
                {
                  label: t("filter.all"),
                  href: url({ status: undefined }),
                  checked: !status,
                },
                ...STATUSES.map((s) => ({
                  label: t(`apps.filter.${s}`),
                  href: url({ status: s }),
                  checked: status === s,
                })),
              ],
            },
            {
              label: t("filter.sortBy"),
              items: [
                {
                  label: t("filter.activity"),
                  href: url({ sort: "activity" }),
                  checked: sort === "activity",
                },
                {
                  label: t("common.name"),
                  href: url({ sort: undefined }),
                  checked: sort === "name",
                },
              ],
            },
          ]}
        />
        <ViewToggle
          view={view}
          href={viewHref}
          labels={{ grid: t("view.grid"), list: t("view.list") }}
        />
      </div>
      {list.applications.length === 0 ? (
        query.q ? (
          <EmptyState icon={SearchXIcon} title={t("search.empty")} />
        ) : (
          <EmptyState
            icon={LayersIcon}
            title={t("apps.emptyTitle")}
            description={t("apps.emptyHint")}
          >
            {github.installations.length === 0 && github.install_url && (
              <Button
                variant="outline"
                nativeButton={false}
                render={<Link href={`/t/${tenant}/github`} />}
              >
                <GitBranchIcon data-icon="inline-start" />
                {t("apps.connectGitHub")}
              </Button>
            )}
          </EmptyState>
        )
      ) : view === "list" ? (
        <DataTable
          id="applications"
          columns={[
            {
              id: "name",
              header: t("common.name"),
              sortHref: url({ sort: undefined }),
              sorted: sort === "name" ? "asc" : undefined,
            },
            { id: "state", header: t("apps.state") },
            { id: "domains", header: t("apps.domains") },
            { id: "components", header: t("apps.components") },
            {
              id: "lastDeployment",
              header: t("apps.lastDeployment"),
              sortHref: url({ sort: "activity" }),
              sorted: sort === "activity" ? "desc" : undefined,
            },
          ]}
          empty={t("search.empty")}
          rows={list.applications.map((app) => {
            const latest = app.latest_deployment
            const hosts = [
              ...new Set(
                app.components.flatMap((c) =>
                  c.routes.map((r) => r.split("/")[0])
                )
              ),
            ]
            return {
              id: app.id,
              cells: {
                name: (
                  <Link
                    href={`/t/${tenant}/applications/${app.id}`}
                    className="font-medium hover:underline"
                  >
                    {app.name}
                  </Link>
                ),
                state: (
                  <DeploymentBadge
                    status={latest?.status ?? null}
                    label={
                      latest
                        ? t(`apps.status.${latest.status}`)
                        : t("apps.notDeployed")
                    }
                  />
                ),
                domains: (
                  <span className="font-mono text-xs text-muted-foreground">
                    {hosts.join(" · ") || "–"}
                  </span>
                ),
                components: app.components.map((c) => c.name).join(", ") || "–",
                lastDeployment: latest
                  ? `${latest.environment} · ${dateTime.format(new Date(latest.created_at))}`
                  : "–",
              },
            }
          })}
        />
      ) : (
        <ResourceGrid>
          {list.applications.map((app) => {
            const hosts = [
              ...new Set(
                app.components.flatMap((c) =>
                  c.routes.map((r) => r.split("/")[0])
                )
              ),
            ]
            const latest = app.latest_deployment
            return (
              <ResourceCard
                key={app.id}
                href={`/t/${tenant}/applications/${app.id}`}
                icon={LayersIcon}
                title={app.name}
                status={
                  <DeploymentBadge
                    status={latest?.status ?? null}
                    label={
                      latest
                        ? t(`apps.status.${latest.status}`)
                        : t("apps.notDeployed")
                    }
                  />
                }
                meta={
                  hosts.length > 0 ? (
                    <span className="font-mono text-xs">
                      {hosts.join(" · ")}
                    </span>
                  ) : (
                    t("apps.noDomains")
                  )
                }
                footer={
                  latest
                    ? `${latest.environment} · ${dateTime.format(new Date(latest.created_at))}`
                    : app.environments.join(", ")
                }
              >
                {app.components.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {app.components.map((component) => (
                      <Badge key={component.name} variant="secondary">
                        {component.name}
                      </Badge>
                    ))}
                  </div>
                )}
              </ResourceCard>
            )
          })}
        </ResourceGrid>
      )}
      <Pager
        page={page}
        total={list.total}
        params={{
          q: query.q,
          view: view === "list" ? "list" : undefined,
          status,
          sort: query.sort,
        }}
      />
    </>
  )
}
