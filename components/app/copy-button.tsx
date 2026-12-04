"use client"

import {
  CopyButton as BaseCopyButton,
  CopyValue as BaseCopyValue,
} from "@/components/opngw/copy-button"
import { useI18n } from "@/lib/i18n/client"

/** @opngw/copy-button in the current language. */
export function CopyButton(props: React.ComponentProps<typeof BaseCopyButton>) {
  const { t } = useI18n()
  return (
    <BaseCopyButton
      label={t("common.copy")}
      copied={t("common.copied")}
      {...props}
    />
  )
}

/** @opngw/copy-button's value with a copy button, in the current language. */
export function CopyValue(props: React.ComponentProps<typeof BaseCopyValue>) {
  const { t } = useI18n()
  return (
    <BaseCopyValue
      label={t("common.copy")}
      copied={t("common.copied")}
      {...props}
    />
  )
}
