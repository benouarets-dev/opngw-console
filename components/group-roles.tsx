import { ArrowUpIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/action-form"
import { DataTable } from "@/components/data-table"
import { SettingsSection } from "@/components/settings-list"
import { getT } from "@/lib/i18n/server"
import { moveGroupRoleUp, removeGroupRole } from "@/lib/sso-actions"
import type { GroupRole } from "@/lib/types"

/** Group → role mapping of the tenant's identity provider; the first match decides. */
export async function GroupRoles({
  base,
  roles,
}: {
  base: string
  roles: GroupRole[]
}) {
  const t = await getT()
  return (
    <SettingsSection title={t("groups.title")} description={t("groups.hint")}>
      <DataTable
        columns={[t("groups.group"), t("settings.tenantRole"), ""]}
        empty={t("groups.empty")}
        rows={roles.map(({ group, role }, i) => [
          <code key="g" className="break-all">
            {group}
          </code>,
          t(`roles.tenant.${role}`),
          <div key="x" className="flex justify-end gap-1">
            {i > 0 && (
              <ActionForm
                action={moveGroupRoleUp.bind(null, base, group)}
                submit={t("groups.up")}
                icon={<ArrowUpIcon />}
              />
            )}
            <ActionForm
              action={removeGroupRole.bind(null, base, group)}
              submit={t("common.delete")}
              confirm={t("groups.removeConfirm")}
              icon={<Trash2Icon />}
            />
          </div>,
        ])}
      />
    </SettingsSection>
  )
}
