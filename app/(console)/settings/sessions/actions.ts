"use server"

import { revalidatePath } from "next/cache"

import { control, errorMessage } from "@/lib/control"
import type { FormState } from "@/lib/types"

import { signOutEverywhere } from "@/app/actions"

/** Signs a device out of the mobile app (ADR-0078). */
export async function revokeAppLogin(
  id: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(`/me/app-logins/${encodeURIComponent(id)}`, {
      method: "DELETE",
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath("/settings/sessions")
  return { ok: true }
}

/** Ends every session of the account, this one included, and goes to the sign-in. */
export async function signOutEverywhereAction(
  _state: FormState
): Promise<FormState> {
  await signOutEverywhere()
  return {}
}
