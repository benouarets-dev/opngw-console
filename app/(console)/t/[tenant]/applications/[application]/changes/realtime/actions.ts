"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { ApiError, control } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import {
  appliedParams,
  realtimeApi,
  realtimeCall,
  realtimeFailure,
  type RealtimeAction,
} from "@/lib/realtime-changes"
import type { FormState, RealtimeApplied } from "@/lib/types"

import { realtimePage } from "../paths"

// Server Actions of the Realtime page (opngw ADR-0170 §7). The control plane checks
// config:deploy and audits `application.realtime.*`.

/** Calls the action's endpoint; a failure becomes the message the page shows. */
async function run<T>(
  tenant: string,
  id: string,
  environment: string,
  action: RealtimeAction
): Promise<{ ok: true; result: T } | { ok: false; error: string }> {
  const { path, method } = realtimeCall(
    realtimeApi(tenant, id, environment),
    action
  )
  try {
    return { ok: true, result: await control<T>(path, { method }) }
  } catch (error) {
    const t = await getT()
    return {
      ok: false,
      error: realtimeFailure(
        error instanceof ApiError ? error : null,
        action.kind,
        t
      ),
    }
  }
}

async function done(
  tenant: string,
  id: string,
  environment: string,
  action: RealtimeAction
): Promise<FormState> {
  const outcome = await run(tenant, id, environment, action)
  if (!outcome.ok) return { error: outcome.error }
  revalidatePath(realtimePage(tenant, id, environment))
  return { ok: true }
}

/** A new public key: open connections with the old one close. */
export async function rotateRealtimeKey(
  tenant: string,
  id: string,
  environment: string,
  _state: FormState
): Promise<FormState> {
  return done(tenant, id, environment, { kind: "rotate" })
}

/** Revokes every changes token issued so far; connections with one close. */
export async function revokeRealtimeTokens(
  tenant: string,
  id: string,
  environment: string,
  _state: FormState
): Promise<FormState> {
  return done(tenant, id, environment, { kind: "revoke" })
}

/** Closes one open connection; the client may connect again. */
export async function kickRealtimeConnection(
  tenant: string,
  id: string,
  environment: string,
  connection: string,
  _state: FormState
): Promise<FormState> {
  return done(tenant, id, environment, { kind: "kick", connection })
}

/**
 * Applies realtime changes at once: the databases that do not run with them restart for a few
 * seconds. The page shows what restarted from the URL it redirects to.
 */
export async function applyRealtime(
  tenant: string,
  id: string,
  environment: string,
  _state: FormState
): Promise<FormState> {
  const outcome = await run<RealtimeApplied>(tenant, id, environment, {
    kind: "apply",
  })
  if (!outcome.ok) return { error: outcome.error }
  revalidatePath(`/t/${tenant}/applications/${id}`)
  redirect(realtimePage(tenant, id, environment, appliedParams(outcome.result)))
}
