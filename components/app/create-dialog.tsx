"use client"

import { useActionFormLabels } from "@/components/app/action-form"
import { CreateDialog as BaseCreateDialog } from "@/components/opngw/create-dialog"

/** @opngw/create-dialog with the texts of this app. */
export function CreateDialog(
  props: React.ComponentProps<typeof BaseCreateDialog>
) {
  const labels = useActionFormLabels()
  return <BaseCreateDialog {...props} labels={{ ...labels, ...props.labels }} />
}
