import {
  GitBranchIcon,
  KeyRoundIcon,
  RotateCcwIcon,
  ScrollTextIcon,
  Trash2Icon,
} from "lucide-react"
import Link from "next/link"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/action-form"
import { CreateDialog } from "@/components/create-dialog"
import { DataTable } from "@/components/data-table"
import { SelectField, TextAreaField, TextField } from "@/components/field"
import { PageHeader } from "@/components/page-header"
import {
  DetailLayout,
  NextSteps,
  Panel,
  StatusPill,
  SummaryRow,
} from "@/components/panel"
import { Pager } from "@/components/pager"
import {
  DangerZone,
  SettingsPanel,
  SettingsSection,
  SettingsWithToc,
} from "@/components/settings-list"
import { DeploymentStatusDot } from "@/components/deployment-status"
import { Badge } from "@/components/ui/badge"
import { TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { UrlTabs } from "@/components/url-tabs"
import { ApiError, control } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canDeploy, canWrite, getTenant } from "@/lib/session"
import type {
  Application,
  ApplicationDeployment,
  ApplicationInputs,
  ApplicationResource,
  ApplicationSecret,
  ApplicationSource,
  DeploymentStatus,
  Realm,
  RealmClient,
} from "@/lib/types"

import {
  chooseSignIn,
  deleteApplication,
  deleteSecret,
  deploy,
  redeploy,
  restorePostgres,
  saveInputs,
  setSecret,
  setSource,
  updateManifest,
} from "../actions"

const TONE: Record<
  DeploymentStatus,
  "success" | "warning" | "danger" | "neutral"
> = {
  building: "warning",
  pending: "warning",
  releasing: "warning",
  rolling_out: "warning",
  succeeded: "success",
  failed: "danger",
  superseded: "neutral",
}

/** Image reference without the registry path, digest shortened. */
function shortImage(image: string) {
  const [name, digest] = image.split("@sha256:")
  const base = name.split("/").pop() ?? name
  return digest ? `${base}@${digest.slice(0, 12)}` : base
}

