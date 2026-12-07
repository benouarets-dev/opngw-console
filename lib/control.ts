import "server-only"

import { cookies, headers as requestHeaders } from "next/headers"
import { redirect } from "next/navigation"

import { getT } from "@/lib/i18n/server"

// Server-side client of the opngw management API. Only the console server talks to opngw-control;
// it forwards the user's session cookie and identifies itself with the console origin (ADR-0009).

export const CONTROL_URL =
  process.env.OPNGW_CONTROL_URL ?? "http://127.0.0.1:8080"
const API_VERSION = "1"
export const PUBLIC_ORIGIN =
  process.env.OPNGW_PUBLIC_ORIGIN ?? "http://localhost:3000"
export const SESSION_COOKIE = "__Host-opngw_session"
/** Name of the session cookie in the browser. `__Host-` requires `Secure`, which Safari refuses on
 * http://localhost; plain HTTP is only allowed for localhost (development, ADR-0009), so the console
 * falls back to a non-prefixed, non-Secure cookie there. Toward the control plane the name stays
 * `SESSION_COOKIE`. */
// The platform console uses `opngw_platform_session`; both consoles may run on one host (cookies
// are not separated by port), so the names differ.
const BROWSER_COOKIE_BASE = "opngw_session"
const BROWSER_COOKIE = PUBLIC_ORIGIN.startsWith("https://")
  ? `__Host-${BROWSER_COOKIE_BASE}`
  : BROWSER_COOKIE_BASE

/**
 * Error answer of the management API: `{"error": code, "message": text}`, or Cloudflare's
 * envelope on the email sending API (opngw ADR-0117 §3), where `code` is the first error's
 * machine-readable message (`email.sending.error.…`, `invalid_scope_value`), `numeric` its
 * numeric code and `detail` opngw's human reason.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly numeric?: number,
    readonly detail?: string,
    /** Machine-readable details of the error, e.g. the blockers of `organization_not_empty`. */
    readonly diagnostics?: Record<string, unknown>
  ) {
    super(message)
  }
}

interface Options {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"
  body?: unknown
  /** Forward the browser's `User-Agent` and `X-Forwarded-For` (sign-ins: the app shows them). */
  client?: boolean
}

function apiUrl(path: string): string {
  const separator = path.includes("?") ? "&" : "?"
  return `${CONTROL_URL}/api${path}${separator}api-version=${API_VERSION}`
}

async function request(path: string, options: Options): Promise<Response> {
  const session = (await cookies()).get(BROWSER_COOKIE)?.value
  const headers: Record<string, string> = {
    origin: PUBLIC_ORIGIN,
    accept: "application/json",
  }
  if (session) headers.cookie = `${SESSION_COOKIE}=${session}`
  if (options.body !== undefined) headers["content-type"] = "application/json"
  if (options.client) {
    const incoming = await requestHeaders()
    for (const name of ["user-agent", "x-forwarded-for"]) {
      const value = incoming.get(name)
      if (value) headers[name] = value
    }
  }
  return fetch(apiUrl(path), {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    cache: "no-store",
  })
}

/**
 * The message of an error answer in the console's language where the console knows the code:
 * `reserved_domain` (opngw ADR-0113) names the host and the reserved domain it falls under.
 */
async function localized(code: string, message: string): Promise<string> {
  if (code === "reserved_domain") {
    const match = /^(\S+) is reserved: (\S+) belongs/.exec(message)
    if (match) {
      const t = await getT()
      return t("errors.reservedDomain", { host: match[1], suffix: match[2] })
    }
  }
  return message
}

async function parse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const first = Array.isArray(data?.errors) ? data.errors[0] : undefined
    if (first) {
      const word = String(first.message ?? first.code ?? "error")
      throw new ApiError(
        response.status,
        word,
        first.detail || word,
        typeof first.code === "number" ? first.code : undefined,
        first.detail || undefined
      )
    }
    const code: string = data?.error ?? "error"
    throw new ApiError(
      response.status,
      code,
      await localized(code, data?.message ?? response.statusText),
      undefined,
      undefined,
      data?.diagnostics && typeof data.diagnostics === "object"
        ? data.diagnostics
        : undefined
    )
  }
  return data as T
}

/** Calls the management API as the signed-in user. */
export async function control<T>(
  path: string,
  options: Options = {}
): Promise<T> {
  return parse<T>(await request(path, options))
}

/**
 * A caller of the management API bound to the signed-in user's session as it is now, for work
 * that outlives the request scope, such as a stream that polls (cookies() is gone by then).
 */
export async function controlAs(): Promise<<T>(path: string) => Promise<T>> {
  const session = (await cookies()).get(BROWSER_COOKIE)?.value
  const headers: Record<string, string> = {
    origin: PUBLIC_ORIGIN,
    accept: "application/json",
  }
  if (session) headers.cookie = `${SESSION_COOKIE}=${session}`
  return async <T>(path: string) =>
    parse<T>(await fetch(apiUrl(path), { headers, cache: "no-store" }))
}

/**
 * Opens a WebSocket to the management API as the signed-in user (Node's WebSocket accepts headers:
 * the session cookie and the console origin, which the API requires for upgrades).
 */
