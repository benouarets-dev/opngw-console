import {
  BoxIcon,
  ContainerIcon,
  DatabaseIcon,
  ExternalLinkIcon,
  GitBranchIcon,
  HardDriveIcon,
  KeyRoundIcon,
  type LucideIcon,
  RocketIcon,
  RotateCcwIcon,
  ScrollTextIcon,
  ShieldCheckIcon,
  TerminalIcon,
  Trash2Icon,
  TriangleAlertIcon,
  VariableIcon,
} from "lucide-react"

import { DeploymentBadge } from "@/components/apps/deployment-status"
import { ActionForm } from "@/components/page/action-form"
import { Code } from "@/components/page/code"
import { CreateDialog } from "@/components/page/create-dialog"
import { NewButton } from "@/components/page/new-button"
import { DangerZone } from "@/components/page/danger-zone"
import { DataTable } from "@/components/page/data-table"
import { DetailList } from "@/components/page/detail-list"
import { EmptyState } from "@/components/page/empty-state"
import { SelectField, TextAreaField, TextField } from "@/components/page/fields"
import { DetailLayout, TocLayout } from "@/components/page/layouts"
import { NextSteps } from "@/components/page/link-list"
import { NameCell } from "@/components/page/name-cell"
import { Pager } from "@/components/page/pager"
import { SectionCard } from "@/components/page/section-card"
import { StatusBadge } from "@/components/page/status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { Translate } from "@/lib/i18n"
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
  redeploy,
  restorePostgres,
  saveInputs,
  setSource,
  updateManifest,
} from "../actions"

/** Everything the tabs of the application page show, loaded once by the page. */
export interface Context {
  t: Translate
  tenant: string
  app: Application
  inputs: ApplicationInputs
  secrets: ApplicationSecret[]
  source: ApplicationSource | null
  /** The newest deployment with containers and builds. */
  latest: ApplicationDeployment | null
  history: { deployments: ApplicationDeployment[]; total: number }
  directories: { realm: Realm; clients: RealmClient[] }[]
  page: number
  writable: boolean
  deployable: boolean
  dateTime: Intl.DateTimeFormat
  /** Status to show: replaced live deployments are "superseded". */
  shown: (d: ApplicationDeployment) => DeploymentStatus
  logs: {
    component?: string
    tail?: string
    result: {
      lines: { replica: number; stream: string; time: string; text: string }[]
      error?: string
    } | null
  }
}

