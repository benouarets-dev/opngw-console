import {
  BoxIcon,
  CableIcon,
  ExternalLinkIcon,
  GlobeIcon,
  type LucideIcon,
  NetworkIcon,
} from "lucide-react"

import { type BindingGroup, BindingList } from "@/components/opngw/binding-list"
import { DiagramCard, DiagramPanel } from "@/components/opngw/diagram-parts"
import { StatusDot, type Tone } from "@/components/opngw/status-badge"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

/** The state of a component, from its newest deployment and its containers. */
export type DiagramState = "live" | "deploying" | "failed" | "degraded" | "none"

const STATE_TONE: Record<DiagramState, Tone> = {
  live: "success",
  deploying: "warning",
  failed: "danger",
  degraded: "warning",
  none: "neutral",
}

/** A component of the application with its facts in titled sections. */
export interface DiagramComponent {
  name: string
  icon?: LucideIcon
  state: DiagramState
  sections: {
    title: string
    rows: { label: string; value: React.ReactNode }[]
  }[]
}

/** A route of the application with a tag (environment or component). */
export interface DiagramRoute {
  key: string
  path: string
  tag?: string
}

const LABELS = {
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

function ComponentCard({
  component,
  stateLabel,
}: {
  component: DiagramComponent
  stateLabel: string
}) {
  const Icon = component.icon ?? BoxIcon
  return (
    <div className="overflow-hidden rounded-lg border bg-card text-sm shadow-xs">
      <div className="flex h-10 items-center gap-2 border-b px-3">
        <Icon className="size-4 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate font-medium">
          {component.name}
        </span>
        <span
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
          title={stateLabel}
        >
          {stateLabel}
          <StatusDot
            tone={STATE_TONE[component.state]}
            pulse={component.state === "deploying"}
          />
        </span>
      </div>
      {component.sections.map((section) => (
        <div key={section.title} className="py-1.5">
          <div className="px-3 py-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {section.title}
          </div>
          {section.rows.map((row) => (
            <Row key={row.label} label={row.label}>
              {row.value}
            </Row>
          ))}
        </div>
      ))}
    </div>
  )
}

/**
 * An application as a diagram: where traffic comes in (domains, routes), its components with
 * their state and facts, and the resources they are bound to, joined by connector lines. Stacks
 * on small screens; the whole panel folds to a one-line summary. Data-driven: the caller maps its
 * application model to domains, routes, components and binding groups.
 */
export function AppDiagram({
  domains,
  routes,
  components,
  bindings,
  addBindingHref,
  linkAs,
  labels: custom,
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
  labels?: Partial<typeof LABELS>
}) {
  const labels = { ...LABELS, ...custom }
  const bindingCount = bindings.reduce((n, g) => n + g.bindings.length, 0)
  const left = [
    <DiagramCard
      key="domains"
      icon={<GlobeIcon />}
      title={labels.domains}
      count={domains.length}
      defaultOpen={domains.length > 0}
    >
      {domains.length === 0 ? (
        <p className="px-3 py-2.5 text-muted-foreground">{labels.noDomains}</p>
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
      title={labels.routes}
      count={routes.length}
      defaultOpen={routes.length > 0 && routes.length <= 6}
    >
      {routes.length === 0 ? (
        <p className="px-3 py-2.5 text-muted-foreground">{labels.noRoutes}</p>
      ) : (
        <ul className="divide-y">
          {routes.map((r) => (
            <li key={r.key} className="flex items-center gap-2 px-3 py-2">
              <code className="min-w-0 flex-1 truncate font-mono text-xs">
                {r.path}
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
    </DiagramCard>,
  ]
  return (
    <DiagramPanel
      summary={labels.summary(components.length, bindingCount, domains.length)}
      toggleLabel={labels.toggle}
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
              {labels.noComponents}
            </div>
          ) : (
            components.map((component, i) => (
              <div key={component.name} className="relative">
                <ComponentCard
                  component={component}
                  stateLabel={labels[component.state]}
                />
                <Connector index={i} count={components.length} />
              </div>
            ))
          )}
        </div>
        <div className="flex flex-col gap-3">
          <DiagramCard
            icon={<CableIcon />}
            title={labels.bindings}
            count={bindingCount}
          >
            <BindingList
              groups={bindings}
              addHref={addBindingHref}
              addLabel={labels.addBinding}
              externalLabel={labels.external}
              linkAs={linkAs}
            />
          </DiagramCard>
        </div>
      </div>
    </DiagramPanel>
  )
}
