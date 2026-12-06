"use server"

import { revalidatePath } from "next/cache"

import { control, errorMessage } from "@/lib/control"
import type { FormState } from "@/lib/types"

import { readReplication } from "../../replication"

// Read replication of a SQLite database (opngw ADR-0125 and its addendum). The primary region is
// fixed when the database is created; mode and replica regions change here.

export async function setReadReplication(
  tenant: string,
  id: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  try {
    await control(`/tenants/${tenant}/databases/${id}`, {
      method: "PATCH",
      body: { read_replication: readReplication(formData) },
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/databases/${id}`, "layout")
  return { ok: true }
}