/** Image reference without the registry path, digest shortened. */
function shortImage(image: string) {
  const [name, digest] = image.split("@sha256:")
  const base = name.split("/").pop() ?? name
  return digest ? `${base}@${digest.slice(0, 12)}` : base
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

/** The icon of a binding's resource, as on its list page. */
function resourceIcon(resource: ApplicationResource): LucideIcon {
  switch (resource.kind) {
    case "bucket":
      return HardDriveIcon
    case "oidc":
      return ShieldCheckIcon
    default:
      return DatabaseIcon
  }
}

const environmentOptions = (app: Application) =>
  app.environments.map((env) => ({ value: env, label: env }))

const Muted = ({ children }: { children: React.ReactNode }) => (
  <span className="text-muted-foreground">{children}</span>
)

const Names = ({ names }: { names: string[] }) =>
  names.length > 0 ? (
    <span className="flex flex-wrap gap-1">
      {names.map((name) => (
        <Badge key={name} variant="outline">
          {name}
        </Badge>
      ))}
    </span>
  ) : (
    <Muted>–</Muted>
  )

/** Inputs the manifest asks for before the first deployment (overview and environment tabs). */
function MissingInputs({ ctx }: { ctx: Context }) {
  const { t, inputs, app, tenant } = ctx
  if (inputs.missing.length === 0) return null
  const title = (
    <span className="flex items-center gap-2">
      <TriangleAlertIcon className="size-4 text-warning" />
      {t("apps.missing")}
    </span>
  )
  const description = t("apps.missingHint", {
    environment: inputs.environment,
  })
  if (!ctx.writable) {
    return (
      <SectionCard title={title} description={description}>
        <Names names={inputs.missing.map((m) => m.name)} />
      </SectionCard>
    )
  }
  return (
    <ActionForm
      title={title}
      description={description}
      action={saveInputs.bind(null, tenant, app.id, inputs.environment)}
      submit={t("apps.saveInputs")}
    >
      {inputs.missing.map((m) =>
        m.kind === "secret" ? (
          <TextField
            key={`s-${m.name}`}
            id={`missing-secret-${m.name}`}
            name={`secret.${m.name}`}
            label={m.description ?? m.name}
            description={<code className="font-mono text-xs">{m.name}</code>}
            type="password"
            autoComplete="off"
            required
          />
        ) : (
          <TextField
            key={`v-${m.name}`}
            id={`missing-variable-${m.name}`}
            name={`variable.${m.name}`}
            label={m.description ?? m.name}
            description={<code className="font-mono text-xs">{m.name}</code>}
            required
          />
        )
      )}
    </ActionForm>
  )
}

export function OverviewTab({ ctx }: { ctx: Context }) {
  const { t, app, tenant, latest, source, history, dateTime } = ctx
  const base = `/t/${tenant}`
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
    <>
      <MissingInputs ctx={ctx} />
      <DetailLayout
        rail={
          <>
            <DetailList
              title={t("apps.configuration")}
              rows
              items={[
                {
                  label: t("apps.status"),
                  value: (
                    <DeploymentBadge
                      status={latest?.status ?? null}
                      label={
                        latest
                          ? t(`apps.status.${latest.status}`)
                          : t("apps.notDeployed")
                      }
                    />
                  ),
                },
                {
                  label: t("apps.environments"),
                  value: app.environments.join(", ") || "–",
                },
                {
                  label: t("apps.repository"),
                  value: source ? (
                    <span className="font-mono text-xs">
                      {`${source.repository.replace(/^https:\/\/github\.com\//, "")}@${source.branch}`}
                    </span>
                  ) : (
                    t("apps.manifestOnly")
                  ),
                },
                ...(source
                  ? [
                      {
                        label: t("apps.autoDeployShort"),
                        value: (
                          <StatusBadge
                            tone={source.auto_deploy ? "success" : "neutral"}
                          >
                            {source.auto_deploy
                              ? t("common.on")
                              : t("common.off")}
                          </StatusBadge>
                        ),
                      },
                    ]
                  : []),
              ]}
            />
            <SectionCard title={t("apps.domains")} flush>
              {domains.length === 0 ? (
                <p className="px-4 pb-4 text-muted-foreground">
                  {t("apps.noDomains")}
                </p>
              ) : (
                <ul className="divide-y">
                  {domains.map((domain) => (
                    <li key={domain}>
                      <a
                        href={`https://${domain}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-2 px-4 py-2.5 font-mono text-xs transition-colors hover:bg-muted/50"
                      >
                        <span className="min-w-0 flex-1 truncate">
                          {domain}
                        </span>
                        <ExternalLinkIcon className="size-3.5 shrink-0 text-muted-foreground" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>
            <NextSteps
              title={t("overview.nextSteps")}
              steps={[
                ...(source
                  ? []
                  : [
                      {
                        href: "?tab=settings#repository",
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
          <SectionCard
            title={t("apps.latestDeployment")}
            description={`${latest.environment} · ${dateTime.format(new Date(latest.created_at))}`}
            action={
              <DeploymentBadge
                status={latest.status}
                label={t(`apps.status.${latest.status}`)}
              />
            }
          >
            {latest.message && (
              <p className="text-sm text-destructive">{latest.message}</p>
            )}
          </SectionCard>
        )}
        <SectionCard title={t("apps.components")} flush>
          <DataTable
            bare
            id="app-components"
            columns={[
              { id: "name", header: t("common.name"), sortable: true },
              { id: "kind", header: t("apps.kind") },
              { id: "port", header: t("apps.port"), align: "right" },
              { id: "routes", header: t("apps.routes") },
              { id: "bindings", header: t("apps.bindings") },
            ]}
            empty={t("apps.empty")}
            emptyIcon={BoxIcon}
            rows={app.components
              .filter((component) => !component.postgres)
              .map((component) => ({
                id: component.name,
                sortValues: { name: component.name },
                cells: {
                  name: <NameCell icon={BoxIcon}>{component.name}</NameCell>,
                  kind: t(`apps.kind.${component.kind}`),
                  port: component.port ?? "–",
                  routes:
                    component.routes.length > 0 ? (
                      <code className="font-mono text-xs text-muted-foreground">
                        {component.routes.join(", ")}
                      </code>
                    ) : (
                      <Muted>–</Muted>
                    ),
                  bindings: <Names names={component.bindings} />,
                },
              }))}
          />
        </SectionCard>
        {app.resources.length > 0 && (
          <SectionCard title={t("apps.bindings")} flush>
            <DataTable
              bare
              id="app-resources"
              columns={[
                { id: "name", header: t("common.name"), sortable: true },
                { id: "kind", header: t("apps.resourceKind") },
                { id: "provider", header: t("apps.provider") },
                { id: "usedBy", header: t("apps.usedBy") },
              ]}
              empty="–"
              emptyIcon={DatabaseIcon}
              rows={app.resources.map((resource) => ({
                id: resource.name,
                sortValues: { name: resource.name },
                cells: {
                  name: (
                    <NameCell
                      icon={resourceIcon(resource)}
                      href={resourceHref(base, resource)}
                    >
                      {resource.name}
                    </NameCell>
                  ),
                  kind: (
                    <span className="flex items-center gap-2">
                      {t(`apps.resource.${resource.kind}`)}
                      {resource.version && (
                        <Badge variant="secondary">{resource.version}</Badge>
                      )}
                    </span>
                  ),
                  provider:
                    resource.provider === "external"
                      ? t("apps.providerExternal")
                      : t("apps.providerOpngw"),
                  usedBy:
                    resource.used_by.length > 0 ? (
                      <Names names={resource.used_by} />
                    ) : (
                      <Muted>{t("apps.unused")}</Muted>
                    ),
                },
              }))}
            />
          </SectionCard>
        )}
        {latest?.containers && latest.containers.length > 0 && (
          <SectionCard
            title={t("apps.containers")}
            description={t("apps.containersHint")}
            flush
          >
            <DataTable
              bare
              id="app-containers"
              columns={[
                { id: "component", header: t("apps.component") },
                { id: "replica", header: t("apps.replica"), align: "right" },
                { id: "state", header: t("apps.state") },
                { id: "version", header: t("apps.version") },
                { id: "detail", header: t("apps.detail") },
              ]}
              empty="–"
              emptyIcon={ContainerIcon}
              rows={latest.containers.map((c) => ({
                id: `${c.component}-${c.replica}-${c.current}`,
                cells: {
                  component: (
                    <NameCell icon={ContainerIcon}>{c.component}</NameCell>
                  ),
                  replica: c.replica,
                  state: c.state,
                  version: c.current
                    ? t("apps.versionNew")
                    : t("apps.versionOld"),
                  detail:
                    c.exit_code !== null ? (
                      t("apps.exitCode", { code: String(c.exit_code) })
                    ) : (
                      <Muted>{c.message ?? "–"}</Muted>
                    ),
                },
              }))}
            />
          </SectionCard>
        )}
        <SectionCard
          title={t("apps.recentDeployments")}
          href="?tab=deployments"
          hrefLabel={t("apps.tab.deployments")}
          flush
        >
          <DataTable
            bare
            id="app-recent-deployments"
            columns={[
              { id: "environment", header: t("apps.environment") },
              { id: "status", header: t("apps.status") },
              { id: "deployedAt", header: t("apps.deployedAt") },
            ]}
            empty={t("apps.noDeployments")}
            emptyIcon={RocketIcon}
            rows={history.deployments.slice(0, 5).map((d) => ({
              id: d.id,
              cells: {
                environment: (
                  <NameCell icon={RocketIcon}>{d.environment}</NameCell>
                ),
                status: (
                  <DeploymentBadge
                    status={ctx.shown(d)}
                    label={t(`apps.status.${ctx.shown(d)}`)}
                  />
                ),
                deployedAt: (
                  <span className="whitespace-nowrap text-muted-foreground">
                    {dateTime.format(new Date(d.created_at))}
                  </span>
                ),
              },
            }))}
          />
        </SectionCard>
      </DetailLayout>
    </>
  )
}

export function DeploymentsTab({ ctx }: { ctx: Context }) {
  const { t, app, tenant, history, latest, dateTime } = ctx
  return (
    <>
      <SectionCard
        title={t("apps.deployments")}
        description={t("apps.deploymentsHint")}
        flush
      >
        <DataTable
          bare
          id="app-deployments"
          // The API has no sort: these headers sort only the loaded page in the browser.
          columns={[
            {
              id: "environment",
              header: t("apps.environment"),
              sortable: true,
            },
            { id: "id", header: "ID" },
            { id: "status", header: t("apps.status"), sortable: true },
            { id: "images", header: t("apps.images") },
            { id: "deployedAt", header: t("apps.deployedAt"), sortable: true },
            { id: "actions", header: "", align: "right", className: "w-0" },
          ]}
          empty={t("apps.noDeployments")}
          emptyIcon={RocketIcon}
          rows={history.deployments.map((d) => ({
            id: d.id,
            sortValues: {
              environment: d.environment,
              status: ctx.shown(d),
              deployedAt: d.created_at,
            },
            cells: {
              environment: (
                <NameCell icon={RocketIcon}>{d.environment}</NameCell>
              ),
              id: (
                <code
                  className="font-mono text-xs text-muted-foreground"
                  title={d.id}
                >
                  {d.id.slice(-8)}
                </code>
              ),
              status: (
                <div className="flex flex-col items-start gap-1">
                  <DeploymentBadge
                    status={ctx.shown(d)}
                    label={t(`apps.status.${ctx.shown(d)}`)}
                  />
                  {d.message && (
                    <span className="max-w-xs text-xs whitespace-normal text-muted-foreground">
                      {d.message}
                    </span>
                  )}
                </div>
              ),
              images: (
                <code className="block max-w-sm font-mono text-xs whitespace-normal text-muted-foreground">
                  {Object.entries(d.images)
                    .map(([c, image]) => `${c}: ${shortImage(image)}`)
                    .join(", ") || "–"}
                </code>
              ),
              deployedAt: (
                <span className="whitespace-nowrap text-muted-foreground">
                  {dateTime.format(new Date(d.created_at))}
                </span>
              ),
              actions:
                ctx.writable && d.status !== "pending" ? (
                  <ActionForm
                    action={redeploy.bind(null, tenant, app.id, d.id)}
                    submit={t("apps.redeploy")}
                    confirm={t("apps.redeployConfirm")}
                    icon={<RotateCcwIcon />}
                  />
                ) : null,
            },
          }))}
        />
      </SectionCard>
      <Pager
        page={ctx.page}
        total={history.total}
        params={{ tab: "deployments" }}
      />
      {latest?.builds && latest.builds.length > 0 && (
        <SectionCard
          title={t("apps.builds")}
          description={t("apps.buildsHint")}
          flush
        >
          <ul className="divide-y">
            {latest.builds.map((b) => (
              <li key={b.component}>
                <details className="group/build [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-4 py-3 transition-colors hover:bg-muted/50">
                    <code className="font-mono text-xs">{b.component}</code>
                    <StatusBadge
                      tone={
                        b.status === "failed"
                          ? "danger"
                          : b.status === "succeeded"
                            ? "success"
                            : "warning"
                      }
                      pulse={b.status === "running"}
                    >
                      {t(`apps.build.${b.status}`)}
                    </StatusBadge>
                    {b.error && (
                      <span className="text-xs text-destructive">
                        {b.error}
                      </span>
                    )}
                  </summary>
                  <Code
                    value={b.log || "–"}
                    size="sm"
                    className="mx-4 mb-4 w-auto"
                    contentClassName="max-h-96"
                  />
                </details>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
    </>
  )
}

export function LogsTab({ ctx }: { ctx: Context }) {
  const { t, app, history, logs } = ctx
  if (history.total === 0) {
    return <EmptyState icon={TerminalIcon} title={t("apps.noDeployments")} />
  }
  const result = logs.result
  return (
    <SectionCard title={t("apps.logs")} description={t("apps.logsHint")}>
      <div className="flex flex-col gap-4">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="tab" value="logs" />
          <div className="w-full sm:w-56">
            <SelectField
              name="logs"
              label={t("apps.component")}
              defaultValue={logs.component ?? app.components[0]?.name}
              options={app.components
                .filter((c) => c.kind !== "workflow")
                .map((c) => ({ value: c.name, label: c.name }))}
            />
          </div>
          <div className="w-full sm:w-44">
            <SelectField
              name="tail"
              label={t("apps.logLines")}
              defaultValue={logs.tail ?? "200"}
              options={["100", "200", "500", "1000"].map((n) => ({
                value: n,
                label: n,
              }))}
            />
          </div>
          <Button type="submit" variant="outline">
            <TerminalIcon data-icon="inline-start" />
            {t("apps.showLogs")}
          </Button>
        </form>
        {result?.error && (
          <p className="text-sm text-destructive">{result.error}</p>
        )}
        {result && !result.error && (
          <Code
            value={
              result.lines.length === 0
                ? t("apps.noLogs")
                : result.lines
                    .map(
                      (l) =>
                        `${l.time.slice(0, 19).replace("T", " ")} #${l.replica}${l.stream === "stderr" ? " !" : "  "} ${l.text}`
                    )
                    .join("\n")
            }
            size="sm"
            copy={result.lines.length > 0}
            contentClassName="max-h-[32rem]"
          />
        )}
      </div>
    </SectionCard>
  )
}

export function EnvironmentTab({ ctx }: { ctx: Context }) {
  const { t, app, tenant, inputs, secrets, dateTime } = ctx
  const day = new Intl.DateTimeFormat(dateTime.resolvedOptions().locale, {
    dateStyle: "medium",
  })
  const newSecret = ctx.writable && (
    <NewButton
      href={`/t/${tenant}/applications/${app.id}/secrets/new?environment=${encodeURIComponent(inputs.environment)}`}
      variant="outline"
      size="sm"
    >
      {t("apps.setSecret")}
    </NewButton>
  )
  return (
    <>
      <MissingInputs ctx={ctx} />
      {inputs.variables.length > 0 &&
        (ctx.writable ? (
          <ActionForm
            title={t("apps.variables")}
            description={t("apps.variablesHint", {
              environment: inputs.environment,
            })}
            action={saveInputs.bind(null, tenant, app.id, inputs.environment)}
            submit={t("apps.saveInputs")}
          >
            {inputs.variables.map((v) => (
              <TextField
                key={v.name}
                id={`variable-${v.name}`}
                name={`variable.${v.name}`}
                label={<code className="font-mono text-xs">{v.name}</code>}
                description={v.description ?? undefined}
                defaultValue={v.value ?? ""}
                placeholder={v.default ?? ""}
              />
            ))}
          </ActionForm>
        ) : (
          <SectionCard
            title={t("apps.variables")}
            description={t("apps.variablesHint", {
              environment: inputs.environment,
            })}
            flush
          >
            <DataTable
              bare
              id="app-variables"
              columns={[
                { id: "name", header: t("common.name"), sortable: true },
                { id: "value", header: t("apps.value") },
              ]}
              empty="–"
              emptyIcon={VariableIcon}
              rows={inputs.variables.map((v) => ({
                id: v.name,
                sortValues: { name: v.name },
                cells: {
                  name: <NameCell icon={VariableIcon}>{v.name}</NameCell>,
                  value: v.value ?? v.default ?? "–",
                },
              }))}
            />
          </SectionCard>
        ))}
      <SectionCard
        title={t("apps.secrets")}
        description={t("apps.secretsHint")}
        flush
        action={newSecret}
      >
        <DataTable
          bare
          id="app-secrets"
          columns={[
            { id: "name", header: t("common.name"), sortable: true },
            {
              id: "environment",
              header: t("apps.environment"),
              sortable: true,
            },
            { id: "source", header: t("apps.source") },
            { id: "changedAt", header: t("apps.changedAt"), sortable: true },
            { id: "actions", header: "", align: "right", className: "w-0" },
          ]}
          empty={t("apps.noSecrets")}
          emptyIcon={KeyRoundIcon}
          emptyAction={newSecret}
          rows={secrets.map((s) => ({
            id: `${s.environment}/${s.name}`,
            sortValues: {
              name: s.name,
              environment: s.environment,
              changedAt: s.updated_at,
            },
            cells: {
              name: <NameCell icon={KeyRoundIcon}>{s.name}</NameCell>,
              environment: s.environment,
              source: t(
                `apps.source.${inputs.secrets.find((i) => i.name === s.name)?.source ?? "input"}`
              ),
              changedAt: (
                <span className="whitespace-nowrap">
                  {day.format(new Date(s.updated_at))}
                </span>
              ),
              actions: ctx.writable ? (
                <ActionForm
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
                  variant="destructive"
                />
              ) : null,
            },
          }))}
        />
      </SectionCard>
    </>
  )
}

/** Escapes a name for an HTML `pattern` (the delete confirmation must match it exactly). */
const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&")

export function SettingsTab({ ctx }: { ctx: Context }) {
  const { t, app, tenant, inputs, source, directories } = ctx
  const postgres = app.components.filter((c) => c.postgres)
  return (
    <TocLayout
      label={t("apps.tab.settings")}
      toc={[
        ...inputs.sign_in.map((s) => ({
          id: `sign-in-${s.resource}`,
          label: t("apps.signInSection", { name: s.resource }),
        })),
        ...postgres.map((c) => ({
          id: `postgres-${c.name}`,
          label: t("apps.postgresSection", { name: c.name }),
        })),
        { id: "repository", label: t("apps.repositorySection") },
        { id: "manifest", label: t("apps.manifest") },
        ...(ctx.writable
          ? [{ id: "danger", label: t("apps.dangerZone"), danger: true }]
          : []),
      ]}
    >
      {inputs.sign_in.map((s) => (
        <SectionCard
          id={`sign-in-${s.resource}`}
          key={s.resource}
          title={t("apps.signInSection", { name: s.resource })}
          description={t("apps.signInHint")}
          action={
            ctx.writable &&
            directories.length > 0 && (
              <CreateDialog
                variant="outline"
                size="sm"
                icon={false}
                trigger={t("apps.signInChoose")}
                title={t("apps.signInChoose")}
                description={t("apps.signInConfirm")}
                action={chooseSignIn.bind(null, tenant, app.id, s.resource)}
                submit={t("common.save")}
              >
                <SelectField
                  id={`sign-in-environment-${s.resource}`}
                  name="environment"
                  label={t("apps.environment")}
                  defaultValue={inputs.environment}
                  options={environmentOptions(app)}
                />
                <SelectField
                  id={`sign-in-choice-${s.resource}`}
                  name="choice"
                  label={t("apps.signInChoice")}
                  defaultValue={
                    s.directory
                      ? s.client
                        ? `${s.directory.id}/${s.client.id}`
                        : s.directory.id
                      : undefined
                  }
                  options={directories.flatMap(({ realm, clients }) => [
                    {
                      value: realm.id,
                      label: t("apps.signInNew", { directory: realm.name }),
                    },
                    ...clients.map((c) => ({
                      value: `${realm.id}/${c.id}`,
                      label: t("apps.signInExisting", {
                        directory: realm.name,
                        client: c.name,
                      }),
                    })),
                  ])}
                />
              </CreateDialog>
            )
          }
        >
          <p className="text-sm">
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
        </SectionCard>
      ))}
      {postgres.map((c) => (
        <SectionCard
          id={`postgres-${c.name}`}
          key={c.name}
          title={t("apps.postgresSection", { name: c.name })}
          description={t("apps.postgresHint")}
          action={
            ctx.deployable &&
            app.environments.length > 0 && (
              <CreateDialog
                variant="outline"
                size="sm"
                icon={<RotateCcwIcon data-icon="inline-start" />}
                trigger={t("apps.postgresRestore")}
                title={t("apps.postgresRestore")}
                description={t("apps.postgresRestoreConfirm")}
                action={restorePostgres.bind(null, tenant, app.id, c.name)}
                submit={t("apps.postgresRestore")}
              >
                <SelectField
                  id={`restore-environment-${c.name}`}
                  name="environment"
                  label={t("apps.environment")}
                  defaultValue={app.environments[0]}
                  options={environmentOptions(app)}
                />
                <TextField
                  id={`restore-at-${c.name}`}
                  name="at"
                  type="datetime-local"
                  label={t("databases.restoreAt")}
                  required
                />
              </CreateDialog>
            )
          }
        />
      ))}
      {ctx.writable ? (
        <div id="repository" className="scroll-mt-20">
          <ActionForm
            title={t("apps.repositorySection")}
            description={
              source
                ? t("apps.sourceHint", { repository: source.repository })
                : t("apps.noSource")
            }
            action={setSource.bind(null, tenant, app.id)}
            submit={t("apps.saveSource")}
          >
            <TextField
              id="source-repository"
              name="repository"
              label={t("apps.repository")}
              required
              type="url"
              defaultValue={source?.repository ?? ""}
              placeholder="https://github.com/acme/shop"
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                id="source-branch"
                name="branch"
                label={t("apps.branch")}
                defaultValue={source?.branch ?? "main"}
                required
              />
              <TextField
                id="source-path"
                name="path"
                label={t("apps.path")}
                description={t("apps.pathHint")}
                defaultValue={source?.path ?? ""}
                placeholder="."
              />
            </div>
            <TextField
              id="source-token"
              name="token"
              label={t("apps.token")}
              description={
                source?.has_token ? t("apps.tokenKept") : t("apps.tokenHint")
              }
              type="password"
              autoComplete="off"
            />
          </ActionForm>
        </div>
      ) : (
        <SectionCard
          id="repository"
          title={t("apps.repositorySection")}
          description={
            source
              ? t("apps.sourceHint", { repository: source.repository })
              : t("apps.noSource")
          }
        />
      )}
      {ctx.writable ? (
        <div id="manifest" className="scroll-mt-20">
          <ActionForm
            title={t("apps.manifest")}
            description={t("apps.importHint")}
            action={updateManifest.bind(null, tenant, app.id)}
            submit={t("apps.saveManifest")}
          >
            <TextAreaField
              name="manifest"
              label={<span className="sr-only">{t("apps.manifest")}</span>}
              defaultValue={app.manifest}
              required
              rows={24}
              spellCheck={false}
              className="font-mono text-xs"
            />
          </ActionForm>
        </div>
      ) : (
        <SectionCard
          id="manifest"
          title={t("apps.manifest")}
          description={t("apps.importHint")}
        >
          <Code
            value={app.manifest ?? ""}
            language="yaml"
            title="opngw.yaml"
            lineNumbers
          />
        </SectionCard>
      )}
      {ctx.writable && (
        <DangerZone
          id="danger"
          title={t("apps.dangerZone")}
          rows={[
            {
              title: t("apps.delete"),
              description: t("apps.deleteHint"),
              action: (
                <ActionForm
                  action={deleteApplication.bind(null, tenant, app.id)}
                  submit={
                    <>
                      <Trash2Icon data-icon="inline-start" />
                      {t("apps.delete")}
                    </>
                  }
                  confirm={t("apps.deleteConfirm")}
                  variant="destructive"
                  success={false}
                  className="sm:items-end"
                >
                  <TextField
                    id="delete-name"
                    name="confirm"
                    label={t("apps.deleteType", { name: app.name })}
                    required
                    pattern={literal(app.name)}
                    autoComplete="off"
                    spellCheck={false}
                    className="font-mono"
                  />
                </ActionForm>
              ),
            },
          ]}
        />
      )}
    </TocLayout>
  )
}
