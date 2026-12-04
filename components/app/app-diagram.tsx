import {
  BoxesIcon,
  BoxIcon,
  CogIcon,
  DatabaseIcon,
  HardDriveIcon,
  KeyRoundIcon,
  ListOrderedIcon,
  type LucideIcon,
  ServerCogIcon,
  ShieldCheckIcon,
  WaypointsIcon,
  WorkflowIcon,
  ZapIcon,
} from "lucide-react"
import Link from "next/link"

import {
  AppDiagram as BaseAppDiagram,
  type DiagramComponent,
  type DiagramState,
} from "@/components/opngw/app-diagram"
import type { BindingGroup } from "@/components/opngw/binding-list"
import { StatusDot, type Tone } from "@/components/opngw/status-badge"
import { Badge } from "@/components/ui/badge"
import { routeKey } from "@/lib/app-overview"
import type { Translate } from "@/lib/i18n"
import type {
  Application,
  ApplicationComponent,
  ApplicationDeployment,
  ApplicationResource,
  ApplicationScale,
  ManagedRoute,
} from "@/lib/types"

const KIND_ICON: Record<ApplicationComponent["kind"], LucideIcon> = {
  api: ServerCogIcon,
  application: BoxIcon,
  workflow: WorkflowIcon,
  worker: CogIcon,
  isolate: ZapIcon,
}

/** Image reference without the registry path, digest shortened. */
export function shortImage(image: string) {
  const [name, digest] = image.split("@sha256:")
  const base = name.split("/").pop() ?? name
  return digest ? `${base}@${digest.slice(0, 12)}` : base
}

const UP = new Set(["running", "healthy"])
const DOWN = new Set(["unhealthy", "exited", "failed"])

/** A component's state from the newest deployment and its containers. */
function componentState(
  name: string,
  latest: ApplicationDeployment | null
): { state: DiagramState; up: number; total: number; health: Tone | null } {
  const containers = (latest?.containers ?? []).filter(
    (c) => c.component === name && c.current
  )
  const up = containers.filter((c) => UP.has(c.state)).length
  const total = containers.length
  const checked = containers.filter(
    (c) => c.state === "healthy" || c.state === "unhealthy"
  )
  const health =
    checked.length === 0
      ? null
      : checked.some((c) => c.state === "unhealthy")
        ? "danger"
        : "success"
  if (!latest) return { state: "none", up, total, health }
  if (latest.status === "failed") return { state: "failed", up, total, health }
  if (latest.status !== "succeeded" && latest.status !== "superseded") {
    return { state: "deploying", up, total, health }
  }
  if (total === 0) return { state: "none", up, total, health }
  if (containers.some((c) => DOWN.has(c.state))) {
    return { state: up > 0 ? "degraded" : "failed", up, total, health }
  }
  return { state: up === total ? "live" : "deploying", up, total, health }
}

/**
 * Resources that reach code as `env.<name>` through the bindings proxy rather than through
 * variables, for control planes that do not report `reaches` yet (before ADR-0091's API
 * addendum): every component gets them, Durable Object namespaces every isolate component.
 */
const SHARED: ReadonlySet<ApplicationResource["kind"]> = new Set([
  "kv",
  "queue",
  "workflow",
])

/**
 * Where a binding's resource is managed in the console (`base` = `/t/<tenant>`); KV namespaces,
 * queues, workflows and Durable Objects on the application's own pages.
 */
function resourceHref(
  base: string,
  application: string,
  resource: ApplicationResource
): string | undefined {
  switch (resource.kind) {
    case "bucket":
      return `${base}/storage`
    case "oidc":
      return `${base}/directories`
    case "service":
      return `${base}/applications`
    case "kv":
      return `${base}/applications/${application}/kv?${new URLSearchParams({ ns: resource.name })}`
    case "queue":
      return `${base}/applications/${application}/queues`
    case "workflow":
      return `${base}/applications/${application}?tab=workflows`
    case "durable_object":
      return `${base}/applications/${application}/objects`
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
    case "service":
      return WaypointsIcon
    case "kv":
      return KeyRoundIcon
    case "queue":
      return ListOrderedIcon
    case "workflow":
      return WorkflowIcon
    case "durable_object":
      return BoxesIcon
    default:
      return DatabaseIcon
  }
}

/** A component of the application as a card of the diagram: runtime and observability. */
function diagramComponent(
  t: Translate,
  base: string,
  component: ApplicationComponent,
  latest: ApplicationDeployment | null,
  /** Environments in which the component sleeps; undefined when nothing scales to zero. */
  sleeps: string[] | undefined
): DiagramComponent {
  const { state, up, total, health } = componentState(component.name, latest)
  const image = latest?.images[component.name]
  const runtime = [
    {
      label: t("apps.kind"),
      value: (
        <>
          {t(`apps.kind.${component.kind}`)}
          {component.preset && (
            <Badge variant="secondary" className="ml-1.5">
              {component.preset}
            </Badge>
          )}
        </>
      ),
    },
    {
      label: t("appOverview.image"),
      value: image ? (
        <code className="font-mono text-xs">{shortImage(image)}</code>
      ) : (
        "–"
      ),
    },
    {
      label: t("appOverview.replicas"),
      value:
        total > 0
          ? t("appOverview.replicasUp", {
              up: String(up),
              total: String(total),
            })
          : "–",
    },
    ...(health
      ? [
          {
            label: t("appOverview.health"),
            value: (
              <span className="inline-flex items-center gap-1.5">
                <StatusDot tone={health} />
                {health === "success"
                  ? t("appOverview.healthy")
                  : t("appOverview.unhealthy")}
              </span>
            ),
          },
        ]
      : []),
    { label: t("apps.port"), value: component.port ?? "–" },
    ...(sleeps
      ? [
          {
            label: t("appScale.title"),
            value:
              sleeps.length > 0
                ? t("appScale.sleepsIn", { environments: sleeps.join(", ") })
                : t("appScale.alwaysOn"),
          },
        ]
      : []),
    {
      label: t("appOverview.exposure"),
      value:
        component.routes.length > 0
          ? t("appOverview.public", {
              count: String(component.routes.length),
            })
          : t("appOverview.internal"),
    },
  ]
  const observability = [
    {
      label: t("apps.logs"),
      value: (
        <Link
          href={`?logs=${encodeURIComponent(component.name)}`}
          className="hover:underline"
        >
          {t("appOverview.view")}
        </Link>
      ),
    },
    ...(component.routes.length > 0
      ? [
          {
            label: t("appOverview.trafficLog"),
            value: (
              <Link href={`${base}/traffic`} className="hover:underline">
                {t("appOverview.view")}
              </Link>
            ),
          },
        ]
      : []),
  ]
  return {
    name: component.name,
    icon: KIND_ICON[component.kind] ?? BoxIcon,
    state,
    sections: [
      { title: t("appOverview.runtime"), rows: runtime },
      { title: t("appOverview.observability"), rows: observability },
    ],
  }
}

