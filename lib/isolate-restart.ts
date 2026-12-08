import type {
  ApplicationDeployment,
  IsolateRestart,
  IsolateRestartReason,
} from "./types"

/** The newest restart per component of a deployment's running containers, by component. */
export function isolateRestarts(
  deployment: Pick<ApplicationDeployment, "containers"> | null
): { component: string; restart: IsolateRestart }[] {
  const newest = new Map<string, IsolateRestart>()
  for (const c of deployment?.containers ?? []) {
    if (!c.current || !c.restart) continue
    const seen = newest.get(c.component)
    if (!seen || c.restart.at > seen.at) newest.set(c.component, c.restart)
  }
  return [...newest]
    .map(([component, restart]) => ({ component, restart }))
    .sort((a, b) => a.component.localeCompare(b.component))
}

const SEVERITY: IsolateRestartReason[] = ["memory", "stalled", "crashed"]

/** One host serves all isolate components: the reason the notice's title names. */
export function headlineReason(
  restarts: { restart: IsolateRestart }[]
): IsolateRestartReason {
  return (
    SEVERITY.find((r) => restarts.some((x) => x.restart.reason === r)) ??
    "crashed"
  )
}
