import { KeyRoundIcon, Trash2Icon } from "lucide-react"
import type { Metadata } from "next"

import { AppPairing } from "@/components/auth/app-pairing"
import { PasskeyForm } from "@/components/auth/passkey-form"
import { ActionForm } from "@/components/app/action-form"
import { DataTable } from "@/components/app/data-table"
import { TextField } from "@/components/page/fields"
import { NameCell } from "@/components/app/name-cell"
import { PageHeader } from "@/components/opngw/page-header"
import { SectionCard } from "@/components/app/section-card"
import { SettingsRows } from "@/components/opngw/settings-rows"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { getMe } from "@/lib/session"

import {
  createPairing,
  generateRecoveryCodes,
  passkeyFinish,
  passkeyStart,
  removePasskey,
} from "../actions"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("settings.security") }
}

interface PasskeyInfo {
  id: string
  name: string
  created_at: string
  last_used_at: string | null
}

/** Sign-in of the person: passkeys (the last one stays), the phone apps and recovery codes. */
export default async function SecuritySettings() {
  const me = await getMe()
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const [passkeys, recovery] = await Promise.all([
    load<PasskeyInfo[]>("/me/passkeys"),
    load<{ remaining: number }>("/me/recovery-codes"),
  ])
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  return (
    <div className="flex max-w-4xl flex-col gap-8">
      <PageHeader title={t("settings.security")} description={me.user.email} />
      <SectionCard title={t("settings.passkeys")} flush>
        <DataTable
          bare
          id="passkeys"
          columns={[
            { id: "name", header: t("settings.passkeyName"), sortable: true },
            {
              id: "created",
              header: t("common.created"),
              sortable: true,
            },
            {
              id: "lastUsed",
              header: t("settings.lastUsed"),
              sortable: true,
            },
            { id: "actions", header: "", align: "right", className: "w-0" },
          ]}
          empty="–"
          rows={passkeys.map((p) => ({
            id: p.id,
            sortValues: {
              name: p.name,
              created: p.created_at,
              lastUsed: p.last_used_at,
            },
            cells: {
              name: <NameCell icon={KeyRoundIcon}>{p.name}</NameCell>,
              created: date.format(new Date(p.created_at)),
              lastUsed: p.last_used_at
                ? date.format(new Date(p.last_used_at))
                : t("common.never"),
              actions:
                passkeys.length > 1 ? (
                  <ActionForm
                    action={removePasskey.bind(null, p.id)}
                    submit={t("common.delete")}
                    confirm={t("settings.passkeyDeleteConfirm")}
                    icon={<Trash2Icon />}
                    variant="destructive"
                  />
                ) : null,
            },
          }))}
        />
        <div className="border-t p-4">
          <div className="max-w-sm">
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
        </div>
      </SectionCard>
      <SettingsRows
        title={t("pairing.title")}
        rows={[
          {
            label: t("pairing.appName"),
            description: t("pairing.appHint"),
            control: <AppPairing client="app" create={createPairing} />,
          },
          {
            label: t("pairing.authenticatorName"),
            description: t("pairing.authenticatorHint"),
            control: (
              <AppPairing client="authenticator" create={createPairing} />
            ),
          },
        ]}
      />
      <SettingsRows
        title={t("recovery.title")}
        rows={[
          {
            label: t("recovery.remaining", { count: recovery.remaining }),
            description: t("recovery.hint"),
            control: (
              <ActionForm
                action={generateRecoveryCodes}
                submit={t("recovery.generate")}
                variant="outline"
              />
            ),
          },
        ]}
      />
    </div>
  )
}
