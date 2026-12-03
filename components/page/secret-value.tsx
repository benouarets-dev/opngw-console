"use client"

import { KeyRoundIcon } from "lucide-react"

import { CopyButton } from "@/components/page/copy-button"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { useI18n } from "@/lib/i18n/client"

/** A secret shown once after it was created (token, key, invitation link). */
export function SecretValue({ value }: { value: string }) {
  const { t } = useI18n()
  return (
    <Alert>
      <KeyRoundIcon />
      <AlertTitle>{t("common.secret")}</AlertTitle>
      <AlertDescription className="flex flex-col gap-2">
        <span>{t("common.copyOnce")}</span>
        <span className="flex items-center gap-2 rounded-md border bg-muted/50 px-2 py-1.5">
          <code className="flex-1 font-mono text-xs break-all text-foreground">
            {value}
          </code>
          <CopyButton value={value} />
        </span>
      </AlertDescription>
    </Alert>
  )
}
