import { LockIcon, Trash2Icon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/action-form"
import { DataTable } from "@/components/data-table"
import { TextField } from "@/components/field"
import {
  SettingsCard,
  SettingsRow,
  SettingsSection,
} from "@/components/settings-list"
import { PasskeyForm } from "@/components/passkey-form"
import { PageHeader } from "@/components/page-header"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { getMe } from "@/lib/session"

import {
  generateRecoveryCodes,
  passkeyFinish,
  passkeyStart,
  removePasskey,
} from "../actions"

export const metadata: Metadata = { title: "Settings" }

interface PasskeyInfo {
  id: string
  name: string
  created_at: string
  last_used_at: string | null
}

export default async function SecuritySettings() {
  const me = await getMe()
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const [passkeys, recovery] = await Promise.all([
    load<PasskeyInfo[]>("/me/passkeys"),
    load<{ remaining: number }>("/me/recovery-codes"),
  ])
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  return (
    <>
      <PageHeader
        icon={LockIcon}
        title={t("settings.security")}
        description={me.user.email}
      />
      <div className="flex w-full max-w-4xl flex-col gap-8">
        <SettingsSection title={t("settings.passkeys")}>
          <DataTable
            columns={[t("settings.passkeyName"), t("settings.lastUsed"), ""]}
            empty="–"
            rows={passkeys.map((p) => [
              p.name,
              p.last_used_at
                ? date.format(new Date(p.last_used_at))
                : t("common.never"),
              passkeys.length > 1 ? (
                <ActionForm
                  key="d"
                  action={removePasskey.bind(null, p.id)}
                  submit={t("common.delete")}
                  icon={<Trash2Icon />}
                />
              ) : null,
            ])}
          />
          <SettingsCard>
            <SettingsRow label={t("settings.addPasskey")}>
              <div className="w-full sm:w-72">
                <PasskeyForm
                  mode="create"
                  start={passkeyStart}
                  finish={passkeyFinish}
                  submit={t("settings.addPasskey")}
                >
                  <TextField
                    name="name"
                    label={t("settings.passkeyName")}
                    required
                    maxLength={100}
                    placeholder="MacBook"
                  />
                </PasskeyForm>
              </div>
            </SettingsRow>
          </SettingsCard>
        </SettingsSection>

        <SettingsSection title={t("recovery.title")}>
          <SettingsCard>
            <SettingsRow
              label={t("recovery.remaining", { count: recovery.remaining })}
              description={t("recovery.hint")}
            >
              <ActionForm
                action={generateRecoveryCodes}
                submit={t("recovery.generate")}
                variant="outline"
              />
            </SettingsRow>
          </SettingsCard>
        </SettingsSection>
      </div>
    </>
  )
}
