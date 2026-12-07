import type { Metadata } from "next"

import { LanguageSelect, ThemeSelect } from "@/components/settings/preferences"
import { ActionForm } from "@/components/app/action-form"
import { CreateDialog } from "@/components/app/create-dialog"
import { DangerZone } from "@/components/opngw/danger-zone"
import { DeleteOrganization } from "@/components/settings/delete-organization"
import { TextField } from "@/components/page/fields"
import { PageHeader } from "@/components/opngw/page-header"
import { SettingsRows } from "@/components/opngw/settings-rows"
import { UserAvatar } from "@/components/opngw/user-avatar"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { getMe } from "@/lib/session"
import type { DeletionBlocker, OrganizationDeletion } from "@/lib/types"

import { deleteOrganization, eraseAccount, exportMyData } from "./actions"

/** What an organization still holds, or null when it cannot be read (older API, no access). */
async function deletionBlockers(
  org: string
): Promise<DeletionBlocker[] | null> {
  try {
    const deletion = await load<OrganizationDeletion>(
      `/organizations/${encodeURIComponent(org)}/deletion`
    )
    return deletion.blockers
  } catch {
    return null
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("settings.title") }
}

/** The person's account: profile, own data (export, erasure) and preferences. */
export default async function SettingsPage() {
  const me = await getMe()
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const organizations = me.organizations
    .map((o) =>
      o.role
        ? `${o.organization.name} (${t(`roles.org.${o.role}`)})`
        : o.organization.name
    )
    .join(", ")
  const name = me.user.display_name || me.user.email
  // Only owners may delete an organization; the others do not see the danger zone.
  const owned = me.organizations
    .filter((o) => o.role === "owner")
    .map((o) => o.organization)
  const blockers = await Promise.all(owned.map((o) => deletionBlockers(o.id)))
  return (
    <div className="flex max-w-4xl flex-col gap-8">
      <PageHeader title={t("settings.title")} description={me.user.email} />
      <SettingsRows
        title={t("settings.general")}
        rows={[
          {
            label: t("common.name"),
            control: (
              <span className="flex items-center gap-2 text-muted-foreground">
                <UserAvatar
                  name={name}
                  email={me.user.email}
                  className="size-6"
                />
                {me.user.display_name}
              </span>
            ),
          },
          {
            label: t("common.email"),
            control: (
              <span className="text-muted-foreground">{me.user.email}</span>
            ),
          },
          {
            label: t("settings.organizations"),
            control: (
              <span className="text-muted-foreground">
                {organizations || "–"}
              </span>
            ),
          },
        ]}
      />
      <SettingsRows
        title={t("privacy.title")}
        description={t("privacy.hint")}
        rows={[
          {
            label: t("privacy.export"),
            description: t("privacy.exportHint"),
            control: (
              <ActionForm
                action={exportMyData}
                submit={t("privacy.download")}
                success={false}
                variant="outline"
              />
            ),
          },
          {
            label: t("privacy.erase"),
            description: t("privacy.eraseHint"),
            control: (
              <CreateDialog
                variant="destructive"
                icon={false}
                trigger={t("privacy.erase")}
                title={t("privacy.erase")}
                description={t("privacy.eraseConfirm")}
                action={eraseAccount}
                submit={t("privacy.eraseSubmit")}
              >
                <TextField
                  name="email"
                  type="email"
                  label={t("common.email")}
                  placeholder={me.user.email}
                  required
                />
              </CreateDialog>
            ),
          },
        ]}
      />
      <SettingsRows
        title={t("settings.preferences")}
        rows={[
          {
            label: t("nav.language"),
            control: <LanguageSelect locale={locale} />,
          },
          { label: t("settings.appearance"), control: <ThemeSelect /> },
        ]}
      />
      {owned.length > 0 && (
        <DangerZone
          id="danger"
          title={t("orgDelete.dangerZone")}
          rows={owned.map((o, i) => ({
            key: o.id,
            title: t("orgDelete.rowTitle", { name: o.name }),
            description: t("orgDelete.rowHint"),
            action: (
              <DeleteOrganization
                slug={o.slug}
                name={o.name}
                blockers={blockers[i]}
                action={deleteOrganization.bind(null, o.id)}
              />
            ),
          }))}
        />
      )}
    </div>
  )
}
