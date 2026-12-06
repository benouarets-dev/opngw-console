"use client"

import { useActionFormLabels } from "@/components/app/action-form"
import { DeviceApproval as BaseDeviceApproval } from "@/components/opngw/device-approval"

/** @opngw/device-approval with the action form texts of this app. */
export function DeviceApproval(
  props: React.ComponentProps<typeof BaseDeviceApproval>
) {
  const formLabels = useActionFormLabels()
  return (
    <BaseDeviceApproval
      {...props}
      formLabels={{ ...formLabels, ...props.formLabels }}
    />
  )
}
