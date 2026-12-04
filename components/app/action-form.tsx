"use client"

import {
  ActionForm as BaseActionForm,
  type ActionFormLabels,
} from "@/components/opngw/action-form"
import { useI18n } from "@/lib/i18n/client"

export type { Action, FormState } from "@/components/opngw/action-form"
export { SubmitButton } from "@/components/opngw/action-form"

/** The action form's texts in the current language. */
export function useActionFormLabels(): ActionFormLabels {
  const { t } = useI18n()
  return {
    confirmTitle: t("common.confirmTitle"),
    cancel: t("common.cancel"),
    saved: t("common.saved"),
    secretTitle: t("common.secret"),
    secretDescription: t("common.copyOnce"),
    downloadOnce: t("common.downloadOnce"),
    copy: t("common.copy"),
  }
}

/** @opngw/action-form with the texts of this app. */
export function ActionForm(props: React.ComponentProps<typeof BaseActionForm>) {
  const labels = useActionFormLabels()
  return <BaseActionForm {...props} labels={{ ...labels, ...props.labels }} />
}