/** One hosted application: deployments, secrets, components and its editable manifest. */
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
  const [history, secrets, inputs] = await Promise.all([
    control<{ deployments: ApplicationDeployment[]; total: number }>(
      `${base}/deployments?${search}`
    ),
    control<ApplicationSecret[]>(`${base}/secrets`),
    control<ApplicationInputs>(`${base}/inputs`),
  ])
  const source = await control<ApplicationSource>(`${base}/source`).catch(
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 404) return null
      throw error
    }
  )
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
  const dateTime = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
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
  const shown = (d: ApplicationDeployment): DeploymentStatus =>
    d.status === "succeeded" && !live.has(d.id) ? "superseded" : d.status
  const writable = canWrite(entry)
  const tabs = ["overview", "deployments", "logs", "environment", "settings"]
  const tab = tabs.includes(query.tab ?? "")
    ? (query.tab as string)
    : query.logs
      ? "logs"
      : "overview"
  // Public addresses from the routes (wildcard hosts are not linkable).
  const domains = [
    ...new Set(
      app.components.flatMap((c) =>
        c.routes
          .filter((r) => !r.startsWith("*."))
          .map((r) => r.replace(/\/$/, ""))
      )
    ),
  ]
  return (
    <UrlTabs key={tab} defaultValue={tab}>
      <PageHeader title={app.name} description={app.environments.join(", ")}>
        {writable && (
          <CreateDialog
            trigger={t("apps.deploy")}
            title={t("apps.deploy")}
            description={t("apps.deployHint")}
            action={deploy.bind(null, tenant, app.id)}
            submit={t("apps.deploy")}
          >
            <SelectField
              name="environment"
              label={t("apps.environment")}
              defaultValue={app.environments[0]}
            >
              {app.environments.map((env) => (
                <option key={env} value={env}>
                  {env}
                </option>
              ))}
            </SelectField>
            {app.components
              .filter((component) => component.kind !== "workflow")
              .map((component) => (
                <TextField
                  key={component.name}
                  name={`image.${component.name}`}
                  label={t("apps.imageOf", { component: component.name })}
                  placeholder="ghcr.io/acme/app@sha256:…"
                  spellCheck={false}
                  className="font-mono text-xs"
                />
              ))}
          </CreateDialog>
        )}
      </PageHeader>
      <TabsList className="mt-4">
        <TabsTrigger value="overview">{t("apps.tab.overview")}</TabsTrigger>
        <TabsTrigger value="deployments">
          {t("apps.tab.deployments")}
        </TabsTrigger>
        <TabsTrigger value="logs">{t("apps.tab.logs")}</TabsTrigger>
        <TabsTrigger value="environment">
          {t("apps.tab.environment")}
          {inputs.missing.length > 0 && (
            <Badge variant="destructive" className="ml-1">
              {inputs.missing.length}
            </Badge>
          )}
        </TabsTrigger>
        <TabsTrigger value="settings">{t("apps.tab.settings")}</TabsTrigger>
      </TabsList>
      <TabsContent value="overview" className="flex flex-col gap-8 pt-4">
        {inputs.missing.length > 0 && (
          <SettingsSection
            title={t("apps.missing")}
            description={t("apps.missingHint", {
              environment: inputs.environment,
            })}
          >
            {writable ? (
              <SettingsPanel>
                <ActionForm
                  action={saveInputs.bind(
                    null,
                    tenant,
                    app.id,
                    inputs.environment
                  )}
                  submit={t("apps.saveInputs")}
                >
                  {inputs.missing.map((m) =>
                    m.kind === "secret" ? (
                      <TextField
                        key={`s-${m.name}`}
                        name={`secret.${m.name}`}
                        label={m.description ?? m.name}
                        hint={m.name}
                        type="password"
                        autoComplete="off"
                        required
                      />
                    ) : (
                      <TextField
                        key={`v-${m.name}`}
                        name={`variable.${m.name}`}
                        label={m.description ?? m.name}
                        hint={m.name}
                        required
                      />
                    )
                  )}
                </ActionForm>
              </SettingsPanel>
            ) : (
              <p className="text-sm text-muted-foreground">
                {inputs.missing.map((m) => m.name).join(", ")}
              </p>
            )}
          </SettingsSection>
        )}
        <DetailLayout
          rail={
            <>
              <Panel title={t("apps.configuration")}>
                <SummaryRow label={t("apps.status")}>
                  <StatusPill tone={latest ? TONE[latest.status] : "neutral"}>
                    {latest
                      ? t(`apps.status.${latest.status}`)
                      : t("apps.notDeployed")}
                  </StatusPill>
                </SummaryRow>
                <SummaryRow label={t("apps.environments")}>
                  {app.environments.join(", ")}
                </SummaryRow>
                <SummaryRow label={t("apps.repository")}>
                  {source
                    ? `${source.repository.replace(/^https:\/\/github\.com\//, "")}@${source.branch}`
                    : t("apps.manifestOnly")}
                </SummaryRow>
                {source && (
                  <SummaryRow label={t("apps.autoDeploy")}>
                    <StatusPill
                      tone={source.auto_deploy ? "success" : "neutral"}
                    >
                      {source.auto_deploy ? t("common.on") : t("common.off")}
                    </StatusPill>
                  </SummaryRow>
                )}
              </Panel>
              <Panel title={t("apps.domains")}>
                {domains.length === 0 ? (
                  <p className="px-4 py-3 text-sm text-muted-foreground">
                    {t("apps.noDomains")}
                  </p>
                ) : (
                  <ul className="divide-y">
                    {domains.map((domain) => (
                      <li key={domain} className="px-4 py-2.5">
                        <a
                          href={`https://${domain}`}
                          target="_blank"
                          rel="noreferrer"
                          className="block truncate text-sm text-primary underline-offset-4 hover:underline"
                        >
                          {domain}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
              <NextSteps
                title={t("overview.nextSteps")}
                steps={[
                  ...(source
                    ? []
                    : [
                        {
                          href: "?tab=settings",
                          icon: GitBranchIcon,
                          title: t("apps.next.connect"),
                          description: t("apps.next.connectHint"),
                        },
                      ]),
                  {
                    href: "?tab=environment",
                    icon: KeyRoundIcon,
                    title: t("apps.next.environment"),
                    description: t("apps.next.environmentHint"),
                  },
                  {
                    href: "?tab=logs",
                    icon: ScrollTextIcon,
                    title: t("apps.next.logs"),
                    description: t("apps.next.logsHint"),
                  },
                ]}
              />
            </>
          }
        >
          {latest && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border bg-card px-4 py-3 text-sm">
              <DeploymentStatusDot
                status={latest.status}
                label={t(`apps.status.${latest.status}`)}
              />
              <span className="text-muted-foreground">
                {latest.environment}
              </span>
              <span className="ml-auto text-muted-foreground">
                {dateTime.format(new Date(latest.created_at))}
              </span>
              {latest.message && (
                <span className="w-full text-xs text-destructive">
                  {latest.message}
                </span>
              )}
            </div>
          )}
          <Panel title={t("apps.components")}>
            <DataTable
              bare
              columns={[
                t("common.name"),
                t("apps.kind"),
                t("apps.port"),
                t("apps.routes"),
                t("apps.bindings"),
              ]}
              empty={t("apps.empty")}
              rows={app.components
                .filter((component) => !component.postgres)
                .map((component) => [
                  <code key="n" className="text-xs">
                    {component.name}
                  </code>,
                  t(`apps.kind.${component.kind}`),
                  component.port ?? "–",
                  component.routes.join(", ") || "–",
                  component.bindings.length > 0 ? (
                    <span key="b" className="flex flex-wrap gap-1">
                      {component.bindings.map((name) => (
                        <Badge key={name} variant="outline">
                          {name}
                        </Badge>
                      ))}
                    </span>
                  ) : (
                    "–"
                  ),
                ])}
            />
          </Panel>
          {app.resources.length > 0 && (
            <Panel title={t("apps.bindings")}>
              <DataTable
                bare
                columns={[
                  t("common.name"),
                  t("apps.resourceKind"),
                  t("apps.provider"),
                  t("apps.usedBy"),
                ]}
                empty="–"
                rows={app.resources.map((resource) => [
                  <Link
                    key="n"
                    href={resourceHref(`/t/${tenant}`, resource)}
                    className="font-mono text-xs hover:underline"
                  >
                    {resource.name}
                  </Link>,
                  <span key="k" className="flex items-center gap-2">
                    {t(`apps.resource.${resource.kind}`)}
                    {resource.version && (
                      <Badge variant="secondary">{resource.version}</Badge>
                    )}
                  </span>,
                  resource.provider === "external"
                    ? t("apps.providerExternal")
                    : t("apps.providerOpngw"),
                  resource.used_by.length > 0 ? (
                    <span key="u" className="flex flex-wrap gap-1">
                      {resource.used_by.map((name) => (
                        <Badge key={name} variant="outline">
                          {name}
                        </Badge>
                      ))}
                    </span>
                  ) : (
                    <span key="u" className="text-muted-foreground">
                      {t("apps.unused")}
                    </span>
                  ),
                ])}
              />
            </Panel>
          )}
          {latest?.containers && latest.containers.length > 0 && (
            <Panel title={t("apps.containers")}>
              <DataTable
                bare
                columns={[
                  t("apps.component"),
                  t("apps.replica"),
                  t("apps.state"),
                  t("apps.version"),
                  t("apps.detail"),
                ]}
                empty="–"
                rows={latest.containers.map((c) => [
                  <code key="n" className="text-xs">
                    {c.component}
                  </code>,
                  c.replica,
                  c.state,
                  c.current ? t("apps.versionNew") : t("apps.versionOld"),
                  c.exit_code !== null
                    ? t("apps.exitCode", { code: String(c.exit_code) })
                    : (c.message ?? "–"),
                ])}
              />
            </Panel>
          )}
          <Panel title={t("apps.recentDeployments")} href="?tab=deployments">
            <DataTable
              bare
              columns={[
                t("apps.deployedAt"),
                t("apps.environment"),
                t("apps.status"),
              ]}
              empty={t("apps.noDeployments")}
              rows={history.deployments
                .slice(0, 5)
                .map((d) => [
                  dateTime.format(new Date(d.created_at)),
                  d.environment,
                  <DeploymentStatusDot
                    key="s"
                    status={shown(d)}
                    label={t(`apps.status.${shown(d)}`)}
                  />,
                ])}
            />
          </Panel>
        </DetailLayout>
      </TabsContent>
      <TabsContent value="deployments" className="flex flex-col gap-8 pt-4">
        <SettingsSection
          title={t("apps.deployments")}
          description={t("apps.deploymentsHint")}
        >
          <DataTable
            columns={[
              t("apps.deployment"),
              t("apps.status"),
              t("apps.images"),
              t("apps.deployedAt"),
              "",
            ]}
            empty={t("apps.noDeployments")}
            rows={history.deployments.map((d) => [
              <div key="i" className="flex flex-col">
                <code className="text-xs font-semibold">{d.id.slice(-8)}</code>
                <span className="text-xs text-muted-foreground">
                  {d.environment}
                </span>
              </div>,
              <div key="s" className="flex flex-col gap-0.5">
                <DeploymentStatusDot
                  status={shown(d)}
                  label={t(`apps.status.${shown(d)}`)}
                />
                {d.message && (
                  <span className="text-xs text-muted-foreground">
                    {d.message}
                  </span>
                )}
              </div>,
              <code key="m" className="text-xs text-muted-foreground">
                {Object.entries(d.images)
                  .map(([c, image]) => `${c}: ${shortImage(image)}`)
                  .join(", ")}
              </code>,
              <span key="t" className="whitespace-nowrap text-muted-foreground">
                {dateTime.format(new Date(d.created_at))}
              </span>,
              writable && d.status !== "pending" ? (
                <ActionForm
                  key="r"
                  action={redeploy.bind(null, tenant, app.id, d.id)}
                  submit={t("apps.redeploy")}
                  confirm={t("apps.redeployConfirm")}
                  icon={<RotateCcwIcon />}
                  size="sm"
                  variant="outline"
                />
              ) : null,
            ])}
          />
          <Pager
            page={page}
            total={history.total}
            params={{ tab: "deployments" }}
          />
        </SettingsSection>
        {latest?.builds && latest.builds.length > 0 && (
          <SettingsSection
            title={t("apps.builds")}
            description={t("apps.buildsHint")}
          >
            <div className="flex flex-col gap-3">
              {latest.builds.map((b) => (
                <details key={b.component} className="rounded-lg border p-3">
                  <summary className="flex cursor-pointer items-center gap-2 text-sm">
                    <code className="text-xs">{b.component}</code>
                    <Badge
                      variant={
                        b.status === "failed"
                          ? "destructive"
                          : b.status === "succeeded"
                            ? "default"
                            : "outline"
                      }
                    >
                      {t(`apps.build.${b.status}`)}
                    </Badge>
                    {b.error && (
                      <span className="text-xs text-muted-foreground">
                        {b.error}
                      </span>
                    )}
                  </summary>
                  <pre className="mt-2 max-h-96 overflow-auto rounded bg-muted p-2 text-xs">
                    {b.log || "–"}
                  </pre>
                </details>
              ))}
            </div>
          </SettingsSection>
        )}
      </TabsContent>
      <TabsContent value="logs" className="flex flex-col gap-8 pt-4">
        {history.total === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("apps.noDeployments")}
          </p>
        ) : (
          <SettingsSection
            title={t("apps.logs")}
            description={t("apps.logsHint")}
          >
            <form method="get" className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="tab" value="logs" />
              <SelectField
                name="logs"
                label={t("apps.component")}
                defaultValue={logComponent ?? app.components[0]?.name}
              >
                {app.components
                  .filter((c) => c.kind !== "workflow")
                  .map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
              </SelectField>
              <SelectField
                name="tail"
                label={t("apps.logLines")}
                defaultValue={query.tail ?? "200"}
              >
                {["100", "200", "500", "1000"].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </SelectField>
              <button
                type="submit"
                className="h-9 rounded-md border px-3 text-sm hover:bg-muted"
              >
                {t("apps.showLogs")}
              </button>
            </form>
            {logs && "error" in logs && (
              <p className="text-sm text-destructive">{String(logs.error)}</p>
            )}
            {logs && !("error" in logs) && (
              <pre className="max-h-[32rem] overflow-auto rounded-lg border bg-muted p-3 text-xs">
                {logs.lines.length === 0
                  ? t("apps.noLogs")
                  : logs.lines
                      .map(
                        (l) =>
                          `${l.time.slice(0, 19).replace("T", " ")} #${l.replica}${l.stream === "stderr" ? " !" : "  "} ${l.text}`
                      )
                      .join("\n")}
              </pre>
            )}
          </SettingsSection>
        )}
      </TabsContent>
      <TabsContent value="environment" className="flex flex-col gap-8 pt-4">
        {inputs.missing.length > 0 && (
          <SettingsSection
            title={t("apps.missing")}
            description={t("apps.missingHint", {
              environment: inputs.environment,
            })}
          >
            {writable ? (
              <SettingsPanel>
                <ActionForm
                  action={saveInputs.bind(
                    null,
                    tenant,
                    app.id,
                    inputs.environment
                  )}
                  submit={t("apps.saveInputs")}
                >
                  {inputs.missing.map((m) =>
                    m.kind === "secret" ? (
                      <TextField
                        key={`s-${m.name}`}
                        name={`secret.${m.name}`}
                        label={m.description ?? m.name}
                        hint={m.name}
                        type="password"
                        autoComplete="off"
                        required
                      />
                    ) : (
                      <TextField
                        key={`v-${m.name}`}
                        name={`variable.${m.name}`}
                        label={m.description ?? m.name}
                        hint={m.name}
                        required
                      />
                    )
                  )}
                </ActionForm>
              </SettingsPanel>
            ) : (
              <p className="text-sm text-muted-foreground">
                {inputs.missing.map((m) => m.name).join(", ")}
              </p>
            )}
          </SettingsSection>
        )}
        {inputs.variables.length > 0 && (
          <SettingsSection
            title={t("apps.variables")}
            description={t("apps.variablesHint", {
              environment: inputs.environment,
            })}
          >
            {writable ? (
              <SettingsPanel>
                <ActionForm
                  action={saveInputs.bind(
                    null,
                    tenant,
                    app.id,
                    inputs.environment
                  )}
                  submit={t("apps.saveInputs")}
                >
                  {inputs.variables.map((v) => (
                    <TextField
                      key={v.name}
                      name={`variable.${v.name}`}
                      label={v.name}
                      hint={v.description ?? undefined}
                      defaultValue={v.value ?? ""}
                      placeholder={v.default ?? ""}
                    />
                  ))}
                </ActionForm>
              </SettingsPanel>
            ) : (
              <DataTable
                columns={[t("common.name"), t("apps.value")]}
                empty="–"
                rows={inputs.variables.map((v) => [
                  v.name,
                  v.value ?? v.default ?? "–",
                ])}
              />
            )}
          </SettingsSection>
        )}
        <SettingsSection
          title={t("apps.secrets")}
          description={t("apps.secretsHint")}
          action={
            writable && (
              <CreateDialog
                secondary
                trigger={t("apps.setSecret")}
                title={t("apps.setSecret")}
                description={t("apps.setSecretHint")}
                action={setSecret.bind(null, tenant, app.id)}
                submit={t("apps.setSecret")}
              >
                <SelectField
                  name="environment"
                  label={t("apps.environment")}
                  defaultValue={app.environments[0]}
                >
                  {app.environments.map((env) => (
                    <option key={env} value={env}>
                      {env}
                    </option>
                  ))}
                </SelectField>
                <TextField
                  name="name"
                  label={t("common.name")}
                  required
                  pattern="[A-Za-z0-9_\-]{1,128}"
                  placeholder="database-url"
                />
                <TextAreaField
                  name="value"
                  label={t("apps.secretValue")}
                  required
                  rows={3}
                  spellCheck={false}
                  autoComplete="off"
                  className="font-mono text-xs"
                />
              </CreateDialog>
            )
          }
        >
          <DataTable
            columns={[
              t("apps.environment"),
              t("common.name"),
              t("apps.source"),
              t("apps.changedAt"),
              "",
            ]}
            empty={t("apps.noSecrets")}
            rows={secrets.map((s) => [
              s.environment,
              <code key="n" className="text-xs">
                {s.name}
              </code>,
              t(
                `apps.source.${inputs.secrets.find((i) => i.name === s.name)?.source ?? "input"}`
              ),
              dateTime.format(new Date(s.updated_at)),
              writable ? (
                <ActionForm
                  key="d"
                  action={deleteSecret.bind(
                    null,
                    tenant,
                    app.id,
                    s.environment,
                    s.name
                  )}
                  submit={t("apps.deleteSecret")}
                  confirm={t("apps.deleteSecretConfirm")}
                  icon={<Trash2Icon />}
                  size="sm"
                  variant="outline"
                />
              ) : null,
            ])}
          />
        </SettingsSection>
      </TabsContent>
      <TabsContent value="settings" className="pt-4">
        <SettingsWithToc
          label={t("apps.tab.settings")}
          toc={[
            ...inputs.sign_in.map((s) => ({
              id: `sign-in-${s.resource}`,
              label: t("apps.signInSection", { name: s.resource }),
            })),
            ...app.components
              .filter((c) => c.postgres)
              .map((c) => ({
                id: `postgres-${c.name}`,
                label: t("apps.postgresSection", { name: c.name }),
              })),
            { id: "repository", label: t("apps.repositorySection") },
            { id: "manifest", label: t("apps.manifest") },
            ...(writable
              ? [{ id: "danger", label: t("apps.dangerZone"), danger: true }]
              : []),
          ]}
        >
          {inputs.sign_in.map((s) => (
            <SettingsSection
              id={`sign-in-${s.resource}`}
              key={s.resource}
              title={t("apps.signInSection", { name: s.resource })}
              description={t("apps.signInHint")}
            >
              <p className="text-sm text-muted-foreground">
                {s.directory && s.client
                  ? t("apps.signInBound", {
                      directory: s.directory.name,
                      client: s.client.name,
                    })
                  : s.directory
                    ? t("apps.signInNoClient", { directory: s.directory.name })
                    : s.domain
                      ? t("apps.signInCreates", {
                          directory: s.wanted,
                          domain: s.domain,
                        })
                      : t("apps.signInPending", { directory: s.wanted })}
              </p>
              {writable && directories.length > 0 && (
                <CreateDialog
                  compact
                  trigger={t("apps.signInChoose")}
                  title={t("apps.signInChoose")}
                  description={t("apps.signInConfirm")}
                  action={chooseSignIn.bind(null, tenant, app.id, s.resource)}
                  submit={t("common.save")}
                >
                  <SelectField
                    name="environment"
                    label={t("apps.environment")}
                    defaultValue={inputs.environment}
                  >
                    {app.environments.map((env) => (
                      <option key={env} value={env}>
                        {env}
                      </option>
                    ))}
                  </SelectField>
                  <SelectField
                    name="choice"
                    label={t("apps.signInChoice")}
                    defaultValue={
                      s.directory
                        ? s.client
                          ? `${s.directory.id}/${s.client.id}`
                          : s.directory.id
                        : undefined
                    }
                  >
                    {directories.flatMap(({ realm, clients }) => [
                      <option key={realm.id} value={realm.id}>
                        {t("apps.signInNew", { directory: realm.name })}
                      </option>,
                      ...clients.map((c) => (
                        <option key={c.id} value={`${realm.id}/${c.id}`}>
                          {t("apps.signInExisting", {
                            directory: realm.name,
                            client: c.name,
                          })}
                        </option>
                      )),
                    ])}
                  </SelectField>
                </CreateDialog>
              )}
            </SettingsSection>
          ))}
          {app.components
            .filter((c) => c.postgres)
            .map((c) => (
              <SettingsSection
                id={`postgres-${c.name}`}
                key={c.name}
                title={t("apps.postgresSection", { name: c.name })}
                description={t("apps.postgresHint")}
              >
                {canDeploy(entry) && app.environments.length > 0 && (
                  <CreateDialog
                    compact
                    trigger={t("apps.postgresRestore")}
                    title={t("apps.postgresRestore")}
                    description={t("apps.postgresRestoreConfirm")}
                    action={restorePostgres.bind(null, tenant, app.id, c.name)}
                    submit={t("apps.postgresRestore")}
                  >
                    <SelectField
                      name="environment"
                      label={t("apps.environment")}
                      defaultValue={app.environments[0]}
                    >
                      {app.environments.map((env) => (
                        <option key={env} value={env}>
                          {env}
                        </option>
                      ))}
                    </SelectField>
                    <TextField
                      name="at"
                      type="datetime-local"
                      label={t("databases.restoreAt")}
                      required
                    />
                  </CreateDialog>
                )}
              </SettingsSection>
            ))}
          <SettingsSection
            id="repository"
            title={t("apps.repositorySection")}
            description={
              source
                ? t("apps.sourceHint", { repository: source.repository })
                : t("apps.noSource")
            }
          >
            {writable && (
              <SettingsPanel>
                <ActionForm
                  action={setSource.bind(null, tenant, app.id)}
                  submit={t("apps.saveSource")}
                >
                  <TextField
                    name="repository"
                    label={t("apps.repository")}
                    required
                    type="url"
                    defaultValue={source?.repository ?? ""}
                    placeholder="https://github.com/acme/shop"
                  />
                  <TextField
                    name="branch"
                    label={t("apps.branch")}
                    defaultValue={source?.branch ?? "main"}
                    required
                  />
                  <TextField
                    name="path"
                    label={t("apps.path")}
                    hint={t("apps.pathHint")}
                    defaultValue={source?.path ?? ""}
                  />
                  <TextField
                    name="token"
                    label={t("apps.token")}
                    hint={
                      source?.has_token
                        ? t("apps.tokenKept")
                        : t("apps.tokenHint")
                    }
                    type="password"
                    autoComplete="off"
                  />
                </ActionForm>
              </SettingsPanel>
            )}
          </SettingsSection>
          <SettingsSection
            id="manifest"
            title={t("apps.manifest")}
            description={t("apps.importHint")}
          >
            {writable ? (
              <SettingsPanel>
                <ActionForm
                  action={updateManifest.bind(null, tenant, app.id)}
                  submit={t("apps.saveManifest")}
                >
                  <TextAreaField
                    name="manifest"
                    label={t("apps.manifest")}
                    defaultValue={app.manifest}
                    required
                    rows={24}
                    spellCheck={false}
                    className="font-mono text-xs"
                  />
                </ActionForm>
              </SettingsPanel>
            ) : (
              <pre className="overflow-x-auto rounded-lg border bg-muted p-3 text-xs">
                {app.manifest}
              </pre>
            )}
          </SettingsSection>
          {writable && (
            <SettingsSection id="danger" title={t("apps.dangerZone")}>
              <DangerZone
                rows={[
                  {
                    title: t("apps.delete"),
                    description: t("apps.deleteHint"),
                    action: (
                      <ActionForm
                        action={deleteApplication.bind(null, tenant, app.id)}
                        submit={t("apps.delete")}
                        confirm={t("apps.deleteConfirm")}
                        icon={<Trash2Icon />}
                        variant="destructive"
                      />
                    ),
                  },
                ]}
              />
            </SettingsSection>
          )}
        </SettingsWithToc>
      </TabsContent>
    </UrlTabs>
  )
}

/** Where a binding's resource is managed in the console. */
function resourceHref(base: string, resource: ApplicationResource): string {
  switch (resource.kind) {
    case "bucket":
      return `${base}/storage`
    case "oidc":
      return `${base}/directories`
    default:
      return `${base}/databases`
  }
}
