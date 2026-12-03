"use client"

import { KeyRoundIcon } from "lucide-react"

import { Code } from "@/components/page/code"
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
        <Code value={value} size="sm" wrap className="text-foreground" />
      </AlertDescription>
    </Alert>
  )
}
