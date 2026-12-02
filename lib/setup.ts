import { cookies } from "next/headers"

import { load } from "@/lib/control"
import type { Api, PendingChanges, Pool, Rollout, Route } from "@/lib/types"

/** Steps of the setup guide, in order. */
export const SETUP_STEPS = ["pool", "api", "route", "deploy", "test"] as const

export type SetupStep = (typeof SETUP_STEPS)[number]

/** Cookie that hides the guide on the overview of one tenant. */
export const guideCookie = (tenant: string) => `opngw_guide_${tenant}`

export interface SetupState {
  done: Record<SetupStep, boolean>
  /** First step that is not done yet (`null`: everything done). */
  next: SetupStep | null
  completed: number
  dismissed: boolean
  apis: Api[]
  pools: Pool[]
  routes: Route[]
  rollout: Rollout
}

/** Progress of the guide, derived from what the tenant has configured and deployed. */
export async function setupState(tenant: string): Promise<SetupState> {
  const [apis, pools, routes, rollout, changes, jar] = await Promise.all([
    load<Api[]>(`/tenants/${tenant}/apis`),
    load<Pool[]>(`/tenants/${tenant}/pools`),
    load<Route[]>(`/tenants/${tenant}/routes`),
    load<Rollout>(`/tenants/${tenant}/rollout`),
    load<PendingChanges>(`/tenants/${tenant}/changes`),
    cookies(),
  ])
  const pending = [
    changes.apis,
    changes.pools,
    changes.routes,
    changes.rules,
    changes.lists,
    changes.waf,
  ].some((c) => c.added + c.changed + c.removed > 0)
  const deployed = rollout.revision !== null && !pending
  const required = rollout.required_version
  const inSync =
    required !== null &&
    rollout.nodes.length > 0 &&
    rollout.nodes.every((n) => (n.reported_version ?? 0) >= required)
  const done: Record<SetupStep, boolean> = {
    pool: pools.length > 0,
    api: apis.length > 0,
    route: routes.length > 0,
    deploy: deployed,
    test: deployed && inSync,
  }
  return {
    done,
    next: SETUP_STEPS.find((s) => !done[s]) ?? null,
    completed: SETUP_STEPS.filter((s) => done[s]).length,
    dismissed: jar.get(guideCookie(tenant))?.value === "hidden",
    apis,
    pools,
    routes,
    rollout,
  }
}
