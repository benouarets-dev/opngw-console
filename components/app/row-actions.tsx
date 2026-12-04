"use client"

import Link from "next/link"

import { useActionFormLabels } from "@/components/app/action-form"
import { RowActions as BaseRowActions } from "@/components/opngw/row-actions"
import { useI18n } from "@/lib/i18n/client"

export type { RowAction } from "@/components/opngw/row-actions"

/** @opngw/row-actions with Next.js links and the texts of this app. */
export function RowActions(props: React.ComponentProps<typeof BaseRowActions>) {
  const { t } = useI18n()
  const labels = useActionFormLabels()
  return (
    <BaseRowActions
      label={t("common.actions")}
      linkAs={Link}
      {...props}
      labels={{ ...labels, ...props.labels }}
    />
  )
}
