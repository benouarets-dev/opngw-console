"use client"

import { ChevronDownIcon, CrosshairIcon } from "lucide-react"
import { useCallback, useMemo, useState, useSyncExternalStore } from "react"

import { StatusDot, type Tone } from "@/components/opngw/status-badge"
import { cn } from "@/lib/utils"

/** The state of a node, from its newest deployment and its containers. */
export type DiagramState = "live" | "deploying" | "failed" | "degraded" | "none"

/** The status tone of each state (the colours come from the status tokens). */
export const DIAGRAM_STATE_TONE: Record<DiagramState, Tone> = {
  live: "success",
  deploying: "warning",
  failed: "danger",
  degraded: "warning",
  none: "neutral",
}

/** The columns of the diagram, from where traffic comes in to where data lives. */
export type DiagramColumn = "entry" | "gateway" | "component" | "resource"

/**
 * A node as the interactive view draws it. Everything that can carry functions (icons, links,
 * sparklines) is already rendered, so the model crosses from a server component to the client.
 */
export interface DiagramGraphNode {
  /** Unique in the diagram, e.g. `component:web`, `resource:orders`, `domain:shop.example`. */
  id: string
  column: DiagramColumn
  name: string
  /** What the node is ("Component", "PostgreSQL 18", "Domain"). */
  kind: string
  icon: React.ReactNode
  state?: DiagramState
  /** The text of the state, for screen readers and the badge row. */
  stateLabel?: string
  /** The key fact shown in the collapsed header. */
  fact?: React.ReactNode
  /** The sections shown when the card is expanded (badges, rows, metrics, links). */
  body?: React.ReactNode
  /** Extra words the search matches (kind, binding names, routes). */
  keywords?: string
}

/** A connection between two nodes, drawn from the right port of `from` to the left port of `to`. */
export interface DiagramGraphEdge {
  id: string
  from: string
  to: string
  /** Protocol, route or binding name. */
  label?: string
  /** Chart colour 1 to 5 (`var(--chart-N)`). */
  accent: number
  /** Carries traffic now (flow dots when the diagram shows live traffic). */
  live?: boolean
  /**
   * The components traffic on this edge can reach (a domain's edge into the shared gateway), so
   * a highlighted path does not spread to the routes of other components.
   */
  scope?: string[]
}

/** A node as `onSelect` and `renderDetails` see it. */
export interface DiagramNodeInfo<S = unknown> {
  id: string
  column: DiagramColumn
  name: string
  kind: string
  state?: DiagramState
  incoming: { id: string; name: string; label?: string }[]
  outgoing: { id: string; name: string; label?: string }[]
  /** The caller's own object (component, resource, gateway, domain). */
  source?: S
}

// Collapsed cards per storage key: localStorage (shared with other browser tabs through the
// `storage` event) and, if storage is blocked, memory for this page view.
interface Store {
  subscribe: (listener: () => void) => () => void
  read: () => string | null
  write: (value: string) => void
}

const stores = new Map<string, Store>()

function storeOf(key: string): Store {
  let store = stores.get(key)
  if (store) return store
  const storageKey = `opngw-app-diagram:${key}`
  const listeners = new Set<() => void>()
  let memory: string | null = null
  store = {
    subscribe(listener) {
      listeners.add(listener)
      const onStorage = (event: StorageEvent) =>
        event.key === storageKey && listener()
      window.addEventListener("storage", onStorage)
      return () => {
        listeners.delete(listener)
        window.removeEventListener("storage", onStorage)
      }
    },
    read() {
      try {
        return localStorage.getItem(storageKey) ?? memory
      } catch {
        return memory
      }
    },
    write(value) {
      memory = value
      try {
        localStorage.setItem(storageKey, value)
      } catch {
        // Storage blocked: the state holds for this page view only.
      }
      listeners.forEach((listener) => listener())
    },
  }
  stores.set(key, store)
  return store
}

const NO_STORE: Store = {
  subscribe: () => () => {},
  read: () => null,
  write: () => {},
}

function parse(raw: string | null): Record<string, boolean> {
  if (!raw) return {}
  try {
    const value: unknown = JSON.parse(raw)
    return value && typeof value === "object"
      ? (value as Record<string, boolean>)
      : {}
  } catch {
    return {}
  }
}

/**
 * Which cards are collapsed. With a `storageKey` the choice is kept in localStorage (read with
 * useSyncExternalStore, so the server and the first client render show the defaults); without it
 * it lives in component state.
 */
export function useDiagramCollapse(
  ids: string[],
  defaultCollapsed: boolean | string[] = false,
  storageKey?: string
) {
  const store = storageKey ? storeOf(storageKey) : NO_STORE
  const stored = useSyncExternalStore(store.subscribe, store.read, () => null)
  const [local, setLocal] = useState<string | null>(null)
  const raw = storageKey ? stored : local
  const overrides = useMemo(() => parse(raw), [raw])
  const isDefault = useCallback(
    (id: string) =>
      Array.isArray(defaultCollapsed)
        ? defaultCollapsed.includes(id)
        : defaultCollapsed,
    [defaultCollapsed]
  )
  const save = (next: Record<string, boolean>) => {
    const value = JSON.stringify(next)
    if (storageKey) store.write(value)
    else setLocal(value)
  }
  const isCollapsed = (id: string) => overrides[id] ?? isDefault(id)
  return {
    isCollapsed,
    toggle: (id: string) => save({ ...overrides, [id]: !isCollapsed(id) }),
    setAll: (collapsed: boolean) =>
      save(Object.fromEntries(ids.map((id) => [id, collapsed]))),
    allCollapsed: ids.length > 0 && ids.every(isCollapsed),
    allExpanded: ids.every((id) => !isCollapsed(id)),
  }
}

