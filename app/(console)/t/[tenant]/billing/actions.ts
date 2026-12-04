"use server"

import { redirect } from "next/navigation"

import { control, errorMessage } from "@/lib/control"
import type { FormState } from "@/lib/types"

// The payment provider's hosted pages (ADR-0110): the control plane creates the session and the
// browser goes there; no card data passes through opngw or this console.

async function hosted(
  kind: "checkout" | "portal",
  organization: string,
  tenant: string
): Promise<FormState> {
  let url: string
  try {
    const page = await control<{ url: string }>(
      `/organizations/${organization}/billing/${kind}`,
      { method: "POST", body: { return_path: `/t/${tenant}/billing` } }
    )
    url = page.url
  } catch (error) {
    return { error: errorMessage(error) }
  }
  redirect(url)
}

/** Opens the provider's page to add a payment method (organization owners and admins). */
export async function addPaymentMethod(
  organization: string,
  tenant: string,
  _state: FormState
): Promise<FormState> {
  return hosted("checkout", organization, tenant)
}

/** Opens the provider's page to manage the payment method (Mollie: a new mandate). */
export async function managePaymentMethod(
  organization: string,
  tenant: string,
  _state: FormState
): Promise<FormState> {
  return hosted("portal", organization, tenant)
}
