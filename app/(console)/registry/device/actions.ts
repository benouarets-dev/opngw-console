"use server"

import { redirect } from "next/navigation"

import { control, errorMessage } from "@/lib/control"
import type { FormState } from "@/lib/types"

/** Approves or denies a device login of `opngw registry login` (RFC 8628). */
export async function decide(
  code: string,
  decision: "approve" | "deny"
): Promise<FormState> {
  try {
    await control(`/registry/device/${encodeURIComponent(code)}/${decision}`, {
      method: "POST",
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  redirect(
    `/registry/device?${new URLSearchParams({ code, done: decision === "approve" ? "approved" : "denied" })}`
  )
}
