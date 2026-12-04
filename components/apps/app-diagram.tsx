import {
  BoxIcon,
  CableIcon,
  ExternalLinkIcon,
  GlobeIcon,
  type LucideIcon,
  NetworkIcon,
  ServerCogIcon,
  WorkflowIcon,
  CogIcon,
  ZapIcon,
} from "lucide-react"
import Link from "next/link"

import { BindingList, type BindingGroup } from "@/components/apps/binding-list"
import { DiagramCard, DiagramPanel } from "@/components/apps/diagram-parts"
import { StatusDot, type Tone } from "@/components/page/status-badge"
import { Badge } from "@/components/ui/badge"
import { routeKey } from "@/lib/app-overview"
import type { Translate } from "@/lib/i18n"
import type {
  Application,
  ApplicationComponent,
  ApplicationDeployment,
  ApplicationScale,
  ManagedRoute,
} from "@/lib/types"
import { cn } from "@/lib/utils"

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

type ComponentState = "live" | "deploying" | "failed" | "degraded" | "none"

const STATE_TONE: Record<ComponentState, Tone> = {
  live: "success",
  deploying: "warning",
  failed: "danger",
  degraded: "warning",
  none: "neutral",
}

const UP = new Set(["running", "healthy"])
const DOWN = new Set(["unhealthy", "exited", "failed"])

/** A component's state from the newest deployment and its containers. */
function componentState(
  name: string,
  latest: ApplicationDeployment | null
): { state: ComponentState; up: number; total: number; health: Tone | null } {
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
 * Lines from a card to the next column (large screens only): a horizontal line at the height of
 * the card's header, an arrow into the next column for the first card, and a vertical line down
 * to the next card's header (`gap-3` between cards, `gap-x-12` between columns).
 */
function Connector({ index, count }: { index: number; count: number }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-y-0 left-full hidden w-12 lg:block"
    >
      <span
        className={cn(
          "absolute top-5 left-0 h-px bg-muted-foreground/35",
          index === 0 ? "w-[calc(100%-5px)]" : "w-1/2"
        )}
      />
      {index === 0 && (
        <span className="absolute top-5 right-0 size-0 -translate-y-1/2 border-y-4 border-l-[6px] border-y-transparent border-l-muted-foreground/50" />
      )}
      {index < count - 1 && (
        <span className="absolute top-5 left-1/2 h-[calc(100%+0.75rem)] w-px bg-muted-foreground/35" />
      )}
    </span>
  )
}

/** A label, a dotted leader and a value (rows of a component card). */
function Row({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-baseline gap-2 px-3 py-1.5">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span
        aria-hidden
        className="min-w-4 flex-1 translate-y-[-0.2rem] border-b border-dotted border-muted-foreground/40"
      />
      <span className="min-w-0 truncate text-right">{children}</span>
    </div>
  )
}

function Section({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="py-1.5">
      <div className="px-3 py-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {title}
      </div>
      {children}
    </div>
  )
}

