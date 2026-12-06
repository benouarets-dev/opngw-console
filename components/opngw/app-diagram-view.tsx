"use client"

import {
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  MaximizeIcon,
  MinimizeIcon,
  MinusIcon,
  PlusIcon,
  ScanIcon,
  SearchIcon,
  XIcon,
} from "lucide-react"
import { useCallback, useId, useMemo, useRef, useState } from "react"

import {
  type DiagramColumn,
  type DiagramGraphEdge,
  type DiagramGraphNode,
  type DiagramNodeInfo,
  DiagramNodeCard,
  useDiagramCollapse,
} from "@/components/opngw/app-diagram-node"
import { cn } from "@/lib/utils"

/** The texts of the interactive view (plain strings, so they cross from the server). */
export interface AppDiagramViewLabels {
  /** Accessible name of the diagram. */
  diagram: string
  entry: string
  gateway: string
  components: string
  resources: string
  search: string
  noMatches: string
  expandAll: string
  collapseAll: string
  zoomIn: string
  zoomOut: string
  fit: string
  fullscreen: string
  exitFullscreen: string
  /** `{name}` is the node's name. */
  focus: string
  clearFocus: string
  connections: string
  /** Screen reader prefix of an incoming connection. */
  from: string
  /** Screen reader prefix of an outgoing connection. */
  to: string
  details: string
  closeDetails: string
  minimap: string
  /** How to use the canvas, for screen readers. */
  canvasHint: string
  noComponents: string
}

const COLUMNS: DiagramColumn[] = ["entry", "gateway", "component", "resource"]
const COLUMN_LABEL: Record<DiagramColumn, keyof AppDiagramViewLabels> = {
  entry: "entry",
  gateway: "gateway",
  component: "components",
  resource: "resources",
}
const COLUMN_WIDTH: Record<DiagramColumn, string> = {
  entry: "w-64",
  gateway: "w-60",
  component: "w-72",
  resource: "w-64",
}

/** Header height of a card: the ports sit at its middle. */
const PORT_Y = 20
const PAD = 16
const MIN_SCALE = 0.3
const MAX_SCALE = 2
const AUTO_MAX_HEIGHT = 720

interface View {
  x: number
  y: number
  scale: number
}
interface Box {
  x: number
  y: number
  w: number
  h: number
}
interface Geometry {
  w: number
  h: number
  nodes: Record<string, Box>
}

const clamp = (scale: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale))

/**
 * Every node and edge on a path through `id`: everything upstream and everything downstream.
 * Paths through a component narrow to it: edges with a `scope` are only followed for the
 * components in their scope, and the gateway only leads on to the components of that scope.
 */
function pathThrough(
  id: string,
  edges: DiagramGraphEdge[],
  isComponent: (id: string) => boolean
) {
  const nodes = new Set([id])
  const lit = new Set<string>()
  type Step = { node: string; allowed: string[] | null }
  const walk = (forward: boolean) => {
    const queue: Step[] = [{ node: id, allowed: isComponent(id) ? [id] : null }]
    const seen = new Set<string>()
    while (queue.length) {
      const { node, allowed } = queue.shift()!
      const key = `${node}|${allowed?.join(",") ?? "*"}`
      if (seen.has(key)) continue
      seen.add(key)
      for (const edge of edges) {
        const [from, to] = forward ? [edge.from, edge.to] : [edge.to, edge.from]
        if (from !== node) continue
        let next = allowed
        if (edge.scope) {
          next = allowed
            ? allowed.filter((c) => edge.scope!.includes(c))
            : edge.scope
          if (next.length === 0) continue
        }
        if (isComponent(to)) {
          if (next && !next.includes(to)) continue
          next = [to]
        }
        lit.add(edge.id)
        nodes.add(to)
        queue.push({ node: to, allowed: next })
      }
    }
  }
  walk(true)
  walk(false)
  return { nodes, edges: lit }
}

/** A point of a cubic Bézier curve. */
function bezier(p: number[], t: number) {
  const u = 1 - t
  return (
    u * u * u * p[0] +
    3 * u * u * t * p[1] +
    3 * u * t * t * p[2] +
    t * t * t * p[3]
  )
}

/**
 * The curve between the ports of two cards, and where its label sits: two thirds of the way, so
 * the labels of edges that fan out from one card spread with their targets.
 */
