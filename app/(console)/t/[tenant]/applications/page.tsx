import { GitBranchIcon, LayersIcon } from "lucide-react"
import Link from "next/link"

import { DeploymentBadge } from "@/components/apps/deployment-status"
import { ListToolbar } from "@/components/page/list-toolbar"
import { NameCell } from "@/components/page/name-cell"
import { NewButton } from "@/components/page/new-button"
import { PageHeader } from "@/components/page/page-header"
import { Pager } from "@/components/page/pager"
import { ResourceCard } from "@/components/page/resource-grid"
import { ResourceList } from "@/components/page/resource-list"
import type { View } from "@/components/page/view-toggle"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { listUrl, oneOf } from "@/lib/list"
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
  const status = oneOf(STATUSES, query.status)
  const sort = oneOf(["activity"] as const, query.sort)
  const state = {
    q: query.q,
    sort,
    status,
    view: view === "list" ? view : undefined,
  }
  const url = listUrl(state)
  // Status and activity are not filters of the API: then all applications are loaded and
  // filtered, sorted and paged here.
  const local = !!status || !!sort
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
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const href = (app: Application) => `/t/${tenant}/applications/${app.id}`
  const hostsOf = (app: Application) => [
    ...new Set(
      app.components.flatMap((c) => c.routes.map((r) => r.split("/")[0]))
    ),
  ]
  const lastDeployment = (app: Application) =>
    app.latest_deployment
      ? `${app.latest_deployment.environment} · ${date.format(new Date(app.latest_deployment.created_at))}`
      : undefined
  const badge = (app: Application) => (
    <DeploymentBadge
      status={app.latest_deployment?.status ?? null}
      label={
        app.latest_deployment
          ? t(`apps.status.${app.latest_deployment.status}`)
          : t("apps.notDeployed")
      }
    />
  )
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
      <ResourceList
        view={view}
        id="applications"
        toolbar={
          <ListToolbar
            state={state}
            view={view}
            defaultView="grid"
            placeholder={t("apps.search")}
            filters={[
              {
                param: "status",
                options: STATUSES.map((s) => ({
                  value: s,
                  label: t(`apps.filter.${s}`),
                })),
              },
            ]}
            sorts={[
              { label: t("common.name") },
              { value: "activity", label: t("filter.activity") },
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
        empty={t("apps.emptyTitle")}
        emptyIcon={LayersIcon}
        emptyDescription={t("apps.emptyHint")}
        emptyAction={
          canWrite(entry) && (
            <>
              <NewButton href={`/t/${tenant}/applications/new`}>
                {t("apps.new")}
              </NewButton>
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
            </>
          )
        }
        rows={list.applications.map((app) => ({
          id: app.id,
          cells: {
            name: (
              <NameCell icon={LayersIcon} href={href(app)}>
                {app.name}
              </NameCell>
            ),
            state: badge(app),
            domains: (
              <span className="font-mono text-xs text-muted-foreground">
                {hostsOf(app).join(" · ") || "–"}
              </span>
            ),
            components: app.components.map((c) => c.name).join(", ") || "–",
            lastDeployment: lastDeployment(app) ?? "–",
          },
        }))}
        cards={list.applications.map((app) => {
          const hosts = hostsOf(app)
          return (
            <ResourceCard
              key={app.id}
              href={href(app)}
              icon={LayersIcon}
              title={app.name}
              status={badge(app)}
              meta={
                hosts.length > 0 ? (
                  <span className="font-mono text-xs">{hosts.join(" · ")}</span>
                ) : (
                  t("apps.noDomains")
                )
              }
              footer={lastDeployment(app) ?? app.environments.join(", ")}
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
        footer={<Pager page={page} total={list.total} params={state} />}
      />
    </>
  )
}
