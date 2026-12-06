import {
  ArrowUpRightIcon,
  BoxIcon,
  DatabaseIcon,
  ExternalLinkIcon,
  GlobeIcon,
  HardDriveIcon,
  KeyRoundIcon,
  ListOrderedIcon,
  LockKeyholeIcon,
  type LucideIcon,
  PlugIcon,
  PlusIcon,
  WaypointsIcon,
} from "lucide-react"

import {
  DIAGRAM_STATE_TONE,
  type DiagramGraphEdge,
  type DiagramGraphNode,
  type DiagramNodeInfo,
  type DiagramState,
} from "@/components/opngw/app-diagram-node"
import {
  type AppDiagramViewLabels,
  AppDiagramView,
} from "@/components/opngw/app-diagram-view"
import type { Binding, BindingGroup } from "@/components/opngw/binding-list"
import { DiagramPanel } from "@/components/opngw/diagram-parts"
import { Sparkline, type SparklineTone } from "@/components/opngw/sparkline"
import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import { Badge } from "@/components/ui/badge"

export type {
  DiagramColumn,
  DiagramNodeInfo,
  DiagramState,
} from "@/components/opngw/app-diagram-node"

/** A metric of a node: its current value and, optionally, its recent values as a sparkline. */
export interface DiagramMetric {
  /** E.g. "rps", "p95", "errors". */
  label: string
  value: React.ReactNode
  /** Oldest first; `null` for a gap. */
  values?: (number | null)[]
  tone?: SparklineTone
}

/** A badge of a node with an optional status tone. */
export interface DiagramBadge {
  label: React.ReactNode
  tone?: Tone
}

/** What every node can carry besides its name: the facts of the header, badges and metrics. */
export interface DiagramNodeExtras {
  /** The key fact of the collapsed header (e.g. "3 of 3 up", "Worker"). */
  fact?: React.ReactNode
  /** Shown as badges when the card is expanded. */
  environment?: string
  version?: string
  replicas?: string
  badges?: DiagramBadge[]
  /** Request rate, latency, errors: each as a value with a sparkline. */
  metrics?: DiagramMetric[]
  /** The node's page; opened through `linkAs`. */
  href?: string
}

/** Titled rows of facts shown when a card is expanded. */
export interface DiagramSection {
  title: string
  rows: { label: string; value: React.ReactNode }[]
}

/** A component of the application with its facts in titled sections. */
export interface DiagramComponent extends DiagramNodeExtras {
  name: string
  icon?: LucideIcon
  state: DiagramState
  sections: DiagramSection[]
}

/** A route of the application with a tag (environment or component). */
export interface DiagramRoute {
  key: string
  /** Host and path, e.g. `shop.example/api`. */
  path: string
  tag?: string
  /**
   * The component it leads to. Without it the tag is tried as a component name; when no route
   * names a component the gateway is joined to every component.
   */
  component?: string
  /** Shown on the edge from the domain; defaults to the `https` label. */
  protocol?: string
}

/** The kinds of resources a component binds to. */
export type DiagramResourceKind =
  "database" | "bucket" | "queue" | "kv" | "secret" | "external" | "other"

/** A resource (database, bucket, queue, KV, secret, external service) as its own node. */
export interface DiagramResource extends DiagramNodeExtras {
  /** Bindings point here with `resource: id` (or a target label equal to the id or name). */
  id: string
  name: string
  kind: DiagramResourceKind
  /** E.g. "PostgreSQL 18"; defaults to the kind's label. */
  type?: React.ReactNode
  icon?: LucideIcon
  state?: DiagramState
  sections?: DiagramSection[]
}

/** The gateway between the domains and the components. */
export interface DiagramGateway extends DiagramNodeExtras {
  name?: string
  icon?: LucideIcon
  state?: DiagramState
  sections?: DiagramSection[]
}

/**
 * An extra connection, e.g. a queue that feeds a worker. Ends are node ids (`component:<name>`,
 * `resource:<id>`, `gateway`, `domain:<host>`) or a component name or resource id.
 */
export interface DiagramLink {
  from: string
  to: string
  label?: string
  live?: boolean
}

/** The caller's object behind a node, as `onSelect` and `renderDetails` receive it. */
export type DiagramSource =
  | { type: "domain"; host: string; routes: DiagramRoute[] }
  | { type: "gateway"; gateway: DiagramGateway; routes: DiagramRoute[] }
  | { type: "component"; component: DiagramComponent }
  | { type: "resource"; resource: DiagramResource; bindings: Binding[] }

