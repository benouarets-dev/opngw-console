import { LockIcon, LockOpenIcon } from "lucide-react"

import { ActionForm } from "@/components/action-form"
import { PagedTable } from "@/components/paged-table"
import { SettingsPanel, SettingsSection } from "@/components/settings-list"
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
    <SettingsSection
      title={t("sso.members")}
      description={t("sso.membersHint")}
      action={
        <SettingsPanel>
          <ActionForm
            action={bindAll.bind(null, base)}
            submit={t("sso.enforceAll")}
            confirm={t("sso.enforceAllConfirm")}
            variant="outline"
            size="sm"
          />
        </SettingsPanel>
      }
    >
      <PagedTable
        paged={{ page, name: "accounts" }}
        columns={[t("common.name"), t("common.email"), t("sso.signIn"), ""]}
        empty="–"
        rows={users.map((u) => {
          const status = u.super_admin ? (
            <Badge key="s" variant="outline">
              {t("sso.neverForced")}
            </Badge>
          ) : u.sso_idp_id === idp.id ? (
            <Badge key="s">{t("sso.forced")}</Badge>
          ) : u.sso_idp_id ? (
            <Badge key="s" variant="destructive">
              {t("sso.otherIdp")}
            </Badge>
          ) : (
            <Badge key="s" variant="secondary">
              {t("sso.passkey")}
            </Badge>
          )
          const action = u.super_admin ? null : u.sso_idp_id === idp.id ? (
            <ActionForm
              key="a"
              action={unbindUser.bind(null, base, u.id)}
              submit={t("sso.release")}
              icon={<LockOpenIcon />}
            />
          ) : u.sso_idp_id ? null : (
            <ActionForm
              key="a"
              action={bindUser.bind(null, base, u.id)}
              submit={t("sso.enforce")}
              icon={<LockIcon />}
            />
          )
          return [
            <span key="n" className="font-medium">
              {u.display_name}
            </span>,
            u.email,
            status,
            action,
          ]
        })}
      />
    </SettingsSection>
  )
}
