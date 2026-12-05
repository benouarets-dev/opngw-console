import "server-only"

import { cookies } from "next/headers"

import type { EmailOnboarding } from "@/lib/types"

// What an onboarding call did that a later GET no longer returns (opngw ADR-0133): automatic
// DNS's changes and errors, and the steps as the call saw them (a routing that could not be
// turned on). The Server Action keeps them for a few minutes in a cookie, the wizard's next page
// shows them; GET stays the source of everything else.

const COOKIE = "opngw_email_onboarding"
const LIMIT = 3500

export type OnboardingFlash = Pick<EmailOnboarding, "domain" | "steps"> &
  Pick<EmailOnboarding["dns"], "changes" | "errors">

/** Keeps what a POST answered for the wizard's next page; drops details to stay in a cookie. */
export async function keepFlash(tenant: string, result: EmailOnboarding) {
  let flash: OnboardingFlash = {
    domain: result.domain,
    steps: result.steps,
    changes: result.dns.changes,
    errors: result.dns.errors,
  }
  if (JSON.stringify(flash).length > LIMIT) {
    flash = {
      ...flash,
      changes: flash.changes.map(({ detail: _, ...change }) => change),
    }
  }
  if (JSON.stringify(flash).length > LIMIT) {
    flash = {
      ...flash,
      steps: flash.steps.map(({ detail: _, ...step }) => step),
    }
  }
  if (JSON.stringify(flash).length > LIMIT) flash = { ...flash, changes: [] }
  ;(await cookies()).set(COOKIE, JSON.stringify(flash), {
    path: `/t/${tenant}/email`,
    httpOnly: true,
    sameSite: "lax",
    maxAge: 300,
  })
}

/** The last call's outcome for `domain`, if there is one. */
export async function readFlash(
  domain: string
): Promise<OnboardingFlash | null> {
  const raw = (await cookies()).get(COOKIE)?.value
  if (!raw) return null
  try {
    const flash = JSON.parse(raw) as OnboardingFlash
    return flash.domain === domain ? flash : null
  } catch {
    return null
  }
}