/** A selected node with its source. */
export type DiagramSelection = DiagramNodeInfo<DiagramSource>

/** The texts of the application diagram. */
export const APP_DIAGRAM_LABELS = {
  domains: "Domains",
  noDomains: "No public domain",
  routes: "Routes",
  noRoutes: "No routes",
  bindings: "Bindings",
  addBinding: "Add a binding",
  external: "External",
  toggle: "Show or hide the diagram",
  noComponents: "No components yet.",
  live: "Live",
  deploying: "Deploying",
  failed: "Failed",
  degraded: "Degraded",
  none: "Not running",
  summary: (components: number, bindings: number, domains: number) =>
    `${components} components · ${bindings} bindings · ${domains} domains`,
  // Columns and node kinds.
  entry: "Entry",
  gateway: "Gateway",
  components: "Components",
  resources: "Resources",
  domain: "Domain",
  component: "Component",
  https: "HTTPS",
  /** `{count}` routes of a domain or the gateway. */
  routeCount: "{count} routes",
  routeCountOne: "1 route",
  database: "Database",
  bucket: "Bucket",
  queue: "Queue",
  kv: "KV namespace",
  secret: "Secret",
  externalService: "External service",
  other: "Resource",
  // Expanded sections.
  type: "Type",
  boundAs: "Bound as",
  metrics: "Metrics",
  open: "Open",
  visit: "Visit",
  environment: "Environment",
  version: "Version",
  replicas: "Replicas",
  // The interactive view.
  diagram: "Application diagram",
  search: "Jump to a node",
  noMatches: "No matching node",
  expandAll: "Expand all",
  collapseAll: "Collapse all",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  fit: "Fit to view",
  fullscreen: "Fullscreen",
  exitFullscreen: "Exit fullscreen",
  /** `{name}` is the node's name. */
  focus: "Focus {name}",
  clearFocus: "Clear focus",
  connections: "Connections",
  from: "From",
  to: "To",
  details: "Details",
  closeDetails: "Close details",
  minimap: "Minimap",
  canvasHint:
    "Drag to pan, ctrl or command and wheel to zoom; plus, minus and zero zoom and fit, arrow keys pan.",
}

/** The texts of the application diagram. */
export type AppDiagramLabels = typeof APP_DIAGRAM_LABELS

const KIND_ICON: Record<DiagramResourceKind, LucideIcon> = {
  database: DatabaseIcon,
  bucket: HardDriveIcon,
  queue: ListOrderedIcon,
  kv: KeyRoundIcon,
  secret: LockKeyholeIcon,
  external: PlugIcon,
  other: BoxIcon,
}

/** Edge colours: traffic in chart 1, then one chart colour per resource kind. */
const KIND_ACCENT: Record<DiagramResourceKind, number> = {
  database: 2,
  bucket: 3,
  queue: 4,
  kv: 5,
  secret: 5,
  external: 4,
  other: 2,
}

function kindLabel(kind: DiagramResourceKind, labels: AppDiagramLabels) {
  return {
    database: labels.database,
    bucket: labels.bucket,
    queue: labels.queue,
    kv: labels.kv,
    secret: labels.secret,
    external: labels.externalService,
    other: labels.other,
  }[kind]
}

/** The kind of a binding from its type text ("PostgreSQL 18", "Bucket", "KV namespace"). */
function inferKind(binding: Binding): DiagramResourceKind {
  if (!binding.target) return "external"
  const text =
    typeof binding.kind === "string" ? binding.kind.toLowerCase() : ""
  if (/postgres|mysql|maria|sqlite|database|\bd1\b|sql/.test(text))
    return "database"
  if (/bucket|\br2\b|\bs3\b|storage/.test(text)) return "bucket"
  if (/queue/.test(text)) return "queue"
  if (/\bkv\b|redis|valkey|cache/.test(text)) return "kv"
  if (/secret|vault/.test(text)) return "secret"
  return "other"
}

const hostOf = (path: string) => path.split("/")[0]
const pathOf = (path: string) => {
  const rest = path.slice(hostOf(path).length)
  return rest || "/"
}
const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""))

/** A label, a dotted leader and a value (rows of an expanded card). */
function Row({
  label,
  children,
}: {
  label: React.ReactNode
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

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="px-3 py-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
      {children}
    </div>
  )
}