/** Public hosts: the gateways' live routes, else the manifest's (wildcards are not linkable). */
export function appDomains(app: Application, routes: ManagedRoute[]): string[] {
  const live = routes.flatMap((r) => (r.host ? [r.host] : []))
  const declared = app.components.flatMap((c) =>
    c.routes.map((r) => r.split("/")[0]).filter(Boolean)
  )
  return [...new Set(live.length > 0 ? live : declared)]
}

/**
 * @opngw/app-diagram for an application of the console: its domains and routes, its components
 * (without the managed PostgreSQL) with state, runtime and logs, and the resources they are bound
 * to, linked where the console manages them.
 */
export function AppDiagram({
  t,
  base,
  app,
  latest,
  routes,
  manifestHref,
  scale,
}: {
  t: Translate
  /** `/t/<tenant>` */
  base: string
  app: Application
  latest: ApplicationDeployment | null
  routes: ManagedRoute[]
  manifestHref: string
  /** Environments that scale to zero (ADR-0085); null when unknown. */
  scale?: ApplicationScale[] | null
}) {
  const components = app.components.filter((c) => !c.postgres)
  const resources = new Map(
    (app.resources ?? []).map((r) => [r.name, r] as const)
  )
  const binding = (resource: ApplicationResource) => ({
    name: resource.name,
    kind: `${t(`apps.resource.${resource.kind}`)}${resource.version ? ` ${resource.version}` : ""}`,
    target:
      resource.provider === "external"
        ? undefined
        : {
            label: resource.name,
            href: resourceHref(base, app.id, resource),
            icon: resourceIcon(resource),
          },
  })
  const group = (component: string | undefined, names: string[]) => ({
    component,
    bindings: names.flatMap((name) => {
      const resource = resources.get(name)
      return resource ? [binding(resource)] : []
    }),
  })
  // What each component can reach when it runs (environment-wide bindings included); older
  // control planes report only the resources referenced through variables, so the rest is
  // listed in groups of its own there.
  const reported = components.every((c) => c.reaches !== undefined)
  const bound = new Set(components.flatMap((c) => c.bindings ?? []))
  const unbound = reported
    ? []
    : (app.resources ?? []).filter((r) => !bound.has(r.name))
  const bindings: BindingGroup[] = [
    ...components.map((c) =>
      group(
        components.length > 1 ? c.name : undefined,
        (reported ? c.reaches : c.bindings) ?? []
      )
    ),
    {
      component: t("apps.bindingsShared"),
      bindings: unbound.filter((r) => SHARED.has(r.kind)).map(binding),
    },
    {
      component: t("apps.bindingsIsolates"),
      bindings: unbound.filter((r) => r.kind === "durable_object").map(binding),
    },
  ].filter((g) => g.bindings.length > 0)
  const routeRows =
    routes.length > 0
      ? routes.map((r) => ({
          key: `${r.environment}|${routeKey(r)}`,
          path: routeKey(r),
          tag: r.environment,
        }))
      : components.flatMap((c) =>
          c.routes.map((r) => ({ key: `${c.name}|${r}`, path: r, tag: c.name }))
        )
  return (
    <BaseAppDiagram
      domains={appDomains(app, routes)}
      routes={routeRows}
      components={components.map((component) =>
        diagramComponent(
          t,
          base,
          component,
          latest,
          scale && scale.length > 0
            ? scale
                .filter((s) => s.components.includes(component.name))
                .map((s) => s.environment)
            : undefined
        )
      )}
      bindings={bindings}
      addBindingHref={manifestHref}
      linkAs={Link}
      labels={{
        domains: t("apps.domains"),
        noDomains: t("apps.noDomains"),
        routes: t("apps.routes"),
        noRoutes: t("appOverview.noRoutes"),
        bindings: t("apps.bindings"),
        addBinding: t("appOverview.addBinding"),
        external: t("apps.providerExternal"),
        toggle: t("appOverview.toggleDiagram"),
        noComponents: t("apps.empty"),
        live: t("appOverview.state.live"),
        deploying: t("appOverview.state.deploying"),
        failed: t("appOverview.state.failed"),
        degraded: t("appOverview.state.degraded"),
        none: t("appOverview.state.none"),
        summary: (components, bindings, domains) =>
          t("appOverview.diagramSummary", {
            components: String(components),
            bindings: String(bindings),
            domains: String(domains),
          }),
      }}
    />
  )
}
