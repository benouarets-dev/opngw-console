import { SlidersHorizontalIcon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/action-form"
import { CreateDialog } from "@/components/create-dialog"
import { TextField } from "@/components/field"
import { LanguageSelect, ThemeSelect } from "@/components/preferences"
import { PageHeader } from "@/components/page-header"
import {
  SettingsCard,
  SettingsRow,
  SettingsSection,
} from "@/components/settings-list"
import { getLocale, getT } from "@/lib/i18n/server"
import { getMe } from "@/lib/session"

import { eraseAccount, exportMyData } from "./actions"

export const metadata: Metadata = { title: "Settings" }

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
  return (
    <>
      <PageHeader
        icon={SlidersHorizontalIcon}
        title={t("settings.title")}
        description={me.user.email}
      />
      <div className="flex w-full max-w-4xl flex-col gap-8">
        <SettingsSection title={t("settings.general")}>
          <SettingsCard>
            <SettingsRow label={t("common.name")}>
              <span className="text-muted-foreground">
                {me.user.display_name}
              </span>
            </SettingsRow>
            <SettingsRow label={t("common.email")}>
              <span className="text-muted-foreground">{me.user.email}</span>
            </SettingsRow>
            <SettingsRow label={t("settings.organizations")}>
              <span className="text-muted-foreground">
                {organizations || "–"}
              </span>
            </SettingsRow>
          </SettingsCard>
        </SettingsSection>
        <SettingsSection
          title={t("privacy.title")}
          description={t("privacy.hint")}
        >
          <SettingsCard>
            <SettingsRow
              label={t("privacy.export")}
              description={t("privacy.exportHint")}
            >
              <ActionForm
                action={exportMyData}
                submit={t("privacy.download")}
                success={false}
                variant="outline"
              />
            </SettingsRow>
            <SettingsRow
              label={t("privacy.erase")}
              description={t("privacy.eraseHint")}
            >
              <CreateDialog
                compact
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
            </SettingsRow>
          </SettingsCard>
        </SettingsSection>
        <SettingsSection title={t("settings.preferences")}>
          <SettingsCard>
            <SettingsRow label={t("nav.language")}>
              <LanguageSelect locale={locale} />
            </SettingsRow>
            <SettingsRow label={t("settings.appearance")}>
              <ThemeSelect />
            </SettingsRow>
          </SettingsCard>
        </SettingsSection>
      </div>
    </>
  )
}
