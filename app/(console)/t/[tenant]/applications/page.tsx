import { LayersIcon } from "lucide-react"
import Link from "next/link"

import { CreateDialog } from "@/components/create-dialog"
import { DeploymentStatusDot } from "@/components/deployment-status"
import {
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/field"
import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/page-header"
import { Pager } from "@/components/pager"
import { SearchBar } from "@/components/search-bar"
import { Badge } from "@/components/ui/badge"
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

/** Hosted applications of the tenant (M18): create from a starter or import an opngw.yaml. */
export default async function ApplicationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ q?: string; page?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const { entry } = await getTenant(tenant)
  const page = pageOf(query.page)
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
  const dateTime = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const repositories =
    github.installations.length > 0
      ? await load<GitHubRepository[]>(
          `/tenants/${tenant}/github/repositories`
        ).catch(() => [])
      : []
  return (
    <>
      <PageHeader title={t("apps.title")} description={t("apps.hint")}>
        {canWrite(entry) && (
          <>
            {repositories.length > 0 && (
              <CreateDialog
                trigger={t("apps.fromRepository")}
                title={t("apps.fromRepository")}
                description={t("apps.fromRepositoryHint")}
                action={importRepository.bind(null, tenant)}
                submit={t("common.create")}
              >
                <SelectField name="pick" label={t("apps.repository")} required>
                  {repositories.map((r) => (
                    <option
                      key={r.full_name}
                      value={`${r.installation_id} ${r.html_url} ${r.default_branch}`}
                    >
                      {r.full_name}
                    </option>
                  ))}
                </SelectField>
                <TextField
                  name="path"
                  label={t("apps.path")}
                  hint={t("apps.pathHint")}
                  placeholder="."
                />
                <CheckboxField
                  name="auto_deploy"
                  label={t("apps.autoDeploy")}
                  defaultChecked
                />
              </CreateDialog>
            )}
            <CreateDialog
              secondary={repositories.length > 0}
              trigger={t("apps.fromGitHub")}
              title={t("apps.fromGitHub")}
              description={t("apps.fromGitHubHint")}
              action={importRepository.bind(null, tenant)}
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
                hint={t("apps.pathHint")}
                placeholder="."
              />
              <TextField
                name="token"
                label={t("apps.token")}
                hint={t("apps.tokenHint")}
                type="password"
                autoComplete="off"
              />
            </CreateDialog>
            <CreateDialog
              secondary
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
              secondary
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
              <SelectField name="kind" label={t("apps.kind")} required>
                {KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {t(`apps.kind.${kind}`)}
                  </option>
                ))}
              </SelectField>
              <SelectField
                name="preset"
                label={t("apps.preset")}
                hint={t("apps.presetHint")}
              >
                <option value="">{t("apps.preset.none")}</option>
                {KINDS.map((kind) => (
                  <optgroup key={kind} label={t(`apps.kind.${kind}`)}>
                    {PRESETS[kind].map((preset) => (
                      <option key={preset} value={preset}>
                        {preset}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </SelectField>
            </CreateDialog>
          </>
        )}
      </PageHeader>
      <SearchBar
        placeholder={t("apps.search")}
        value={query.q}
        reload={t("search.reload")}
      />
      {list.applications.length === 0 ? (
        <EmptyState
          icon={LayersIcon}
          title={t("apps.emptyTitle")}
          description={t("apps.emptyHint")}
        >
          {github.installations.length === 0 && github.install_url && (
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href={`/t/${tenant}/github`} />}
            >
              {t("apps.connectGitHub")}
            </Button>
          )}
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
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
              <li key={app.id}>
                <Link
                  href={`/t/${tenant}/applications/${app.id}`}
                  className="flex h-full flex-col gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-primary"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="truncate font-semibold">{app.name}</span>
                    <DeploymentStatusDot
                      status={latest?.status ?? null}
                      label={
                        latest
                          ? t(`apps.status.${latest.status}`)
                          : t("apps.notDeployed")
                      }
                    />
                  </div>
                  <span className="truncate text-sm text-muted-foreground">
                    {hosts.length > 0 ? hosts.join(" · ") : t("apps.noDomains")}
                  </span>
                  <span className="flex flex-wrap gap-1">
                    {app.components.map((component) => (
                      <Badge key={component.name} variant="secondary">
                        {component.name}
                      </Badge>
                    ))}
                  </span>
                  <span className="mt-auto text-xs text-muted-foreground">
                    {latest
                      ? `${latest.environment} · ${dateTime.format(new Date(latest.created_at))}`
                      : app.environments.join(", ")}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      <Pager page={page} total={list.total} params={{ q: query.q }} />
    </>
  )
}
