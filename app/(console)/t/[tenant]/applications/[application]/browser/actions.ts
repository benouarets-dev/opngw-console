"use server"

import { revalidatePath } from "next/cache"

import { control, errorMessage } from "@/lib/control"
import type { FormState } from "@/lib/types"

import { sessionsApi, sessionsPage } from "./paths"

// Server Actions of the browser sessions page (ADR-0130). The control plane checks config:deploy
// and audits `browser.session.close`.

/** Closes a session (NormalClosure). */
export async function closeSession(
  tenant: string,
  id: string,
  environment: string,
  session: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(
      `${sessionsApi(tenant, id, environment)}/${encodeURIComponent(session)}`,
      { method: "DELETE" }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(sessionsPage(tenant, id, environment))
  return { ok: true }
}
