// The request of the mobile app's sign-in (ADR-0078): only the app's own redirect and PKCE S256.

export const APP_REDIRECT = "opngw://auth"

export interface AppRequest {
  challenge: string
  state: string
  name: string
}

/** The validated request, or null when it is not one of the app's. */
export function appRequest(query: Record<string, unknown>): AppRequest | null {
  const text = (key: string) =>
    typeof query[key] === "string" ? (query[key] as string) : ""
  const challenge = text("code_challenge")
  const state = text("state")
  if (
    text("redirect_uri") !== APP_REDIRECT ||
    text("code_challenge_method") !== "S256" ||
    !/^[A-Za-z0-9_-]{43}$/.test(challenge) ||
    state.length === 0 ||
    state.length > 512
  ) {
    return null
  }
  const name = text("name").trim().slice(0, 100) || "opngw app"
  return { challenge, state, name }
}

/** Where the browser returns to the app. */
export function appRedirect(params: Record<string, string>): string {
  return `${APP_REDIRECT}?${new URLSearchParams(params)}`
}
