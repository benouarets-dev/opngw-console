import type {
  ApplicationDeployment,
  ContainerHeap,
  ContainerRestart,
  ContainerRestartReason,
  DeploymentWarning,
} from "./types"

/** The newest restart per component of a deployment's running containers, by component. */
export function containerRestarts(
  deployment: Pick<ApplicationDeployment, "containers"> | null
): { component: string; restart: ContainerRestart; heap?: ContainerHeap }[] {
  const newest = new Map<
    string,
    { restart: ContainerRestart; heap?: ContainerHeap }
  >()
  for (const c of deployment?.containers ?? []) {
    if (!c.current || !c.restart) continue
    const seen = newest.get(c.component)
    if (!seen || c.restart.at > seen.restart.at)
      newest.set(c.component, { restart: c.restart, heap: c.heap })
  }
  return [...newest]
    .map(([component, r]) => ({ component, ...r }))
    .sort((a, b) => a.component.localeCompare(b.component))
}

/** The most telling reason first: what the notice's title names when several differ. */
const SEVERITY: ContainerRestartReason[] = [
  "memory",
  "heap",
  "pids_limit",
  "stalled",
  "crashed",
]

export function headlineReason(
  restarts: { restart: ContainerRestart }[]
): ContainerRestartReason {
  return (
    SEVERITY.find((r) => restarts.some((x) => x.restart.reason === r)) ??
    "crashed"
  )
}

/** Exit codes worth explaining: killed (SIGKILL, mostly the memory limit) and SIGSEGV. */
export type ExitCodeMeaning = "killed" | "segfault" | "other"

export function exitCodeMeaning(code: number): ExitCodeMeaning {
  if (code === 137) return "killed"
  if (code === 139) return "segfault"
  return "other"
}

/** The heap's peak as a share of its limit, 0–100 (rounded, capped). */
export function heapPercent(heap: ContainerHeap): number {
  if (heap.limit_bytes <= 0) return 0
  return Math.min(
    100,
    Math.round((heap.used_peak_bytes / heap.limit_bytes) * 100)
  )
}

/** Bytes as MiB or GiB: "48 MiB", "1.5 GiB". */
export function formatBytes(bytes: number): string {
  const mib = bytes / 1024 ** 2
  if (mib < 1024) return `${Math.round(mib)} MiB`
  return `${Number((mib / 1024).toFixed(1))} GiB`
}

/** Every running component's heap, by component (the largest share of its replicas). */
export function heapUsage(
  deployment: Pick<ApplicationDeployment, "containers"> | null
): { component: string; heap: ContainerHeap }[] {
  const byComponent = new Map<string, ContainerHeap>()
  for (const c of deployment?.containers ?? []) {
    if (!c.current || !c.heap) continue
    const seen = byComponent.get(c.component)
    if (!seen || heapPercent(c.heap) > heapPercent(seen))
      byComponent.set(c.component, c.heap)
  }
  return [...byComponent]
    .map(([component, heap]) => ({ component, heap }))
    .sort((a, b) => a.component.localeCompare(b.component))
}

/**
 * An `isolate_heap_oom` warning read for the console: its components and the recommended memory
 * budget (`resources.memory: 256Mi` in its message), or null when the largest budget is reached.
 */
export function heapWarning(
  warning: Pick<DeploymentWarning, "entries" | "message">
): {
  components: string[]
  recommended: string | null
} {
  const components = (warning.entries ?? [])
    .filter((e) => e.startsWith("component:"))
    .map((e) => e.slice("component:".length))
  const match = warning.message.match(/resources\.memory:\s*([0-9]+[KMG]i)\b/)
  return { components, recommended: match ? match[1] : null }
}
