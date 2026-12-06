"use server"

import { revalidatePath } from "next/cache"

import { control, errorMessage } from "@/lib/control"
import type { FormState, TurnKeyCreated } from "@/lib/types"

// Server Actions of the Realtime area (opngw ADR-0154): TURN keys. A key's token is only in the
// response to its creation and is shown once.

const text = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "").trim()

export async function createTurnKey(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const application = text(formData, "application_id")
  let created: TurnKeyCreated
  try {
    created = await control<TurnKeyCreated>(
      `/tenants/${tenant}/realtime/turn/keys`,
      {
        method: "POST",
        body: {
          name: text(formData, "name"),
          application_id: application || undefined,
        },
      }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/realtime`, "layout")
  return { ok: true, secret: `${created.uid}\n${created.key}` }
}

export async function deleteTurnKey(
  tenant: string,
  uid: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(
      `/tenants/${tenant}/realtime/turn/keys/${encodeURIComponent(uid)}`,
      { method: "DELETE" }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/realtime`, "layout")
  return { ok: true }
}