function ComponentCard({
  t,
  base,
  component,
  latest,
  sleeps,
}: {
  t: Translate
  base: string
  component: ApplicationComponent
  latest: ApplicationDeployment | null
  /** Environments in which the component sleeps; undefined when nothing scales to zero. */
  sleeps?: string[]
}) {
  const Icon = KIND_ICON[component.kind] ?? BoxIcon
  const { state, up, total, health } = componentState(component.name, latest)
  const image = latest?.images[component.name]
  return (
    <div className="overflow-hidden rounded-lg border bg-card text-sm shadow-xs">
      <div className="flex h-10 items-center gap-2 border-b px-3">
        <Icon className="size-4 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate font-medium">
          {component.name}
        </span>
        <span
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
          title={t(`appOverview.state.${state}`)}
        >
          {t(`appOverview.state.${state}`)}
          <StatusDot tone={STATE_TONE[state]} pulse={state === "deploying"} />
        </span>
      </div>
      <Section title={t("appOverview.runtime")}>
        <Row label={t("apps.kind")}>
          {t(`apps.kind.${component.kind}`)}
          {component.preset && (
            <Badge variant="secondary" className="ml-1.5">
              {component.preset}
            </Badge>
          )}
        </Row>
        <Row label={t("appOverview.image")}>
          {image ? (
            <code className="font-mono text-xs">{shortImage(image)}</code>
          ) : (
            "–"
          )}
        </Row>
        <Row label={t("appOverview.replicas")}>
          {total > 0
            ? t("appOverview.replicasUp", {
                up: String(up),
                total: String(total),
              })
            : "–"}
        </Row>
        {health && (
          <Row label={t("appOverview.health")}>
            <span className="inline-flex items-center gap-1.5">
              <StatusDot tone={health} />
              {health === "success"
                ? t("appOverview.healthy")
                : t("appOverview.unhealthy")}
            </span>
          </Row>
        )}
        <Row label={t("apps.port")}>{component.port ?? "–"}</Row>
        {sleeps && (
          <Row label={t("appScale.title")}>
            {sleeps.length > 0
              ? t("appScale.sleepsIn", { environments: sleeps.join(", ") })
              : t("appScale.alwaysOn")}
          </Row>
        )}
        <Row label={t("appOverview.exposure")}>
          {component.routes.length > 0
            ? t("appOverview.public", {
                count: String(component.routes.length),
              })
            : t("appOverview.internal")}
        </Row>
      </Section>
      <Section title={t("appOverview.observability")}>
        <Row label={t("apps.logs")}>
          <Link
            href={`?logs=${encodeURIComponent(component.name)}`}
            className="hover:underline"
          >
            {t("appOverview.view")}
          </Link>
        </Row>
        {component.routes.length > 0 && (
          <Row label={t("appOverview.trafficLog")}>
            <Link href={`${base}/traffic`} className="hover:underline">
              {t("appOverview.view")}
            </Link>
          </Row>
        )}
      </Section>
    </div>
  )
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
 * The application as a diagram: where traffic comes in (domains, routes), its components, and
 * the resources they are bound to, joined by connector lines. Stacks on small screens.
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
  const groups: BindingGroup[] = components
    .map((c) => ({
      component: components.length > 1 ? c.name : undefined,
      resources: (c.bindings ?? []).flatMap((name) => {
        const resource = resources.get(name)
        return resource ? [resource] : []
      }),
    }))
    .filter((g) => g.resources.length > 0)
  const bindingCount = groups.reduce((n, g) => n + g.resources.length, 0)
  const domains = appDomains(app, routes)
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
  const left = [
    <DiagramCard
      key="domains"
      icon={<GlobeIcon />}
      title={t("apps.domains")}
      count={domains.length}
      defaultOpen={domains.length > 0}
    >
      {domains.length === 0 ? (
        <p className="px-3 py-2.5 text-muted-foreground">
          {t("apps.noDomains")}
        </p>
      ) : (
        <ul className="divide-y">
          {domains.map((domain) => (
            <li key={domain}>
              {domain.startsWith("*") ? (
                <span className="block truncate px-3 py-2 font-mono text-xs">
                  {domain}
                </span>
              ) : (
                <a
                  href={`https://${domain}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 px-3 py-2 font-mono text-xs transition-colors hover:bg-muted/50"
                >
                  <span className="min-w-0 flex-1 truncate">{domain}</span>
                  <ExternalLinkIcon className="size-3.5 shrink-0 text-muted-foreground" />
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </DiagramCard>,
    <DiagramCard
      key="routes"
      icon={<NetworkIcon />}
      title={t("apps.routes")}
      count={routeRows.length}
      defaultOpen={routeRows.length > 0 && routeRows.length <= 6}
    >
      {routeRows.length === 0 ? (
        <p className="px-3 py-2.5 text-muted-foreground">
          {t("appOverview.noRoutes")}
        </p>
      ) : (
        <ul className="divide-y">
          {routeRows.map((r) => (
            <li key={r.key} className="flex items-center gap-2 px-3 py-2">
              <code className="min-w-0 flex-1 truncate font-mono text-xs">
                {r.path}
              </code>
              <Badge variant="outline" className="font-normal">
                {r.tag}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </DiagramCard>,
  ]
  return (
    <DiagramPanel
      summary={t("appOverview.diagramSummary", {
        components: String(components.length),
        bindings: String(bindingCount),
        domains: String(domains.length),
      })}
    >
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1.1fr)] lg:items-start lg:gap-x-12">
        <div className="flex flex-col gap-3">
          {left.map((card, i) => (
            <div key={card.key} className="relative">
              {card}
              <Connector index={i} count={left.length} />
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-3">
          {components.length === 0 ? (
            <div className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">
              {t("apps.empty")}
            </div>
          ) : (
            components.map((component, i) => (
              <div key={component.name} className="relative">
                <ComponentCard
                  t={t}
                  base={base}
                  component={component}
                  latest={latest}
                  sleeps={
                    scale && scale.length > 0
                      ? scale
                          .filter((s) => s.components.includes(component.name))
                          .map((s) => s.environment)
                      : undefined
                  }
                />
                <Connector index={i} count={components.length} />
              </div>
            ))
          )}
        </div>
        <div className="flex flex-col gap-3">
          <DiagramCard
            icon={<CableIcon />}
            title={t("apps.bindings")}
            count={bindingCount}
          >
            <BindingList
              t={t}
              base={base}
              groups={groups}
              addHref={manifestHref}
            />
          </DiagramCard>
        </div>
      </div>
    </DiagramPanel>
  )
}
