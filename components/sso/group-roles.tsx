import { UsersIcon } from "lucide-react"

import { DataTable } from "@/components/page/data-table"
import { NameCell } from "@/components/page/name-cell"
import { RowActions } from "@/components/page/row-actions"
import { SectionCard } from "@/components/page/section-card"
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
    <SectionCard title={t("groups.title")} description={t("groups.hint")} flush>
      <DataTable
        bare
        id="sso-group-roles"
        // The order decides (first match), so the headers do not sort.
        columns={[
          { id: "group", header: t("groups.group") },
          { id: "role", header: t("settings.tenantRole") },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={t("groups.empty")}
        emptyIcon={UsersIcon}
        rows={roles.map(({ group, role }, i) => ({
          id: group,
          cells: {
            group: <NameCell icon={UsersIcon}>{group}</NameCell>,
            role: t(`roles.tenant.${role}`),
            actions: (
              <RowActions
                label={group}
                actions={[
                  ...(i > 0
                    ? [
                        {
                          label: t("groups.up"),
                          action: moveGroupRoleUp.bind(null, base, group),
                        },
                      ]
                    : []),
                  {
                    label: t("common.delete"),
                    action: removeGroupRole.bind(null, base, group),
                    confirm: t("groups.removeConfirm"),
                    destructive: true,
                  },
                ]}
              />
            ),
          },
        }))}
      />
    </SectionCard>
  )
}
