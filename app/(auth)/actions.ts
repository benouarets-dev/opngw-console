"use server"

import { redirect } from "next/navigation"

import {
  ApiError,
  bindSso,
  control,
  controlSignIn,
  errorMessage,
  type SignedIn,
} from "@/lib/control"
import { rememberNext, safeNext } from "@/lib/next"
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
  credential: unknown,
  next: string | null = null
): Promise<FormState> {
  let signedIn: SignedIn
  try {
    signedIn = await controlSignIn<SignedIn>(path, {
      ceremony_id: ceremonyId,
      credential,
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  redirect(afterSignIn(signedIn, next ?? "/"))
}

/** Where a sign-in continues: the app approval page while the session waits for it. */
function afterSignIn(signedIn: SignedIn, next: string): string {
  if (!signedIn?.mfa) return next
  return next === "/" ? "/mfa" : `/mfa?next=${encodeURIComponent(next)}`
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
      await rememberNext(safeNext(formData.get("next")))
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

/** Finishes a passkey sign-in and continues at `next` (a path of this console) or the home page. */
export async function loginFinish(
  next: string | null,
  ceremonyId: string,
  credential: unknown
) {
  return finish("/auth/login/finish", ceremonyId, credential, safeNext(next))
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
  let signedIn: SignedIn
  try {
    signedIn = await controlSignIn<SignedIn>("/auth/recovery", {
      email: field(formData, "email"),
      code: field(formData, "code"),
      stay_signed_in: formData.get("stay_signed_in") === "on",
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  redirect(afterSignIn(signedIn, "/settings"))
}