/** The expanded sections of a node: badges, rows, metrics and a link to its page. */
function NodeBody({
  state,
  extras,
  sections,
  lead,
  labels,
  linkAs: LinkAs,
}: {
  state?: DiagramState
  extras: DiagramNodeExtras
  sections?: DiagramSection[]
  /** Rows before the sections (type, routes, bindings). */
  lead?: React.ReactNode
  labels: AppDiagramLabels
  linkAs: React.ElementType
}) {
  const badges: DiagramBadge[] = [
    ...(extras.environment ? [{ label: extras.environment }] : []),
    ...(extras.version ? [{ label: extras.version }] : []),
    ...(extras.replicas ? [{ label: extras.replicas }] : []),
    ...(extras.badges ?? []),
  ]
  return (
    <div className="pb-1.5">
      {(state || badges.length > 0) && (
        <div className="flex flex-wrap items-center gap-1 px-3 pt-2.5 pb-1">
          {state && (
            <StatusBadge
              tone={DIAGRAM_STATE_TONE[state]}
              pulse={state === "deploying"}
            >
              {labels[state]}
            </StatusBadge>
          )}
          {badges.map((badge, i) =>
            badge.tone ? (
              <StatusBadge key={i} tone={badge.tone}>
                {badge.label}
              </StatusBadge>
            ) : (
              <Badge key={i} variant="outline" className="font-normal">
                {badge.label}
              </Badge>
            )
          )}
        </div>
      )}
      {lead}
      {sections?.map((section) => (
        <div key={section.title} className="pt-1.5">
          <SectionTitle>{section.title}</SectionTitle>
          {section.rows.map((row) => (
            <Row key={row.label} label={row.label}>
              {row.value}
            </Row>
          ))}
        </div>
      ))}
      {extras.metrics && extras.metrics.length > 0 && (
        <div className="pt-1.5">
          <SectionTitle>{labels.metrics}</SectionTitle>
          {extras.metrics.map((metric) => (
            <div
              key={metric.label}
              className="flex items-center gap-2 px-3 py-1"
            >
              <span className="w-14 shrink-0 text-muted-foreground">
                {metric.label}
              </span>
              {metric.values && metric.values.length > 0 ? (
                <Sparkline
                  values={metric.values}
                  label={metric.label}
                  tone={metric.tone}
                  kind="area"
                  className="h-5 min-w-0 flex-1"
                />
              ) : (
                <span className="flex-1" />
              )}
              <span className="shrink-0 text-right tabular-nums">
                {metric.value}
              </span>
            </div>
          ))}
        </div>
      )}
      {extras.href && (
        <div className="px-3 pt-1.5">
          <LinkAs
            href={extras.href}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            {labels.open}
            <ArrowUpRightIcon className="size-3.5" />
          </LinkAs>
        </div>
      )}
    </div>
  )
}

/**
 * An application as a diagram: where traffic comes in (domains and routes), the gateway, its
 * components with state, facts, badges and metrics, and the resources they are bound to
 * (databases, buckets, queues, KV, secrets, external services), in columns joined by SVG curves
 * labelled with the protocol, route or binding name. Cards collapse to a header (remembered per
 * `storageKey`); hovering or focusing a node lights the path from route to data, a click focuses
 * it (dims the rest, calls `onSelect`, shows `renderDetails` beside the canvas). Pan and zoom
 * with fit, search, optional minimap and live-traffic dots, fullscreen. Below `@3xl` of its own
 * width it becomes a stacked list of the same cards with their connections. Renders on the
 * server: the caller maps its application model to domains, routes, components and bindings;
 * only `onSelect` and `renderDetails` need a client caller.
 */
