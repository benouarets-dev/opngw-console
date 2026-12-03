"use server"

import { redirect } from "next/navigation"

import { control, errorMessage } from "@/lib/control"
import type { FormState } from "@/lib/types"

/** Approves or denies a device login of the command line tool or docker (RFC 8628, ADR-0089). */
export async function decide(
  code: string,
  decision: "approve" | "deny"
): Promise<FormState> {
  try {
    await control(`/device/${encodeURIComponent(code)}/${decision}`, {
      method: "POST",
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  redirect(
    `/device?${new URLSearchParams({ code, done: decision === "approve" ? "approved" : "denied" })}`
  )
}
