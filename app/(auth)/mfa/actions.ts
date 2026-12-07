"use server"

import { redirect } from "next/navigation"

import { ApiError, control } from "@/lib/control"

/** Sends a new sign-in request to the person's apps (opngw ADR-0163 §5). */
export async function requestChallenge(next: string | null) {
  let error: string | null = null
  try {
    await control("/auth/mfa/challenge", { method: "POST" })
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) redirect("/login")
    error = e instanceof ApiError ? e.code : "error"
  }
  const query = new URLSearchParams()
  if (next) query.set("next", next)
  if (error) query.set("error", error)
  const suffix = query.toString()
  redirect(suffix ? `/mfa?${suffix}` : "/mfa")
}

/** The same-device links of a waiting challenge (opngw ADR-0163 addendum "Same-device approval"). */
export interface HandoffLinks {
  /** `opngw://approve?…` for the opngw app. */
  app: string
  /** `opngw-auth://approve?…` for Authenticator. */
  authenticator: string
}

/**
 * A fresh one-time handoff link for the session's pending challenge; each call replaces the
 * previous code. `null` once the challenge is no longer pending.
 */
export async function handoffLinks(
  challenge: string
): Promise<HandoffLinks | null> {
  if (!/^[0-9a-f-]{36}$/i.test(challenge)) return null
  try {
    const answer = await control<{ url: string; app_url: string }>(
      `/auth/mfa/challenges/${challenge}/handoff`,
      { method: "POST" }
    )
    return { app: answer.app_url, authenticator: answer.url }
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) redirect("/login")
    return null
  }
}
