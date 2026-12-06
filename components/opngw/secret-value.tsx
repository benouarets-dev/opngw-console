"use client"

import { EyeIcon, EyeOffIcon, KeyRoundIcon } from "lucide-react"
import * as React from "react"

import { Code } from "@/components/opngw/code"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

export interface SecretValueLabels {
  title: string
  description: string
  /** Accessible name of the copy button. */
  copy: string
  /** Announced after copying. */
  copied: string
  show: string
  hide: string
}

export const SECRET_VALUE_LABELS: SecretValueLabels = {
  title: "Secret value",
  description: "Copy it now – it is shown only once.",
  copy: "Copy secret",
  copied: "Secret copied",
  show: "Show secret",
  hide: "Hide secret",
}

/**
 * A secret shown once after it was created (token, key, invitation link): an alert with the value
 * in a wrapping code block and a copy button that announces "Copied". `masked` hides the value
 * behind dots until the reveal button is pressed (copying works either way).
 */
export function SecretValue({
  value,
  title,
  description,
  copyLabel,
  masked = false,
  labels: custom,
  className,
}: {
  /** The secret; copied as is. */
  value: string
  /** Defaults to `labels.title`. */
  title?: React.ReactNode
  /** Defaults to `labels.description`. */
  description?: React.ReactNode
  /** @deprecated Use `labels.copy`. */
  copyLabel?: string
  /** Hide the value behind dots until it is revealed. */
  masked?: boolean
  /** Texts; see `SECRET_VALUE_LABELS`. */
  labels?: Partial<SecretValueLabels>
  className?: string
}) {
  const labels = {
    ...SECRET_VALUE_LABELS,
    ...(copyLabel ? { copy: copyLabel } : null),
    ...custom,
  }
  const [shown, setShown] = React.useState(!masked)
  return (
    <Alert data-slot="secret-value" className={className}>
      <KeyRoundIcon />
      <AlertTitle className="min-w-0">{title ?? labels.title}</AlertTitle>
      <AlertDescription className="flex min-w-0 flex-col gap-2">
        <span>{description ?? labels.description}</span>
        <div className="flex items-start gap-1">
          <Code
            value={value}
            display={shown ? undefined : "•".repeat(Math.min(value.length, 32))}
            size="sm"
            wrap
            labels={{ copy: labels.copy, copied: labels.copied }}
            className="min-w-0 flex-1 text-foreground"
          />
          {masked && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={shown ? labels.hide : labels.show}
              aria-pressed={shown}
              onClick={() => setShown((s) => !s)}
            >
              {shown ? <EyeOffIcon /> : <EyeIcon />}
            </Button>
          )}
        </div>
      </AlertDescription>
    </Alert>
  )
}
