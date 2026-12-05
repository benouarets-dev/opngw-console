"use server"

import { revalidatePath } from "next/cache"

import { control, errorMessage } from "@/lib/control"
import type { FormState } from "@/lib/types"

import { webhookApi, webhooksPage } from "../paths"

// Server Actions of the database webhooks page (opngw ADR-0128 §6). The control plane checks
// config:deploy and audits `application.changes.retry`.

/** Lets a failing webhook try again at the next pass instead of after its backoff. */
export async function retryWebhook(
  tenant: string,
  id: string,
  environment: string,
  resource: string,
  webhook: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(
      `${webhookApi(tenant, id, environment, resource, webhook)}/retry`,
      { method: "POST" }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(webhooksPage(tenant, id, environment))
  return { ok: true }
}
