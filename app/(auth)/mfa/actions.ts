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
