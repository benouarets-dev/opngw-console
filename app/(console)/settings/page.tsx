import type { Metadata } from "next"

import { LanguageSelect, ThemeSelect } from "@/components/settings/preferences"
import { ActionForm } from "@/components/page/action-form"
import { CreateDialog } from "@/components/page/create-dialog"
import { TextField } from "@/components/page/fields"
import { PageHeader } from "@/components/page/page-header"
import { SettingsRows } from "@/components/page/settings-rows"
import { UserAvatar } from "@/components/shell/user-avatar"
import { getLocale, getT } from "@/lib/i18n/server"
import { getMe } from "@/lib/session"

import { eraseAccount, exportMyData } from "./actions"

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
    </div>
  )
}
