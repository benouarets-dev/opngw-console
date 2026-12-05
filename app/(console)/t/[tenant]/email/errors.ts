import "server-only"

import { ApiError, errorMessage } from "@/lib/control"
import type { MessageKey } from "@/lib/i18n"
import { getT } from "@/lib/i18n/server"

// Errors of the email sending API in the console's language (opngw ADR-0117 §3, §6): Cloudflare's
// machine-readable messages and the suppression code words map to texts; opngw's `detail` (the
// concrete reason, in English) follows in brackets.

const MESSAGES: Record<string, MessageKey> = {
  "email.sending.error.invalid_request_schema": "email.error.invalidRequest",
  "email.sending.error.email.too_big": "email.error.tooBig",
  "email.sending.error.email.invalid": "email.error.invalidMessage",
  "email.sending.error.email.recipient_suppressed":
    "email.error.recipientSuppressed",
  "email.sending.error.authentication.unauthorized": "email.error.unauthorized",
  "email.sending.error.authentication.forbidden": "email.error.forbidden",
  "email.sending.error.authentication.not_entitled": "email.error.notEntitled",
  "email.sending.error.email.sending_disabled": "email.error.sendingDisabled",
  "email.sending.error.email.sender_not_configured":
    "email.error.senderNotConfigured",
  "email.sending.error.email.sending_not_ready": "email.error.sendingNotReady",
  "email.sending.error.not_found": "email.error.notFound",
  "email.sending.error.throttled": "email.error.throttled",
  "email.sending.error.internal_server": "email.error.internal",
  invalid_scope_value: "email.error.invalidScopeValue",
  scope_value_requires_type: "email.error.scopeValueRequiresType",
  scope_immutable: "email.error.scopeImmutable",
}

/** Numeric codes for answers whose message is not one of the known words. */
const CODES: Record<number, MessageKey> = {
  10000: "email.error.notFound",
  10001: "email.error.invalidRequest",
  10002: "email.error.internal",
  10004: "email.error.throttled",
  10101: "email.error.unauthorized",
  10102: "email.error.forbidden",
  10105: "email.error.notEntitled",
  10200: "email.error.tooBig",
  10202: "email.error.invalidMessage",
  10203: "email.error.sendingDisabled",
  10204: "email.error.senderNotConfigured",
  10205: "email.error.recipientSuppressed",
  10206: "email.error.sendingNotReady",
}

/** Whether the answer says the installation has no `[email]` (503, or Cloudflare's 10105). */
export function notEntitled(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.status === 503 ||
      error.code === "email.sending.error.authentication.not_entitled")
  )
}

/** The message of an email API error for a form: translated, with opngw's detail. */
export async function emailErrorMessage(error: unknown): Promise<string> {
  if (!(error instanceof ApiError)) return errorMessage(error)
  const key =
    MESSAGES[error.code] ??
    (error.numeric !== undefined ? CODES[error.numeric] : undefined)
  if (!key) return error.detail ?? error.message
  const t = await getT()
  const text = t(key)
  return error.detail
    ? t("email.error.withDetail", { message: text, detail: error.detail })
    : text
}