function curve(a: Box, b: Box) {
  let x1 = a.x + a.w
  let x2 = b.x
  const y1 = a.y + PORT_Y
  const y2 = b.y + PORT_Y
  let c1: number
  let c2: number
  if (x2 >= x1) {
    // Left to right, the usual direction.
    const bend = Math.max(40, (x2 - x1) / 2)
    c1 = x1 + bend
    c2 = x2 - bend
  } else if (b.x + b.w <= a.x) {
    // Back to an earlier column (e.g. a queue that feeds a worker).
    x1 = a.x
    x2 = b.x + b.w
    const bend = Math.max(40, (x1 - x2) / 2)
    c1 = x1 - bend
    c2 = x2 + bend
  } else {
    // Within a column: a loop on the right.
    x2 = b.x + b.w
    c1 = c2 = Math.max(x1, x2) + 48
  }
  const t = 0.62
  return {
    d: `M ${x1} ${y1} C ${c1} ${y1}, ${c2} ${y2}, ${x2} ${y2}`,
    mid: { x: bezier([x1, c1, c2, x2], t), y: bezier([y1, y1, y2, y2], t) },
    ends: [x1, y1, x2, y2] as const,
  }
}

/**
 * The interactive application diagram (client side of `AppDiagram`): nodes in columns joined by
 * measured SVG curves, collapsible cards, hover and focus highlighting of the path from route to
 * data, a focus mode, search, pan and zoom with fit, an optional minimap, fullscreen, a details
 * panel, and a stacked list below `@3xl` of its own width. Usually rendered through `AppDiagram`.
 */
