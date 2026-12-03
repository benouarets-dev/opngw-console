import { LockIcon, LockOpenIcon, UserIcon } from "lucide-react"

import { ActionForm } from "@/components/page/action-form"
import { NameCell } from "@/components/page/name-cell"
import { PagedTable } from "@/components/page/paged-table"
import { SectionCard } from "@/components/page/section-card"
import { Badge } from "@/components/ui/badge"
import { bindAll, bindUser, unbindUser } from "@/lib/sso-actions"
import { getT } from "@/lib/i18n/server"
import type { IdentityProvider, User } from "@/lib/types"

/** Accounts with their binding to `idp`: enforce per account or for all, release again. */
export async function SsoMembers({
  base,
  idp,
  users,
  page,
}: {
  base: string
  idp: IdentityProvider
  users: User[]
  /** `?accounts=` of the address. */
  page: string | undefined
}) {
  const t = await getT()
  return (
    <SectionCard
      title={t("sso.members")}
      description={t("sso.membersHint")}
      flush
      action={
        <div>
          <ActionForm
            action={bindAll.bind(null, base)}
            submit={t("sso.enforceAll")}
            confirm={t("sso.enforceAllConfirm")}
            variant="outline"
            size="sm"
          />
        </div>
      }
    >
      <PagedTable
        bare
        page={page}
        name="accounts"
        id="sso-members"
        columns={[
          { id: "name", header: t("common.name"), sortable: true },
          { id: "signIn", header: t("sso.signIn") },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={t("common.empty")}
        emptyIcon={UserIcon}
        rows={users.map((u) => {
          const status = u.super_admin ? (
            <Badge variant="outline">{t("sso.neverForced")}</Badge>
          ) : u.sso_idp_id === idp.id ? (
            <Badge>{t("sso.forced")}</Badge>
          ) : u.sso_idp_id ? (
            <Badge variant="destructive">{t("sso.otherIdp")}</Badge>
          ) : (
            <Badge variant="secondary">{t("sso.passkey")}</Badge>
          )
          const action = u.super_admin ? null : u.sso_idp_id === idp.id ? (
            <ActionForm
              action={unbindUser.bind(null, base, u.id)}
              submit={t("sso.release")}
              icon={<LockOpenIcon />}
            />
          ) : u.sso_idp_id ? null : (
            <ActionForm
              action={bindUser.bind(null, base, u.id)}
              submit={t("sso.enforce")}
              icon={<LockIcon />}
            />
          )
          return {
            id: u.id,
            sortValues: { name: u.display_name },
            cells: {
              name: (
                <NameCell icon={UserIcon} description={u.email}>
                  {u.display_name}
                </NameCell>
              ),
              signIn: status,
              actions: action,
            },
          }
        })}
      />
    </SectionCard>
  )
}
