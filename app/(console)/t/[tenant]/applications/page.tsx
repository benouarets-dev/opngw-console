import { GitBranchIcon, LayersIcon, SearchXIcon } from "lucide-react"
import Link from "next/link"

import { DeploymentBadge } from "@/components/apps/deployment-status"
import { CreateDialog } from "@/components/page/create-dialog"
import { DataTable, SearchField } from "@/components/page/data-table"
import { EmptyState } from "@/components/page/empty-state"
import {
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/page/fields"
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

import {
  createApplication,
  importApplication,
  importRepository,
} from "./actions"

/** Presets by the kind of component they build (ADR-0052). */
const PRESETS = {
  application: ["nextjs", "astro", "vinext", "angular", "static"],
  api: ["go", "fastapi", "hono", "express"],
  workflow: ["python", "typescript"],
} as const

const KINDS = ["api", "application", "workflow"] as const

/** Hosted applications of the tenant (opngw.yaml): import from GitHub, a manifest or a starter. */
export default async function ApplicationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ q?: string; page?: string; view?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const { entry } = await getTenant(tenant)
  const page = pageOf(query.page)
  const view: View = query.view === "list" ? "list" : "grid"
  const viewHref = (v: View) => {
    const next = new URLSearchParams()
    if (query.q) next.set("q", query.q)
    if (v === "list") next.set("view", "list")
    const s = next.toString()
    return s ? `?${s}` : "?"
  }
  const search = new URLSearchParams({
    q: query.q ?? "",
    offset: String((page - 1) * PAGE_SIZE),
    limit: String(PAGE_SIZE),
  })
  const [t, locale, list, github] = await Promise.all([
    getT(),
    getLocale(),
    load<{ applications: Application[]; total: number }>(
      `/tenants/${tenant}/applications?${search}`
    ),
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
  const create = importRepository.bind(null, tenant)
  return (
    <>
      <PageHeader title={t("apps.title")} description={t("apps.hint")}>
        {canWrite(entry) && (
          <>
            <CreateDialog
              variant="outline"
              trigger={t("apps.new")}
              title={t("apps.new")}
              description={t("apps.newHint")}
              action={createApplication.bind(null, tenant)}
              submit={t("common.create")}
            >
              <TextField
                name="name"
                label={t("common.name")}
                required
                maxLength={63}
                pattern="[a-z][a-z0-9\-]*"
                placeholder="shop"
              />
              <SelectField
                name="kind"
                label={t("apps.kind")}
                required
                options={KINDS.map((kind) => ({
                  value: kind,
                  label: t(`apps.kind.${kind}`),
                }))}
              />
              <SelectField
                name="preset"
                label={t("apps.preset")}
                description={t("apps.presetHint")}
                options={[
                  { value: "", label: t("apps.preset.none") },
                  ...KINDS.map((kind) => ({
                    group: t(`apps.kind.${kind}`),
                    options: PRESETS[kind].map((p) => ({ value: p, label: p })),
                  })),
                ]}
              />
            </CreateDialog>
            <CreateDialog
              variant="outline"
              wide
              trigger={t("apps.import")}
              title={t("apps.import")}
              description={t("apps.importHint")}
              action={importApplication.bind(null, tenant)}
              submit={t("common.create")}
            >
              <TextAreaField
                name="manifest"
                label={t("apps.manifest")}
                required
                rows={14}
                spellCheck={false}
                className="font-mono text-xs"
                placeholder={"version: 1\nname: shop\ncomponents:\n  …"}
              />
            </CreateDialog>
            <CreateDialog
              variant={repositories.length > 0 ? "outline" : "default"}
              icon={<GitBranchIcon data-icon="inline-start" />}
              trigger={t("apps.fromGitHub")}
              title={t("apps.fromGitHub")}
              description={t("apps.fromGitHubHint")}
              action={create}
              submit={t("common.create")}
            >
              <TextField
                name="repository"
                label={t("apps.repository")}
                required
                type="url"
                pattern="https://github\.com/.+/.+"
                placeholder="https://github.com/acme/shop"
              />
              <TextField
                name="branch"
                label={t("apps.branch")}
                defaultValue="main"
                required
              />
              <TextField
                name="path"
                label={t("apps.path")}
                description={t("apps.pathHint")}
                placeholder="."
              />
              <TextField
                name="token"
                label={t("apps.token")}
                description={t("apps.tokenHint")}
                type="password"
                autoComplete="off"
              />
            </CreateDialog>
            {repositories.length > 0 && (
              <CreateDialog
                icon={<GitBranchIcon data-icon="inline-start" />}
                trigger={t("apps.fromRepository")}
                title={t("apps.fromRepository")}
                description={t("apps.fromRepositoryHint")}
                action={create}
                submit={t("common.create")}
              >
                <SelectField
                  id="pick"
                  name="pick"
                  label={t("apps.repository")}
                  required
                  options={repositories.map((r) => ({
                    value: `${r.installation_id} ${r.html_url} ${r.default_branch}`,
                    label: r.full_name,
                  }))}
                />
                <TextField
                  id="pick-path"
                  name="path"
                  label={t("apps.path")}
                  description={t("apps.pathHint")}
                  placeholder="."
                />
                <CheckboxField
                  name="auto_deploy"
                  label={t("apps.autoDeploy")}
                  defaultChecked
                />
              </CreateDialog>
            )}
          </>
        )}
      </PageHeader>
      <div className="flex items-center gap-2">
        <SearchField
          placeholder={t("apps.search")}
          value={query.q}
          keep={{ view: view === "list" ? "list" : undefined }}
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
          columns={[
            t("common.name"),
            t("apps.state"),
            t("apps.domains"),
            t("apps.components"),
            t("apps.lastDeployment"),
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
              key: app.id,
              cells: [
                <Link
                  key="n"
                  href={`/t/${tenant}/applications/${app.id}`}
                  className="font-medium hover:underline"
                >
                  {app.name}
                </Link>,
                <DeploymentBadge
                  key="s"
                  status={latest?.status ?? null}
                  label={
                    latest
                      ? t(`apps.status.${latest.status}`)
                      : t("apps.notDeployed")
                  }
                />,
                <span
                  key="d"
                  className="font-mono text-xs text-muted-foreground"
                >
                  {hosts.join(" · ") || "–"}
                </span>,
                app.components.map((c) => c.name).join(", ") || "–",
                latest
                  ? `${latest.environment} · ${dateTime.format(new Date(latest.created_at))}`
                  : "–",
              ],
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
        params={{ q: query.q, view: view === "list" ? "list" : undefined }}
      />
    </>
  )
}