export async function controlSocket(path: string): Promise<WebSocket> {
  const session = (await cookies()).get(BROWSER_COOKIE)?.value
  const url = apiUrl(path).replace(/^http/, "ws")
  const headers: Record<string, string> = { origin: PUBLIC_ORIGIN }
  if (session) headers.cookie = `${SESSION_COOKIE}=${session}`
  // `headers` is an undici extension of the WebSocket constructor (not in the DOM typings).
  return new WebSocket(url, { headers } as unknown as string[])
}

/**
 * A raw request to the management API as the signed-in user, for bodies and answers that are
 * streamed (tenant archives); the caller reads the status.
 */
/**
 * Whether a request to a route handler comes from the console's own pages. Browsers send
 * `Sec-Fetch-Site`; `Origin` is `null` on form posts under the console's `no-referrer` policy, so
 * it only counts when present.
 */
export function fromConsole(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site")
  if (site !== null) return site === "same-origin"
  return request.headers.get("origin") === PUBLIC_ORIGIN
}

export async function controlFetch(
  path: string,
  init: {
    method: string
    headers?: Record<string, string>
    body?: BodyInit | null
  }
): Promise<Response> {
  const session = (await cookies()).get(BROWSER_COOKIE)?.value
  const headers: Record<string, string> = {
    ...init.headers,
    origin: PUBLIC_ORIGIN,
  }
  if (session) headers.cookie = `${SESSION_COOKIE}=${session}`
  return fetch(apiUrl(path), {
    method: init.method,
    headers,
    body: init.body,
    cache: "no-store",
    // A streamed request body needs half-duplex mode (Node's fetch).
    ...(init.body instanceof ReadableStream ? { duplex: "half" } : {}),
  } as RequestInit)
}

/** Uploads bytes (a picture) as the signed-in user. */
export async function controlUpload(
  path: string,
  body: ArrayBuffer
): Promise<void> {
  const session = (await cookies()).get(BROWSER_COOKIE)?.value
  const headers: Record<string, string> = {
    origin: PUBLIC_ORIGIN,
    "content-type": "application/octet-stream",
  }
  if (session) headers.cookie = `${SESSION_COOKIE}=${session}`
  await parse(
    await fetch(apiUrl(path), {
      method: "PUT",
      headers,
      body,
      cache: "no-store",
    })
  )
}

/** Fetches a text answer (e.g. a JSON Lines export) as the signed-in user. */
export async function controlText(path: string): Promise<string> {
  const response = await request(path, {})
  if (!response.ok) return parse<string>(response)
  return response.text()
}

/** Like {@link control} for pages: an expired session leads to the sign-in page. */
export async function load<T>(path: string): Promise<T> {
  try {
    return await control<T>(path)
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/login")
    if (error instanceof ApiError && error.code === "mfa_required")
      redirect("/mfa")
    throw error
  }
}

/** Answer of a sign-in: `mfa` is set while the session waits for the app (opngw ADR-0163 §5). */
export interface SignedIn {
  mfa?: "challenge" | "enroll"
}

/** Calls an endpoint that starts a session and relays its cookie to the browser (Server Actions only). */
export async function controlSignIn<T>(
  path: string,
  body: unknown
): Promise<T> {
  const response = await request(path, { method: "POST", body, client: true })
  const data = await parse<T>(response)
  const header = response.headers
    .getSetCookie()
    .find((c) => c.startsWith(`${SESSION_COOKIE}=`))
  const value = header?.split(";")[0].slice(SESSION_COOKIE.length + 1)
  const maxAge = Number(/Max-Age=(\d+)/i.exec(header ?? "")?.[1] ?? 0)
  if (value) {
    ;(await cookies()).set(BROWSER_COOKIE, value, {
      httpOnly: true,
      secure: BROWSER_COOKIE.startsWith("__Host-"),
      sameSite: "strict",
      path: "/",
      maxAge,
    })
  }
  return data
}

// The browser that started an SSO sign-in keeps its `state`; only that browser can finish it
// (login CSRF: someone's own callback link would otherwise sign another person in to their
// account). The identity provider returns cross-site, as a POST for SAML: `SameSite=None`.
const SSO_COOKIE = PUBLIC_ORIGIN.startsWith("https://")
  ? "__Host-opngw_sso"
  : "opngw_sso"

/** Keeps the `state` of a started SSO sign-in in the browser (10 minutes). */
export async function bindSso(state: string) {
  ;(await cookies()).set(SSO_COOKIE, state, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    path: "/",
    maxAge: 600,
  })
}

/** The `state` this browser started an SSO sign-in with (single use). */
export async function takeSsoBinding(): Promise<string> {
  const jar = await cookies()
  const state = jar.get(SSO_COOKIE)?.value ?? ""
  jar.delete(SSO_COOKIE)
  return state
}

/** Removes the session cookie (after sign-out). */
export async function clearSession() {
  ;(await cookies()).delete(BROWSER_COOKIE)
}

/** Maps an error of a Server Action to a message for the form. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  return "The request failed. Please try again."
}

/** What routes can accept OAuth tokens of: token issuers and user directories. */
export async function loadIssuers(
  tenant: string
): Promise<{ id: string; name: string }[]> {
  const [directories, realms] = await Promise.all([
    load<{ id: string; name: string }[]>(`/tenants/${tenant}/directories`),
    load<{ id: string; name: string }[]>(`/tenants/${tenant}/realms`),
  ])
  return [...directories, ...realms].map(({ id, name }) => ({ id, name }))
}
