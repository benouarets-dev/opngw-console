import "server-only"

import { cookies, headers } from "next/headers"

import { LOCALE_COOKIE, MESSAGES, isLocale, translator, type Locale } from "."

/** Locale from the cookie, else from `Accept-Language`, else English. */
export async function getLocale(): Promise<Locale> {
  const cookie = (await cookies()).get(LOCALE_COOKIE)?.value
  if (isLocale(cookie)) return cookie
  const accepted = (await headers()).get("accept-language") ?? ""
  return /^de\b/i.test(accepted.trim()) ? "de" : "en"
}

/** Translate function for Server Components and Server Actions. */
export async function getT() {
  return translator(MESSAGES[await getLocale()])
}
