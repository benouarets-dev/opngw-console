"use client"

import { Code as BaseCode } from "@/components/opngw/code"
import { useI18n } from "@/lib/i18n/client"

/** @opngw/code with the copy button's name in the current language. */
export function Code(props: React.ComponentProps<typeof BaseCode>) {
  const { t } = useI18n()
  return <BaseCode copyLabel={t("common.copy")} {...props} />
}
