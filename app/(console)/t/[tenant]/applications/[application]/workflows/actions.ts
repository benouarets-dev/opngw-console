"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { ApiError, control, errorMessage } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type { FormState, WorkflowInstance } from "@/lib/types"

// Server Actions for workflow instances (ADR-0087). The control plane checks config:deploy.

const text = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "").trim()

/** JSON of a form field; an empty field is `fallback`, invalid JSON `undefined`. */
function json(formData: FormData, name: string, fallback: unknown): unknown {
  const value = text(formData, name)
  if (value === "") return fallback
  try {
    return JSON.parse(value) as unknown
  } catch {
    return undefined
  }
}

const instances = (
  tenant: string,
  id: string,
  environment: string,
  workflow: string
) =>
  `/tenants/${tenant}/applications/${id}/environments/${encodeURIComponent(environment)}/workflows/${encodeURIComponent(workflow)}/instances`

const detail = (
  tenant: string,
  id: string,
  environment: string,
  workflow: string,
  instance: string
) =>
  `/t/${tenant}/applications/${id}/workflows/${encodeURIComponent(environment)}/${encodeURIComponent(workflow)}/${instance}`

/** Starts an instance in the environment's live version and opens it. */
export async function startInstance(
  tenant: string,
  id: string,
  environment: string,
  workflow: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const params = json(formData, "params", {})
  if (params === undefined) {
    return { error: (await getT())("appWorkflows.jsonInvalid") }
  }
  // An id of our own (ADR-0091); empty = the engine's UUID.
  const name = text(formData, "id")
  let created: WorkflowInstance
  try {
    created = await control<WorkflowInstance>(
      instances(tenant, id, environment, workflow),
      { method: "POST", body: name ? { id: name, params } : { params } }
    )
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === 409 &&
      error.code === "instance_exists"
    ) {
      return { error: (await getT())("appWorkflows.instanceExists") }
    }
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications/${id}`)
  redirect(detail(tenant, id, environment, workflow, created.id))
}

/** Sends an event to an instance; a step waiting for its type continues with the payload. */
export async function sendEvent(
  tenant: string,
  id: string,
  environment: string,
  workflow: string,
  instance: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const payload = json(formData, "payload", null)
  if (payload === undefined) {
    return { error: (await getT())("appWorkflows.jsonInvalid") }
  }
  try {
    await control(
      `${instances(tenant, id, environment, workflow)}/${instance}/events`,
      { method: "POST", body: { type: text(formData, "type"), payload } }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(detail(tenant, id, environment, workflow, instance))
  return { ok: true }
}

/** Ends an instance that has not ended. */
export async function terminateInstance(
  tenant: string,
  id: string,
  environment: string,
  workflow: string,
  instance: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(
      `${instances(tenant, id, environment, workflow)}/${instance}/terminate`,
      { method: "POST" }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(detail(tenant, id, environment, workflow, instance))
  return { ok: true }
}

/** The texts of the conflicts a pause, resume, restart or retry answers with (ADR-0091). */
const CONFLICTS = {
  instance_finished: "appWorkflows.instanceFinished",
  busy: "appWorkflows.busy",
  not_errored: "appWorkflows.notErrored",
} as const

/** Pauses, resumes, restarts or retries an instance; a 409 becomes its text. */
async function steer(
  action: "pause" | "resume" | "restart" | "retry",
  tenant: string,
  id: string,
  environment: string,
  workflow: string,
  instance: string
): Promise<FormState> {
  try {
    await control(
      `${instances(tenant, id, environment, workflow)}/${encodeURIComponent(instance)}/${action}`,
      { method: "POST" }
    )
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === 409 &&
      Object.hasOwn(CONFLICTS, error.code)
    ) {
      const key = CONFLICTS[error.code as keyof typeof CONFLICTS]
      return { error: (await getT())(key) }
    }
    return { error: errorMessage(error) }
  }
  revalidatePath(detail(tenant, id, environment, workflow, instance))
  return { ok: true }
}

/**
 * Runs an errored instance again from where it failed: finished steps are kept, the failed ones
 * run again with fresh attempts (ADR-0087 §7). `409 not_errored` for any other status.
 */
export async function retryInstance(
  tenant: string,
  id: string,
  environment: string,
  workflow: string,
  instance: string,
  _state: FormState
): Promise<FormState> {
  return steer("retry", tenant, id, environment, workflow, instance)
}

/**
 * Pauses an instance that has not ended: the engine does not call it until it is resumed; a call
 * in flight finishes first (ADR-0091). `409 instance_finished` once it ended.
 */
export async function pauseInstance(
  tenant: string,
  id: string,
  environment: string,
  workflow: string,
  instance: string,
  _state: FormState
): Promise<FormState> {
  return steer("pause", tenant, id, environment, workflow, instance)
}

/** Resumes a paused instance; a sleep or retry whose time has passed runs at once (ADR-0091). */
export async function resumeInstance(
  tenant: string,
  id: string,
  environment: string,
  workflow: string,
  instance: string,
  _state: FormState
): Promise<FormState> {
  return steer("resume", tenant, id, environment, workflow, instance)
}

/**
 * Starts an instance over from its first step with its params, also after it ended; its steps
 * and events are dropped (ADR-0091). `409 busy` while a call holds it.
 */
export async function restartInstance(
  tenant: string,
  id: string,
  environment: string,
  workflow: string,
  instance: string,
  _state: FormState
): Promise<FormState> {
  return steer("restart", tenant, id, environment, workflow, instance)
}