/** The texts of a node card. */
export interface DiagramNodeLabels {
  /** `{name}` is the node's name. */
  focus: string
  /** Heading of the connections listed under a card in the stacked layout. */
  connections: string
  /** Screen reader prefix of an incoming connection. */
  from: string
  /** Screen reader prefix of an outgoing connection. */
  to: string
}

/**
 * A node of the application diagram: a header (icon, name, key fact, state dot, chevron) that
 * folds the card with an animated height (Enter or Space on the header), a focus button, and the
 * expanded sections. In the stacked layout the card lists its connections under the sections.
 */
export function DiagramNodeCard({
  node,
  headerId,
  collapsed,
  onToggle,
  active,
  dimmed,
  onActivate,
  onHover,
  connections,
  labels,
  className,
}: {
  node: DiagramGraphNode
  /** Id of the header button (search moves the focus there). */
  headerId: string
  collapsed: boolean
  onToggle: () => void
  /** The node is in focus (selected). */
  active?: boolean
  /** Unrelated to the node in focus. */
  dimmed?: boolean
  onActivate: () => void
  onHover?: (id: string | null) => void
  /** Connections listed under the card (stacked layout). */
  connections?: {
    id: string
    direction: "in" | "out"
    name: string
    label?: string
  }[]
  labels: DiagramNodeLabels
  className?: string
}) {
  const bodyId = `${headerId}-body`
  const hasBody = node.body !== undefined && node.body !== null
  return (
    <div
      data-node-id={node.id}
      role="group"
      aria-labelledby={headerId}
      onPointerEnter={() => onHover?.(node.id)}
      onPointerLeave={() => onHover?.(null)}
      onFocus={() => onHover?.(node.id)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          onHover?.(null)
      }}
      onClick={(event) => {
        // Clicks into the sections select the node; links and buttons keep their own action.
        if ((event.target as Element).closest("a,button,input,select,textarea"))
          return
        onActivate()
      }}
      className={cn(
        "w-full rounded-lg border bg-card text-sm text-card-foreground shadow-xs transition-[opacity,box-shadow,border-color] duration-200",
        node.state === "failed" && "border-destructive/50",
        node.state === "degraded" && "border-warning/50",
        active && "ring-2 ring-ring/50",
        dimmed && "opacity-35",
        className
      )}
    >
      <div className="flex h-10 items-center">
        <button
          id={headerId}
          type="button"
          data-node-header
          aria-expanded={hasBody ? !collapsed : undefined}
          aria-controls={hasBody ? bodyId : undefined}
          onClick={hasBody ? onToggle : onActivate}
          className="flex h-full min-w-0 flex-1 items-center gap-2 rounded-lg pr-1 pl-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <span className="shrink-0 text-muted-foreground [&_svg]:size-4">
            {node.icon}
          </span>
          <span className="min-w-0 truncate font-medium" title={node.name}>
            {node.name}
          </span>
          {node.fact !== undefined && node.fact !== null && (
            <span className="ml-auto max-w-[45%] min-w-0 shrink truncate pl-1 text-xs text-muted-foreground">
              {node.fact}
            </span>
          )}
          {node.state && (
            <span
              className={cn(
                "inline-flex shrink-0",
                node.fact === undefined && "ml-auto"
              )}
              title={node.stateLabel}
            >
              <StatusDot
                tone={DIAGRAM_STATE_TONE[node.state]}
                pulse={node.state === "deploying"}
              />
              <span className="sr-only">{node.stateLabel}</span>
            </span>
          )}
          {hasBody && (
            <ChevronDownIcon
              aria-hidden
              className={cn(
                "size-4 shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none",
                node.fact === undefined && !node.state && "ml-auto",
                collapsed && "-rotate-90"
              )}
            />
          )}
        </button>
        <button
          type="button"
          aria-pressed={!!active}
          aria-label={labels.focus.replace("{name}", node.name)}
          title={labels.focus.replace("{name}", node.name)}
          onClick={onActivate}
          className={cn(
            "mr-1 grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
            active && "bg-muted text-foreground"
          )}
        >
          <CrosshairIcon className="size-3.5" />
        </button>
      </div>
      {hasBody && (
        <div
          id={bodyId}
          inert={collapsed}
          className={cn(
            "grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none",
            collapsed ? "grid-rows-[0fr]" : "grid-rows-[1fr]"
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="border-t">{node.body}</div>
          </div>
        </div>
      )}
      {connections && connections.length > 0 && (
        <div className="border-t px-3 py-2">
          <div className="pb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {labels.connections}
          </div>
          <ul className="flex flex-col gap-1 text-xs">
            {connections.map((c) => (
              <li
                key={`${c.direction}:${c.id}:${c.label ?? ""}`}
                className="flex min-w-0 items-center gap-1.5"
              >
                <span aria-hidden className="text-muted-foreground">
                  {c.direction === "in" ? "←" : "→"}
                </span>
                <span className="sr-only">
                  {c.direction === "in" ? labels.from : labels.to}
                </span>
                <span className="truncate">{c.name}</span>
                {c.label && (
                  <code className="ml-auto truncate font-mono text-[11px] text-muted-foreground">
                    {c.label}
                  </code>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