export function AppDiagram({
  domains,
  routes,
  components,
  bindings,
  addBindingHref,
  linkAs: LinkAs = "a",
  labels: custom,
  resources = [],
  gateway,
  links = [],
  storageKey,
  defaultCollapsed,
  layout = "auto",
  panel = true,
  traffic = false,
  minimap = false,
  toolbar = true,
  height = "auto",
  defaultFocus,
  onSelect,
  renderDetails,
  className,
}: {
  /** Public hosts; wildcards are shown but not linked. */
  domains: string[]
  routes: DiagramRoute[]
  components: DiagramComponent[]
  bindings: BindingGroup[]
  /** Where bindings are declared (e.g. the manifest). */
  addBindingHref?: string
  /** A framework link (e.g. Next.js `Link`); defaults to `<a>`. */
  linkAs?: React.ElementType
  labels?: Partial<AppDiagramLabels>
  /** Resource nodes with more facts than the bindings carry (state, metrics, links). */
  resources?: DiagramResource[]
  /** The gateway node; shown when there are domains or routes; `false` hides it. */
  gateway?: DiagramGateway | false
  /** Extra connections, e.g. a queue that feeds a worker. */
  links?: DiagramLink[]
  /** Remembers collapsed cards in localStorage under this key. */
  storageKey?: string
  /** `true` collapses every card at first, or a list of node ids. */
  defaultCollapsed?: boolean | string[]
  /** `auto` switches to the stacked list below `@3xl` of the diagram's width. */
  layout?: "auto" | "graph" | "list"
  /** The bordered panel that folds the diagram to a one-line summary. */
  panel?: boolean
  /** Animated flow dots on live connections (hidden with reduced motion). */
  traffic?: boolean
  minimap?: boolean
  /** Search, expand and collapse all, zoom, fit and fullscreen. */
  toolbar?: boolean
  /** Canvas height: `auto` fits the content (at most 720px), or a CSS length. */
  height?: "auto" | number | string
  /** A node id to focus at first, e.g. `component:api`. */
  defaultFocus?: string
  /** Called with the focused node, or `null` when the focus is cleared. */
  onSelect?: (node: DiagramSelection | null) => void
  /** The details panel of the focused node. */
  renderDetails?: (node: DiagramSelection) => React.ReactNode
  className?: string
}) {
  const labels = { ...APP_DIAGRAM_LABELS, ...custom }
  const bindingCount = bindings.reduce((n, g) => n + g.bindings.length, 0)
  const nodes: DiagramGraphNode[] = []
  const edges: DiagramGraphEdge[] = []
  const sources: Record<string, DiagramSource> = {}
  const icon = (Icon: LucideIcon) => <Icon />
  const routeCount = (count: number) =>
    count === 1 ? labels.routeCountOne : fill(labels.routeCount, { count })
  const componentNames = new Set(components.map((c) => c.name))
  const anyLive = components.some((c) => c.state === "live")

  // Entry: one node per host, the domains first, then hosts only routes name.
  const hosts = [
    ...new Set([...domains, ...routes.map((r) => hostOf(r.path))]),
  ].filter(Boolean)
  for (const host of hosts) {
    const own = routes.filter((r) => hostOf(r.path) === host)
    const id = `domain:${host}`
    sources[id] = { type: "domain", host, routes: own }
    nodes.push({
      id,
      column: "entry",
      name: host,
      kind: labels.domain,
      icon: icon(GlobeIcon),
      fact: own.length > 0 ? routeCount(own.length) : undefined,
      keywords: own.map((r) => r.path).join(" "),
      body: (
        <div className="pb-1.5">
          {own.length === 0 ? (
            <p className="px-3 py-2 text-muted-foreground">{labels.noRoutes}</p>
          ) : (
            <ul className="pt-1">
              {own.map((r) => (
                <li key={r.key} className="flex items-center gap-2 px-3 py-1">
                  <code className="min-w-0 flex-1 truncate font-mono text-xs">
                    {pathOf(r.path)}
                  </code>
                  {r.tag && (
                    <Badge variant="outline" className="font-normal">
                      {r.tag}
                    </Badge>
                  )}
                </li>
              ))}
            </ul>
          )}
          {!host.startsWith("*") && (
            <div className="px-3 pt-1">
              <a
                href={`https://${host}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                {labels.visit}
                <ExternalLinkIcon className="size-3.5" />
              </a>
            </div>
          )}
        </div>
      ),
    })
  }

  // Which component a route leads to.
  const routeTarget = (r: DiagramRoute) =>
    r.component && componentNames.has(r.component)
      ? r.component
      : r.tag && componentNames.has(r.tag)
        ? r.tag
        : undefined
  const routed = routes.some((r) => routeTarget(r))
  // The components a host's routes lead to; none known means any of them.
  const scopeOf = (own: DiagramRoute[]) => {
    const scope = [
      ...new Set(
        own.flatMap((r) => {
          const target = routeTarget(r)
          return target ? [`component:${target}`] : []
        })
      ),
    ]
    return routed && scope.length > 0 ? scope : undefined
  }

  // Gateway between the entry and the components.
  const showGateway = gateway !== false && hosts.length > 0
  if (showGateway) {
    const g = gateway || {}
    const state = g.state ?? (anyLive ? "live" : undefined)
    sources.gateway = { type: "gateway", gateway: g, routes }
    nodes.push({
      id: "gateway",
      column: "gateway",
      name: g.name ?? labels.gateway,
      kind: labels.gateway,
      icon: icon(g.icon ?? WaypointsIcon),
      state,
      stateLabel: state ? labels[state] : undefined,
      fact: g.fact ?? routeCount(routes.length),
      body: (
        <NodeBody
          state={state}
          extras={g}
          sections={g.sections}
          labels={labels}
          linkAs={LinkAs}
          lead={
            routes.length > 0 && (
              <div className="pt-1.5">
                <SectionTitle>{labels.routes}</SectionTitle>
                {routes.map((r) => (
                  <Row
                    key={r.key}
                    label={
                      <code className="font-mono text-xs">
                        {pathOf(r.path)}
                      </code>
                    }
                  >
                    {routeTarget(r) ?? r.tag ?? "—"}
                  </Row>
                ))}
              </div>
            )
          }
        />
      ),
    })
    for (const host of hosts) {
      const own = routes.filter((r) => hostOf(r.path) === host)
      edges.push({
        id: `domain:${host}->gateway`,
        from: `domain:${host}`,
        to: "gateway",
        label: own[0]?.protocol ?? labels.https,
        accent: 1,
        live: anyLive,
        // Unrouted hosts (no route names a component) may reach every component.
        scope: scopeOf(own),
      })
    }
  }

  // Components.
  for (const component of components) {
    const id = `component:${component.name}`
    sources[id] = { type: "component", component }
    nodes.push({
      id,
      column: "component",
      name: component.name,
      kind: labels.component,
      icon: icon(component.icon ?? BoxIcon),
      state: component.state,
      stateLabel: labels[component.state],
      fact: component.fact ?? component.sections[0]?.rows[0]?.value,
      keywords: component.sections
        .flatMap((s) => s.rows.map((r) => r.label))
        .join(" "),
      body: (
        <NodeBody
          state={component.state}
          extras={component}
          sections={component.sections}
          labels={labels}
          linkAs={LinkAs}
        />
      ),
    })
    const live = component.state === "live" || component.state === "degraded"
    if (showGateway) {
      const own = routes.filter((r) => routeTarget(r) === component.name)
      if (routed && own.length === 0) continue
      const paths = [...new Set(own.map((r) => pathOf(r.path)))]
      edges.push({
        id: `gateway->${id}`,
        from: "gateway",
        to: id,
        label:
          paths.length === 0
            ? undefined
            : paths.length <= 2
              ? paths.join(", ")
              : `${paths.slice(0, 2).join(", ")} +${paths.length - 2}`,
        accent: 1,
        live,
      })
    } else if (hosts.length > 0) {
      // No gateway: the domains lead straight to the components.
      for (const host of hosts)
        edges.push({
          id: `domain:${host}->${id}`,
          from: `domain:${host}`,
          to: id,
          label: labels.https,
          accent: 1,
          live,
        })
    }
  }

  // Resources: the declared ones, then one per binding target.
  const resourceNodes = new Map<
    string,
    {
      resource: DiagramResource
      bindings: { component?: string; binding: Binding }[]
    }
  >()
  for (const resource of resources)
    resourceNodes.set(resource.id, { resource, bindings: [] })
  const findResource = (binding: Binding) => {
    if (binding.resource && resourceNodes.has(binding.resource))
      return binding.resource
    const label = binding.target?.label
    if (typeof label === "string")
      for (const [id, entry] of resourceNodes)
        if (id === label || entry.resource.name === label) return id
    return undefined
  }
  for (const group of bindings) {
    const owner = group.component ?? components[0]?.name
    for (const binding of group.bindings) {
      let rid = findResource(binding)
      if (!rid) {
        const label = binding.target?.label
        rid = typeof label === "string" ? label : binding.name
        if (!resourceNodes.has(rid))
          resourceNodes.set(rid, {
            resource: {
              id: rid,
              name: typeof label === "string" ? label : binding.name,
              kind: inferKind(binding),
              type: binding.kind,
              icon: binding.target?.icon,
              href: binding.target?.href,
            },
            bindings: [],
          })
      }
      resourceNodes.get(rid)!.bindings.push({ component: owner, binding })
    }
  }
  for (const [rid, { resource, bindings: bound }] of resourceNodes) {
    const id = `resource:${rid}`
    const type = resource.type ?? kindLabel(resource.kind, labels)
    sources[id] = {
      type: "resource",
      resource,
      bindings: bound.map((b) => b.binding),
    }
    nodes.push({
      id,
      column: "resource",
      name: resource.name,
      kind:
        typeof resource.type === "string"
          ? resource.type
          : kindLabel(resource.kind, labels),
      icon: icon(resource.icon ?? KIND_ICON[resource.kind]),
      state: resource.state,
      stateLabel: resource.state ? labels[resource.state] : undefined,
      fact: resource.fact ?? type,
      keywords: `${kindLabel(resource.kind, labels)} ${bound.map((b) => b.binding.name).join(" ")}`,
      body: (
        <NodeBody
          state={resource.state}
          extras={resource}
          sections={resource.sections}
          labels={labels}
          linkAs={LinkAs}
          lead={
            <div className="pt-1.5">
              <Row label={labels.type}>{type}</Row>
              {bound.map(({ component, binding }) => (
                <Row
                  key={`${component}:${binding.name}`}
                  label={component ?? labels.boundAs}
                >
                  <code className="font-mono text-xs">{binding.name}</code>
                </Row>
              ))}
            </div>
          }
        />
      ),
    })
    const seen = new Set<string>()
    for (const { component, binding } of bound) {
      if (!component || !componentNames.has(component)) continue
      const from = `component:${component}`
      const edgeId = `${from}->${id}:${binding.name}`
      if (seen.has(edgeId)) continue
      seen.add(edgeId)
      const state = components.find((c) => c.name === component)?.state
      edges.push({
        id: edgeId,
        from,
        to: id,
        label: binding.name,
        accent: KIND_ACCENT[resource.kind],
        live: state === "live" || state === "degraded",
      })
    }
  }

  // Extra links, with ends given as node ids, component names or resource ids.
  const known = new Set(nodes.map((n) => n.id))
  const resolve = (end: string) =>
    known.has(end)
      ? end
      : known.has(`component:${end}`)
        ? `component:${end}`
        : known.has(`resource:${end}`)
          ? `resource:${end}`
          : undefined
  links.forEach((link, i) => {
    const from = resolve(link.from)
    const to = resolve(link.to)
    if (!from || !to) return
    const target = sources[to]
    edges.push({
      id: `link:${i}:${from}->${to}`,
      from,
      to,
      label: link.label,
      accent:
        target?.type === "resource" ? KIND_ACCENT[target.resource.kind] : 1,
      live: link.live,
    })
  })

  const viewLabels: AppDiagramViewLabels = {
    diagram: labels.diagram,
    entry: labels.entry,
    gateway: labels.gateway,
    components: labels.components,
    resources: labels.resources,
    search: labels.search,
    noMatches: labels.noMatches,
    expandAll: labels.expandAll,
    collapseAll: labels.collapseAll,
    zoomIn: labels.zoomIn,
    zoomOut: labels.zoomOut,
    fit: labels.fit,
    fullscreen: labels.fullscreen,
    exitFullscreen: labels.exitFullscreen,
    focus: labels.focus,
    clearFocus: labels.clearFocus,
    connections: labels.connections,
    from: labels.from,
    to: labels.to,
    details: labels.details,
    closeDetails: labels.closeDetails,
    minimap: labels.minimap,
    canvasHint: labels.canvasHint,
    noComponents: labels.noComponents,
  }

  const view = (
    <AppDiagramView
      nodes={nodes}
      edges={edges}
      labels={viewLabels}
      // The caller's objects carry functions (icons); only a client caller can hand them on.
      sources={onSelect || renderDetails ? sources : undefined}
      resourceFooter={
        addBindingHref && components.length > 0 ? (
          <LinkAs
            href={addBindingHref}
            className="flex h-10 items-center justify-between rounded-lg border border-dashed px-3 text-sm text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
          >
            {labels.addBinding}
            <PlusIcon className="size-4" />
          </LinkAs>
        ) : undefined
      }
      storageKey={storageKey}
      defaultCollapsed={defaultCollapsed}
      layout={layout}
      traffic={traffic}
      minimap={minimap}
      toolbar={toolbar}
      height={height}
      defaultFocus={defaultFocus}
      onSelect={onSelect}
      renderDetails={renderDetails}
      className={panel ? undefined : className}
    />
  )
  if (!panel) return view
  const folded = (
    <DiagramPanel
      summary={labels.summary(components.length, bindingCount, domains.length)}
      toggleLabel={labels.toggle}
    >
      {view}
    </DiagramPanel>
  )
  return className ? <div className={className}>{folded}</div> : folded
}
