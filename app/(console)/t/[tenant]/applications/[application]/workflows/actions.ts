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
  let created: WorkflowInstance
  try {
    created = await control<WorkflowInstance>(
      instances(tenant, id, environment, workflow),
      { method: "POST", body: { params } }
    )
  } catch (error) {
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
  try {
    await control(
      `${instances(tenant, id, environment, workflow)}/${instance}/retry`,
      { method: "POST" }
    )
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === 409 &&
      error.code === "not_errored"
    ) {
      return { error: (await getT())("appWorkflows.notErrored") }
    }
    return { error: errorMessage(error) }
  }
  revalidatePath(detail(tenant, id, environment, workflow, instance))
  return { ok: true }
}
