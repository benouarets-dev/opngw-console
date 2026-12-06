"use server"

import { revalidatePath } from "next/cache"

import { control, errorMessage } from "@/lib/control"
import type { FormState, RealtimeAppCreated } from "@/lib/types"

// Server Actions of realtime apps (opngw ADR-0155) and meetings (ADR-0156). An app's secret is
// only in the response to its creation and is shown once.

const text = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "").trim()

export async function createRealtimeApp(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  let created: RealtimeAppCreated
  try {
    created = await control<RealtimeAppCreated>(
      `/tenants/${tenant}/realtime/apps`,
      { method: "POST", body: { name: text(formData, "name") } }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/realtime`, "layout")
  return { ok: true, secret: `${created.uid}\n${created.secret}` }
}

export async function deleteRealtimeApp(
  tenant: string,
  uid: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(
      `/tenants/${tenant}/realtime/apps/${encodeURIComponent(uid)}`,
      { method: "DELETE" }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/realtime`, "layout")
  return { ok: true }
}

export async function setMeetingStatus(
  tenant: string,
  app: string,
  meeting: string,
  status: "ACTIVE" | "INACTIVE",
  _state: FormState
): Promise<FormState> {
  try {
    await control(
      `/tenants/${tenant}/realtime/kit/${encodeURIComponent(app)}/meetings/${encodeURIComponent(meeting)}`,
      { method: "PATCH", body: { status } }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/realtime/meetings`)
  return { ok: true }
}
