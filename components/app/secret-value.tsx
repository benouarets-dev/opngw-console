"use client"

import { SecretValue as BaseSecretValue } from "@/components/opngw/secret-value"
import { useI18n } from "@/lib/i18n/client"

/** @opngw/secret-value in the current language. */
export function SecretValue(
  props: React.ComponentProps<typeof BaseSecretValue>
) {
  const { t } = useI18n()
  return (
    <BaseSecretValue
      title={t("common.secret")}
      description={t("common.copyOnce")}
      copyLabel={t("common.copy")}
      {...props}
    />
  )
}
