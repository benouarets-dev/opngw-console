import { RocketIcon } from "lucide-react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { DeploymentBadge } from "@/components/apps/deployment-status"
import { CopyButton } from "@/components/page/copy-button"
import { CreateDialog } from "@/components/page/create-dialog"
import { SelectField, TextField } from "@/components/page/fields"
import { LinkTabs } from "@/components/page/link-tabs"
import { PageHeader } from "@/components/page/page-header"
import { ApiError, control } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canDeploy, canWrite, getTenant } from "@/lib/session"
import type {
  Application,
  ApplicationDeployment,
  ApplicationInputs,
  ApplicationSecret,
  ApplicationSource,
  DeploymentStatus,
  Realm,
  RealmClient,
} from "@/lib/types"

import { deploy } from "../actions"
import {
  type Context,
  DeploymentsTab,
  EnvironmentTab,
  LogsTab,
  OverviewTab,
  SettingsTab,
} from "./tabs"

const TABS = ["overview", "deployments", "logs", "environment", "settings"]

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tenant: string; application: string }>
}): Promise<Metadata> {
  const { tenant, application } = await params
  const app = await control<Application>(
    `/tenants/${tenant}/applications/${application}`
  ).catch(() => null)
  return { title: app?.name }
}

/**
 * One hosted application: status and components, deployments and builds, logs, variables and
 * secrets, and its settings (sign-in, PostgreSQL restore, repository, manifest, delete).
 */
export default async function ApplicationPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; application: string }>
  searchParams: Promise<{
    page?: string
    logs?: string
    tail?: string
    tab?: string
  }>
}) {
  const [{ tenant, application: id }, query] = await Promise.all([
    params,
    searchParams,
  ])
  const { entry } = await getTenant(tenant)
  const page = pageOf(query.page)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  let app: Application
  try {
    app = await control<Application>(`/tenants/${tenant}/applications/${id}`)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  }
  const base = `/tenants/${tenant}/applications/${id}`
  const search = new URLSearchParams({
    offset: String((page - 1) * PAGE_SIZE),
    limit: String(PAGE_SIZE),
  })
  const [history, secrets, inputs, source] = await Promise.all([
    control<{ deployments: ApplicationDeployment[]; total: number }>(
      `${base}/deployments?${search}`
    ),
    control<ApplicationSecret[]>(`${base}/secrets`),
    control<ApplicationInputs>(`${base}/inputs`),
    control<ApplicationSource>(`${base}/source`).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 404) return null
      throw error
    }),
  ])
  // Directories and their web applications to choose from, only for sign-in resources.
  const directories =
    inputs.sign_in.length > 0
      ? await Promise.all(
          (await control<Realm[]>(`/tenants/${tenant}/realms`)).map(
            async (realm) => ({
              realm,
              clients: (
                await control<RealmClient[]>(
                  `/tenants/${tenant}/realms/${realm.id}/clients`
                )
              ).filter((c) => c.kind === "web"),
            })
          )
        )
      : []
  // Logs are read from the runner only when asked for (it may be slow or offline).
  const logComponent = app.components.find((c) => c.name === query.logs)?.name
  const logs = logComponent
    ? await control<{
        lines: { replica: number; stream: string; time: string; text: string }[]
      }>(
        `${base}/logs?${new URLSearchParams({
          component: logComponent,
          tail: String(Math.min(Number(query.tail) || 200, 1000)),
        })}`
      ).catch((error: unknown) => ({
        lines: [],
        error: error instanceof Error ? error.message : String(error),
      }))
    : null
  const latest = history.deployments[0]
    ? await control<ApplicationDeployment>(
        `${base}/deployments/${history.deployments[0].id}`
      )
    : null
  // The newest succeeded deployment per environment is live; older succeeded ones are replaced.
  const live = new Set(
    Object.values(
      Object.fromEntries(
        history.deployments
          .filter((d) => d.status === "succeeded")
          .reverse()
          .map((d) => [d.environment, d.id])
      )
    )
  )
  const tab = TABS.includes(query.tab ?? "")
    ? (query.tab as string)
    : query.logs
      ? "logs"
      : "overview"
  const ctx: Context = {
    t,
    tenant,
    app,
    inputs,
    secrets,
    source,
    latest,
    history,
    directories,
    page,
    writable: canWrite(entry),
    deployable: canDeploy(entry),
    dateTime: new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
    }),
    shown: (d): DeploymentStatus =>
      d.status === "succeeded" && !live.has(d.id) ? "superseded" : d.status,
    logs: { component: logComponent, tail: query.tail, result: logs },
  }
  const missing = inputs.missing.length
  return (
    <>
      <PageHeader
        title={app.name}
        badge={
          <DeploymentBadge
            status={latest?.status ?? null}
            label={
              latest ? t(`apps.status.${latest.status}`) : t("apps.notDeployed")
            }
          />
        }
        meta={
          <>
            <span>
              {t("apps.environments")}: {app.environments.join(", ") || "–"}
            </span>
            <span>
              {t("apps.createdAt")}:{" "}
              {ctx.dateTime.format(new Date(app.created_at))}
            </span>
            <span className="inline-flex items-center gap-1">
              <code className="font-mono text-xs">{app.id}</code>
              <CopyButton value={app.id} label={t("apps.copyId")} />
            </span>
          </>
        }
      >
        {ctx.writable && (
          <CreateDialog
            icon={<RocketIcon data-icon="inline-start" />}
            trigger={t("apps.deploy")}
            title={t("apps.deploy")}
            description={t("apps.deployHint")}
            action={deploy.bind(null, tenant, app.id)}
            submit={t("apps.deploy")}
            sections={[
              {
                value: "images",
                label: t("apps.images"),
                content: (
                  <>
                    {app.components
                      .filter((component) => component.kind !== "workflow")
                      .map((component) => (
                        <TextField
                          key={component.name}
                          name={`image.${component.name}`}
                          label={t("apps.imageOf", {
                            component: component.name,
                          })}
                          placeholder="ghcr.io/acme/app@sha256:…"
                          spellCheck={false}
                          className="font-mono text-xs"
                        />
                      ))}
                  </>
                ),
              },
            ]}
          >
            <SelectField
              id="deploy-environment"
              name="environment"
              label={t("apps.environment")}
              defaultValue={app.environments[0]}
              options={app.environments.map((env) => ({
                value: env,
                label: env,
              }))}
            />
          </CreateDialog>
        )}
      </PageHeader>
      <LinkTabs
        value={tab}
        tabs={TABS.map((value) => ({
          value,
          href: value === "overview" ? "?" : `?tab=${value}`,
          label: t(`apps.tab.${value}` as "apps.tab.overview"),
          badge: value === "environment" && missing > 0 ? missing : undefined,
        }))}
      />
      {tab === "overview" && <OverviewTab ctx={ctx} />}
      {tab === "deployments" && <DeploymentsTab ctx={ctx} />}
      {tab === "logs" && <LogsTab ctx={ctx} />}
      {tab === "environment" && <EnvironmentTab ctx={ctx} />}
      {tab === "settings" && <SettingsTab ctx={ctx} />}
    </>
  )
}
