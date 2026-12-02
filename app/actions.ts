"use server"

import { cookies } from "next/headers"
import { redirect } from "next/navigation"

import { clearSession, control } from "@/lib/control"
import { LOCALE_COOKIE, isLocale } from "@/lib/i18n"

export async function setLocale(formData: FormData) {
  const locale = String(formData.get("locale"))
  if (isLocale(locale)) {
    ;(await cookies()).set(LOCALE_COOKIE, locale, {
      path: "/",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365,
    })
  }
}

export async function signOut() {
  await control("/auth/logout", { method: "POST" }).catch(() => undefined)
  await clearSession()
  redirect("/login")
}

export async function signOutEverywhere() {
  await control("/auth/logout-everywhere", { method: "POST" }).catch(
    () => undefined
  )
  await clearSession()
  redirect("/login")
}