export function AppDiagramView<S = unknown>({
  nodes,
  edges,
  labels,
  sources,
  resourceFooter,
  storageKey,
  defaultCollapsed,
  layout = "auto",
  traffic = false,
  minimap = false,
  toolbar = true,
  height = "auto",
  defaultFocus,
  onSelect,
  renderDetails,
  className,
}: {
  nodes: DiagramGraphNode[]
  edges: DiagramGraphEdge[]
  labels: AppDiagramViewLabels
  /** The caller's objects by node id, handed to `onSelect` and `renderDetails`. */
  sources?: Record<string, S>
  /** Shown under the resources column (e.g. the link to add a binding). */
  resourceFooter?: React.ReactNode
  storageKey?: string
  defaultCollapsed?: boolean | string[]
  layout?: "auto" | "graph" | "list"
  traffic?: boolean
  minimap?: boolean
  toolbar?: boolean
  height?: "auto" | number | string
  defaultFocus?: string
  onSelect?: (node: DiagramNodeInfo<S> | null) => void
  renderDetails?: (node: DiagramNodeInfo<S>) => React.ReactNode
  className?: string
}) {
  const uid = useId()
  const ids = useMemo(() => nodes.map((n) => n.id), [nodes])
  const collapse = useDiagramCollapse(ids, defaultCollapsed, storageKey)
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes])
  const isComponent = useCallback(
    (id: string) => byId.get(id)?.column === "component",
    [byId]
  )

  const [hovered, setHovered] = useState<string | null>(null)
  const [active, setActive] = useState<string | null>(defaultFocus ?? null)
  const [view, setView] = useState<View | null>(null)
  const [geometry, setGeometry] = useState<Geometry | null>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [fullscreen, setFullscreen] = useState(false)
  const [query, setQuery] = useState("")

  const info = useCallback(
    (id: string): DiagramNodeInfo<S> | null => {
      const node = byId.get(id)
      if (!node) return null
      const end = (other: string, label?: string) => ({
        id: other,
        name: byId.get(other)?.name ?? other,
        label,
      })
      return {
        id,
        column: node.column,
        name: node.name,
        kind: node.kind,
        state: node.state,
        incoming: edges
          .filter((e) => e.to === id)
          .map((e) => end(e.from, e.label)),
        outgoing: edges
          .filter((e) => e.from === id)
          .map((e) => end(e.to, e.label)),
        source: sources?.[id],
      }
    },
    [byId, edges, sources]
  )

  const activate = (id: string | null) => {
    const next = id === active ? null : id
    setActive(next)
    onSelect?.(next ? info(next) : null)
  }

  const focusPath = useMemo(
    () => (active ? pathThrough(active, edges, isComponent) : null),
    [active, edges, isComponent]
  )
  const highlight = hovered ?? active
  const lightPath = useMemo(
    () => (highlight ? pathThrough(highlight, edges, isComponent) : null),
    [highlight, edges, isComponent]
  )

  // Fit: by width (and by height when the canvas has a fixed or fullscreen height).
  const autoHeight = height === "auto" && !fullscreen
  const fitScale = geometry
    ? clamp(
        Math.min(
          1,
          (size.w - PAD * 2) / geometry.w,
          autoHeight
            ? (AUTO_MAX_HEIGHT - PAD * 2) / geometry.h
            : (size.h - PAD * 2) / geometry.h
        )
      )
    : 1
  const fit: View = geometry
    ? {
        scale: fitScale,
        x: Math.max(PAD, (size.w - geometry.w * fitScale) / 2),
        y: autoHeight
          ? PAD
          : Math.max(PAD, (size.h - geometry.h * fitScale) / 2),
      }
    : { x: PAD, y: PAD, scale: 1 }
  const current = view ?? fit
  const canvasHeight = fullscreen
    ? undefined
    : height === "auto"
      ? geometry
        ? Math.ceil(geometry.h * fitScale + PAD * 2)
        : 420
      : height

  // The values the native listeners need, refreshed on every render through a ref callback.
  const latest = useRef({ view: current, fullscreen })
  const track = (node: HTMLDivElement | null) => {
    if (node) latest.current = { view: current, fullscreen }
  }
  const root = useRef<HTMLDivElement | null>(null)

  const zoom = (factor: number, cx = size.w / 2, cy = size.h / 2) =>
    setView((v) => {
      const base = v ?? current
      const scale = clamp(base.scale * factor)
      const k = scale / base.scale
      return { scale, x: cx - (cx - base.x) * k, y: cy - (cy - base.y) * k }
    })

  // Canvas size and the wheel (ctrl or ⌘ zooms; plain wheel pans only in fullscreen, so the
  // page keeps scrolling over an inline diagram).
  const canvas = useCallback((node: HTMLDivElement | null) => {
    if (!node) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize((s) =>
        s.w === width && s.h === height ? s : { w: width, h: height }
      )
    })
    observer.observe(node)
    const onWheel = (event: WheelEvent) => {
      const zooming = event.ctrlKey || event.metaKey
      if (!zooming && !latest.current.fullscreen) return
      event.preventDefault()
      const rect = node.getBoundingClientRect()
      setView((view) => {
        const v = view ?? latest.current.view
        if (!zooming)
          return { ...v, x: v.x - event.deltaX, y: v.y - event.deltaY }
        const scale = clamp(v.scale * Math.exp(-event.deltaY * 0.01))
        const k = scale / v.scale
        const cx = event.clientX - rect.left
        const cy = event.clientY - rect.top
        return { scale, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k }
      })
    }
    node.addEventListener("wheel", onWheel, { passive: false })
    return () => {
      observer.disconnect()
      node.removeEventListener("wheel", onWheel)
    }
  }, [])

  // Node boxes, measured from the layout (offsets ignore the zoom transform) whenever the world
  // or a card changes size: expanding, collapsing (every frame of the animation), resizing.
  const nodeKey = ids.join("\n")
  const world = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return
      const measure = () => {
        if (node.offsetWidth === 0) return
        const boxes: Record<string, Box> = {}
        node.querySelectorAll<HTMLElement>("[data-node-id]").forEach((el) => {
          let x = 0
          let y = 0
          let cur: HTMLElement | null = el
          while (cur && cur !== node) {
            x += cur.offsetLeft
            y += cur.offsetTop
            cur = cur.offsetParent as HTMLElement | null
          }
          boxes[el.dataset.nodeId!] = {
            x,
            y,
            w: el.offsetWidth,
            h: el.offsetHeight,
          }
        })
        const next = { w: node.offsetWidth, h: node.offsetHeight, nodes: boxes }
        setGeometry((g) =>
          g && JSON.stringify(g) === JSON.stringify(next) ? g : next
        )
      }
      const observer = new ResizeObserver(measure)
      observer.observe(node)
      node
        .querySelectorAll("[data-node-id]")
        .forEach((el) => observer.observe(el))
      return () => observer.disconnect()
    },
    // Re-observe when the set of nodes changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nodeKey]
  )

  // Dragging the background pans; a click on it (no movement) leaves the focus mode.
  const drag = useRef<{
    x: number
    y: number
    view: View
    moved: boolean
  } | null>(null)
  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    if ((event.target as Element).closest("[data-node-id],[data-diagram-ui]"))
      return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      view: current,
      moved: false,
    }
  }
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    const dx = event.clientX - d.x
    const dy = event.clientY - d.y
    if (!d.moved && Math.hypot(dx, dy) < 4) return
    d.moved = true
    setView({ ...d.view, x: d.view.x + dx, y: d.view.y + dy })
  }
  const onPointerUp = () => {
    const d = drag.current
    drag.current = null
    if (d && !d.moved && active) activate(null)
  }

  const onCanvasKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return
    const pan = (dx: number, dy: number) =>
      setView((v) => {
        const base = v ?? current
        return { ...base, x: base.x + dx, y: base.y + dy }
      })
    const keys: Record<string, () => void> = {
      "+": () => zoom(1.2),
      "=": () => zoom(1.2),
      "-": () => zoom(1 / 1.2),
      "0": () => setView(null),
      ArrowLeft: () => pan(40, 0),
      ArrowRight: () => pan(-40, 0),
      ArrowUp: () => pan(0, 40),
      ArrowDown: () => pan(0, -40),
    }
    const run = keys[event.key]
    if (!run) return
    event.preventDefault()
    run()
  }

  const onRootKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape") return
    if (active) activate(null)
    else if (fullscreen) setFullscreen(false)
  }

  // Search: matches by name, kind and keywords; choosing one centres it and moves the focus there.
  const needle = query.trim().toLowerCase()
  const matches = needle
    ? nodes
        .filter((n) =>
          `${n.name} ${n.kind} ${n.keywords ?? ""}`
            .toLowerCase()
            .includes(needle)
        )
        .slice(0, 8)
    : []
  const jump = (id: string) => {
    setQuery("")
    const el = root.current?.querySelectorAll<HTMLElement>(
      `[data-node-id="${CSS.escape(id)}"] [data-node-header]`
    )
    const visible = [...(el ?? [])].find((e) => e.offsetParent !== null)
    const box = geometry?.nodes[id]
    if (visible?.closest("[data-mode=graph]") && box) {
      const scale = Math.max(current.scale, 0.8)
      setView({
        scale,
        x: size.w / 2 - (box.x + box.w / 2) * scale,
        y: size.h / 2 - (box.y + PORT_Y) * scale,
      })
    } else visible?.scrollIntoView({ block: "center", behavior: "smooth" })
    visible?.focus({ preventScroll: true })
  }

  const columns = COLUMNS.map((column) => ({
    column,
    nodes: nodes.filter((n) => n.column === column),
  })).filter(
    (c) =>
      c.nodes.length > 0 ||
      (c.column === "resource" &&
        resourceFooter &&
        nodes.some((n) => n.column === "component"))
  )
  const hasComponents = nodes.some((n) => n.column === "component")

  const nodeLabels = {
    focus: labels.focus,
    connections: labels.connections,
    from: labels.from,
    to: labels.to,
  }
  const card = (
    node: DiagramGraphNode,
    mode: "graph" | "list",
    extra?: { connections: boolean }
  ) => (
    <DiagramNodeCard
      key={node.id}
      node={node}
      headerId={`${uid}-${mode}-${node.id}`}
      collapsed={collapse.isCollapsed(node.id)}
      onToggle={() => collapse.toggle(node.id)}
      active={active === node.id}
      dimmed={!!focusPath && !focusPath.nodes.has(node.id)}
      onActivate={() => activate(node.id)}
      onHover={setHovered}
      labels={nodeLabels}
      connections={
        extra?.connections
          ? [
              ...edges
                .filter((e) => e.to === node.id)
                .map((e) => ({
                  id: e.from,
                  direction: "in" as const,
                  name: byId.get(e.from)?.name ?? e.from,
                  label: e.label,
                })),
              ...edges
                .filter((e) => e.from === node.id)
                .map((e) => ({
                  id: e.to,
                  direction: "out" as const,
                  name: byId.get(e.to)?.name ?? e.to,
                  label: e.label,
                })),
            ]
          : undefined
      }
    />
  )

  const graphVisible =
    layout === "graph"
      ? "block"
      : layout === "list"
        ? "hidden"
        : "hidden @3xl/appdiagram:block"
  const graphFlex =
    layout === "graph"
      ? "flex"
      : layout === "list"
        ? "hidden"
        : "hidden @3xl/appdiagram:flex"
  const listVisible =
    layout === "graph"
      ? "hidden"
      : layout === "list"
        ? "block"
        : "block @3xl/appdiagram:hidden"

  const selected = active ? info(active) : null
  const details = selected && renderDetails ? renderDetails(selected) : null

  const iconButton =
    "grid size-7 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-40 [&_svg]:size-4"

  const toolbarEl = toolbar && nodes.length > 0 && (
    <div
      data-diagram-ui
      className="flex flex-wrap items-center gap-1.5 pb-3"
      role="toolbar"
      aria-label={labels.diagram}
    >
      <div className="relative min-w-40 flex-1 sm:max-w-64">
        <SearchIcon
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground"
        />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && matches[0]) {
              event.preventDefault()
              jump(matches[0].id)
            } else if (event.key === "Escape") {
              event.stopPropagation()
              setQuery("")
            }
          }}
          placeholder={labels.search}
          aria-label={labels.search}
          aria-controls={`${uid}-matches`}
          className="h-7 w-full rounded-md border border-input bg-background pr-2 pl-7 text-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50 dark:bg-input/30"
        />
        {needle && (
          <ul
            id={`${uid}-matches`}
            className="absolute top-full left-0 z-20 mt-1 w-full overflow-hidden rounded-md border bg-popover p-1 text-xs text-popover-foreground shadow-md"
          >
            {matches.length === 0 ? (
              <li className="px-2 py-1.5 text-muted-foreground">
                {labels.noMatches}
              </li>
            ) : (
              matches.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => jump(m.id)}
                    className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left outline-none hover:bg-muted focus-visible:bg-muted"
                  >
                    <span className="text-muted-foreground [&_svg]:size-3.5">
                      {m.icon}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{m.name}</span>
                    <span className="truncate text-muted-foreground">
                      {m.kind}
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
      <div className="ml-auto flex items-center gap-0.5">
        {active && (
          <button
            type="button"
            onClick={() => activate(null)}
            className="mr-1 inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <XIcon className="size-3.5" />
            {labels.clearFocus}
          </button>
        )}
        <button
          type="button"
          className={iconButton}
          onClick={() => collapse.setAll(false)}
          disabled={collapse.allExpanded}
          aria-label={labels.expandAll}
          title={labels.expandAll}
        >
          <ChevronsUpDownIcon />
        </button>
        <button
          type="button"
          className={iconButton}
          onClick={() => collapse.setAll(true)}
          disabled={collapse.allCollapsed}
          aria-label={labels.collapseAll}
          title={labels.collapseAll}
        >
          <ChevronsDownUpIcon />
        </button>
        <span
          aria-hidden
          className={cn("mx-1 h-4 w-px bg-border", graphFlex)}
        />
        <span className={cn("items-center gap-0.5", graphFlex)}>
          <button
            type="button"
            className={iconButton}
            onClick={() => zoom(1 / 1.2)}
            aria-label={labels.zoomOut}
            title={labels.zoomOut}
          >
            <MinusIcon />
          </button>
          <span className="w-10 text-center text-xs text-muted-foreground tabular-nums">
            {Math.round(current.scale * 100)}%
          </span>
          <button
            type="button"
            className={iconButton}
            onClick={() => zoom(1.2)}
            aria-label={labels.zoomIn}
            title={labels.zoomIn}
          >
            <PlusIcon />
          </button>
          <button
            type="button"
            className={iconButton}
            onClick={() => setView(null)}
            aria-label={labels.fit}
            title={labels.fit}
          >
            <ScanIcon />
          </button>
          <button
            type="button"
            className={iconButton}
            onClick={() => {
              setFullscreen((f) => !f)
              setView(null)
            }}
            aria-pressed={fullscreen}
            aria-label={fullscreen ? labels.exitFullscreen : labels.fullscreen}
            title={fullscreen ? labels.exitFullscreen : labels.fullscreen}
          >
            {fullscreen ? <MinimizeIcon /> : <MaximizeIcon />}
          </button>
        </span>
      </div>
    </div>
  )

  const box = (id: string) => geometry?.nodes[id]

  const graph = (
    <div
      ref={canvas}
      data-mode="graph"
      tabIndex={0}
      role="region"
      aria-label={labels.diagram}
      aria-describedby={`${uid}-hint`}
      onKeyDown={onCanvasKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (drag.current = null)}
      style={{ height: canvasHeight }}
      className={cn(
        "relative touch-none overflow-hidden rounded-lg border bg-background/60 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/50",
        "bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:16px_16px]",
        fullscreen && "min-h-0 flex-1",
        graphVisible
      )}
    >
      <span id={`${uid}-hint`} className="sr-only">
        {labels.canvasHint}
      </span>
      <div
        ref={world}
        className="absolute top-0 left-0 flex origin-top-left items-center gap-28 p-2"
        style={{
          transform: `translate(${current.x}px, ${current.y}px) scale(${current.scale})`,
          visibility: geometry ? undefined : "hidden",
        }}
      >
        <svg
          aria-hidden
          className="pointer-events-none absolute top-0 left-0 overflow-visible"
          width={geometry?.w ?? 0}
          height={geometry?.h ?? 0}
        >
          {edges.map((edge, i) => {
            const a = box(edge.from)
            const b = box(edge.to)
            if (!a || !b) return null
            const { d, ends } = curve(a, b)
            const lit = lightPath?.edges.has(edge.id)
            const faded = !!lightPath && !lit
            const color = `var(--chart-${edge.accent})`
            return (
              <g
                key={edge.id}
                style={{ color }}
                className={cn(
                  "transition-opacity duration-200",
                  faded ? "opacity-15" : "opacity-100"
                )}
              >
                <path
                  d={d}
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity={lit ? 1 : 0.55}
                  strokeWidth={lit ? 2 : 1.5}
                />
                <circle cx={ends[0]} cy={ends[1]} r={3} fill="currentColor" />
                <circle
                  cx={ends[2]}
                  cy={ends[3]}
                  r={3.5}
                  fill="var(--background)"
                  stroke="currentColor"
                  strokeWidth={1.5}
                />
                {traffic && edge.live && (
                  <g className="motion-reduce:hidden">
                    {[0, 1].map((k) => (
                      <circle key={k} r={2.5} fill="currentColor">
                        <animateMotion
                          dur="2.4s"
                          begin={`${(k * 1.2 + i * 0.37) % 2.4}s`}
                          repeatCount="indefinite"
                          path={d}
                        />
                      </circle>
                    ))}
                  </g>
                )}
              </g>
            )
          })}
        </svg>
        {edges.map((edge) => {
          const a = box(edge.from)
          const b = box(edge.to)
          if (!a || !b || !edge.label) return null
          const { mid } = curve(a, b)
          const faded = !!lightPath && !lightPath.edges.has(edge.id)
          return (
            <span
              key={edge.id}
              aria-hidden
              className={cn(
                "pointer-events-none absolute z-10 max-w-32 -translate-x-1/2 -translate-y-1/2 truncate rounded-sm border bg-background px-1 font-mono text-[10px] leading-4 text-muted-foreground transition-opacity duration-200",
                faded && "opacity-15"
              )}
              style={{ left: mid.x, top: mid.y }}
            >
              {edge.label}
            </span>
          )
        })}
        {columns.map(({ column, nodes: list }) => (
          <div
            key={column}
            className={cn(
              "relative z-20 flex flex-col gap-3",
              COLUMN_WIDTH[column]
            )}
          >
            <div className="px-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {labels[COLUMN_LABEL[column]]}
            </div>
            {list.map((node) => card(node, "graph"))}
            {column === "resource" && resourceFooter}
          </div>
        ))}
      </div>
      {minimap && geometry && (
        <Minimap
          geometry={geometry}
          view={current}
          size={size}
          nodes={nodes}
          active={active}
          label={labels.minimap}
          onCenter={(x, y) =>
            setView({
              scale: current.scale,
              x: size.w / 2 - x * current.scale,
              y: size.h / 2 - y * current.scale,
            })
          }
        />
      )}
      <ul className="sr-only" aria-label={labels.connections}>
        {nodes.map((node) => {
          const n = info(node.id)!
          return (
            <li key={node.id}>
              {node.kind}: {node.name}
              {node.stateLabel ? `, ${node.stateLabel}` : ""}
              {n.incoming.length + n.outgoing.length > 0 && (
                <ul>
                  {n.incoming.map((c) => (
                    <li key={`in:${c.id}:${c.label ?? ""}`}>
                      {labels.from} {c.name}
                      {c.label ? ` (${c.label})` : ""}
                    </li>
                  ))}
                  {n.outgoing.map((c) => (
                    <li key={`out:${c.id}:${c.label ?? ""}`}>
                      {labels.to} {c.name}
                      {c.label ? ` (${c.label})` : ""}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )

  const list = (
    <div data-mode="list" className={cn("flex flex-col gap-5", listVisible)}>
      {columns.map(({ column, nodes: items }) => (
        <section key={column} className="flex flex-col gap-2">
          <h3 className="px-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {labels[COLUMN_LABEL[column]]}
          </h3>
          {items.map((node) => card(node, "list", { connections: true }))}
          {column === "resource" && resourceFooter}
        </section>
      ))}
    </div>
  )

  return (
    <div
      ref={(node) => {
        root.current = node
        track(node)
      }}
      onKeyDown={onRootKeyDown}
      className={cn(
        "@container/appdiagram",
        fullscreen &&
          "fixed inset-0 z-50 flex flex-col overflow-auto bg-background p-4",
        className
      )}
    >
      {toolbarEl}
      {!hasComponents && (
        <div className="mb-3 rounded-lg border bg-card p-4 text-sm text-muted-foreground">
          {labels.noComponents}
        </div>
      )}
      <div
        className={cn(
          "flex min-w-0 gap-4",
          fullscreen && "min-h-0 flex-1",
          details && "flex-col @3xl/appdiagram:flex-row"
        )}
      >
        <div
          className={cn(
            "flex min-w-0 flex-1 flex-col",
            fullscreen && "min-h-0"
          )}
        >
          {nodes.length > 0 && graph}
          {nodes.length > 0 && list}
        </div>
        {details && selected && (
          <aside
            aria-label={labels.details}
            className="order-first flex w-full shrink-0 flex-col overflow-hidden rounded-lg border bg-card text-sm @3xl/appdiagram:order-none @3xl/appdiagram:w-80"
          >
            <div className="flex h-10 items-center gap-2 border-b pr-1 pl-3">
              <span className="min-w-0 flex-1 truncate font-medium">
                {selected.name}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {selected.kind}
              </span>
              <button
                type="button"
                className={iconButton}
                onClick={() => activate(null)}
                aria-label={labels.closeDetails}
                title={labels.closeDetails}
              >
                <XIcon />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-auto">{details}</div>
          </aside>
        )}
      </div>
    </div>
  )
}

/** The whole world in small, the visible part framed; a click centres the canvas there. */
function Minimap({
  geometry,
  view,
  size,
  nodes,
  active,
  label,
  onCenter,
}: {
  geometry: Geometry
  view: View
  size: { w: number; h: number }
  nodes: DiagramGraphNode[]
  active: string | null
  label: string
  onCenter: (x: number, y: number) => void
}) {
  const width = 132
  const height = Math.max(40, Math.min(88, (geometry.h / geometry.w) * width))
  const pad = 40
  const vx = -view.x / view.scale
  const vy = -view.y / view.scale
  const vw = size.w / view.scale
  const vh = size.h / view.scale
  return (
    <div
      data-diagram-ui
      className="absolute right-2 bottom-2 z-30 rounded-md border bg-background/90 p-1 shadow-sm backdrop-blur"
    >
      <svg
        role="img"
        aria-label={label}
        width={width}
        height={height}
        viewBox={`${-pad} ${-pad} ${geometry.w + pad * 2} ${geometry.h + pad * 2}`}
        preserveAspectRatio="xMidYMid meet"
        className="block cursor-pointer"
        onClick={(event) => {
          const svg = event.currentTarget
          const point = svg.createSVGPoint()
          point.x = event.clientX
          point.y = event.clientY
          const local = point.matrixTransform(svg.getScreenCTM()!.inverse())
          onCenter(local.x, local.y)
        }}
      >
        {nodes.map((node) => {
          const b = geometry.nodes[node.id]
          if (!b) return null
          return (
            <rect
              key={node.id}
              x={b.x}
              y={b.y}
              width={b.w}
              height={b.h}
              rx={8}
              fill={
                node.id === active
                  ? "var(--chart-1)"
                  : "var(--muted-foreground)"
              }
              fillOpacity={node.id === active ? 0.8 : 0.3}
            />
          )
        })}
        <rect
          x={vx}
          y={vy}
          width={vw}
          height={vh}
          fill="none"
          stroke="var(--chart-1)"
          strokeWidth={Math.max(2, geometry.w / width)}
          rx={6}
        />
      </svg>
    </div>
  )
}
