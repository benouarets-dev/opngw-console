/**
 * What the sign-in approval page shows about requests (opngw ADR-0163 §5), from the control
 * plane's `/auth/mfa` state. Pure, so `node --test` covers it without a browser.
 */
export interface MfaRequestState {
  state: "none" | "challenge" | "enroll" | "denied"
  enrolled: boolean
  challenge: { status: "pending" | "approved" | "denied" | "expired" } | null
  /** Seconds until a new request is possible while at the rate limit, else null. */
  retry_after: number | null
}

export type RequestView =
  /** The number is shown; the app has not answered yet. */
  | { kind: "waiting" }
  /** At the rate limit: only the countdown, the button stays disabled until it ends. */
  | { kind: "retry"; seconds: number }
  /** A request can be sent: after one expired, or none was sent yet. */
  | { kind: "ask"; reason: "expired" | "none" | "first" }
  /** Nothing to request (denied, enrolling without an app, complete). */
  | { kind: "none" }

export function requestView(mfa: MfaRequestState): RequestView {
  const pending = mfa.challenge?.status === "pending"
  if (mfa.state === "challenge" && pending) return { kind: "waiting" }
  const canAsk =
    (mfa.state === "challenge" && !pending) ||
    (mfa.state === "enroll" && mfa.enrolled)
  if (!canAsk) return { kind: "none" }
  if (mfa.retry_after != null && mfa.retry_after > 0) {
    return { kind: "retry", seconds: mfa.retry_after }
  }
  if (mfa.state === "enroll") return { kind: "ask", reason: "first" }
  return { kind: "ask", reason: mfa.challenge ? "expired" : "none" }
}

/** `m:ss` of a number of seconds (never negative). */
export function countdown(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

/**
 * Whether a `User-Agent` is a phone or tablet browser, where the opngw app may sit on the same
 * device: only there the page offers same-device approval (opngw ADR-0163 addendum).
 */
export function isMobileAgent(agent: string | null | undefined): boolean {
  return /\b(iPhone|iPad|iPod|Android)\b|\bMobile\b/.test(agent ?? "")
}

/** The `sessionStorage` key that marks a challenge's link as opened once by the page itself. */
export function handoffOpenedKey(challenge: string): string {
  return `opngw.mfa.handoff.${challenge}`
}

export type HandoffApp = "app" | "authenticator"

/**
 * Which app the same-device link opens first and which one the page offers instead: the order of
 * the control plane's `apps` (most recently used first), the opngw app when it names none.
 */
export function handoffOrder(
  apps: readonly string[] | null | undefined
): [HandoffApp, HandoffApp] {
  const first: HandoffApp =
    apps?.[0] === "authenticator" ? "authenticator" : "app"
  return [first, first === "app" ? "authenticator" : "app"]
}
