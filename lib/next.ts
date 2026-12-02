import "server-only"

import { cookies } from "next/headers"

// Where to continue after signing in (e.g. the mobile app's /app/authorize page, ADR-0078). Only
// relative paths of this console are accepted, never another origin.

const NEXT_COOKIE = "opngw_next"

/** `value` if it is a path of this console, else null. */
export function safeNext(value: unknown): string | null {
  if (typeof value !== "string") return null
  if (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.startsWith("/\\")
  )
    return null
  if (value.length > 2048 || /[\u0000-\u001f]/.test(value)) return null
  return value
}

/** Remembers `next` across a sign-in through an identity provider (10 minutes). */
export async function rememberNext(next: string | null) {
  if (!next) return
  ;(await cookies()).set(NEXT_COOKIE, next, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  })
}

/** The remembered `next` (single use). */
export async function takeNext(): Promise<string | null> {
  const jar = await cookies()
  const next = safeNext(jar.get(NEXT_COOKIE)?.value)
  jar.delete(NEXT_COOKIE)
  return next
}
