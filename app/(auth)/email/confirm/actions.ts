"use server"

import { control, errorMessage } from "@/lib/control"
import type { FormState } from "@/lib/types"

/** Confirms a destination address of email routing (opngw ADR-0111); no session needed. */
export async function confirmDestination(
  token: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control("/email/destinations/confirm", {
      method: "POST",
      body: { token },
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  return { ok: true }
}
