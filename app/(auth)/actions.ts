"use server"

import { redirect } from "next/navigation"

import {
  ApiError,
  bindSso,
  control,
  controlSignIn,
  errorMessage,
} from "@/lib/control"
import type { Ceremony, FormState } from "@/lib/types"

// Passkey ceremonies: `…Start` returns the WebAuthn options for the browser, `…Finish` sends the
// browser's credential to opngw-control, which sets the session cookie that is relayed to the browser.

type Started =
  | { ok: true; ceremony: Ceremony }
  | { ok: true; redirect: string }
  | { ok: false; error: string }

async function start(path: string, body: unknown): Promise<Started> {
  try {
    return {
      ok: true,
      ceremony: await control<Ceremony>(path, { method: "POST", body }),
    }
  } catch (error) {
    return { ok: false, error: errorMessage(error) }
  }
}

async function finish(
  path: string,
  ceremonyId: string,
  credential: unknown
): Promise<FormState> {
  try {
    await controlSignIn(path, { ceremony_id: ceremonyId, credential })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  redirect("/")
}

const field = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "")

type LoginStarted =
  | ({ method: "passkey" } & Ceremony)
  | { method: "sso"; redirect: string; state: string }

/** Starts a sign-in: accounts bound to an identity provider are sent there, others use passkeys. */
export async function loginStart(formData: FormData): Promise<Started> {
  try {
    const started = await control<LoginStarted>("/auth/login/start", {
      method: "POST",
      body: {
        email: field(formData, "email"),
        stay_signed_in: formData.get("stay_signed_in") === "on",
      },
    })
    if (started.method === "sso") {
      await bindSso(started.state)
      return { ok: true, redirect: started.redirect }
    }
    return {
      ok: true,
      ceremony: {
        ceremony_id: started.ceremony_id,
        options: started.options,
      },
    }
  } catch (error) {
    return { ok: false, error: errorMessage(error) }
  }
}

export async function loginFinish(ceremonyId: string, credential: unknown) {
  return finish("/auth/login/finish", ceremonyId, credential)
}

export async function inviteStart(token: string, formData: FormData) {
  return start(`/invitations/${encodeURIComponent(token)}/start`, {
    display_name: field(formData, "display_name"),
  })
}

export async function inviteFinish(
  token: string,
  ceremonyId: string,
  credential: unknown
) {
  return finish(
    `/invitations/${encodeURIComponent(token)}/finish`,
    ceremonyId,
    credential
  )
}

export async function inviteAccept(
  token: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(`/invitations/${encodeURIComponent(token)}/accept`, {
      method: "POST",
    })
  } catch (error) {
    if (error instanceof ApiError && error.status === 401)
      redirect(`/login?next=/invite/${token}`)
    return { error: errorMessage(error) }
  }
  redirect("/")
}

export async function recoveryLogin(
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  try {
    await controlSignIn("/auth/recovery", {
      email: field(formData, "email"),
      code: field(formData, "code"),
      stay_signed_in: formData.get("stay_signed_in") === "on",
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  redirect("/settings")
}
