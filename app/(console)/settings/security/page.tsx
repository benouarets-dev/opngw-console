import {
  KeyRoundIcon,
  ShieldCheckIcon,
  SmartphoneIcon,
  Trash2Icon,
} from "lucide-react"
import type { Metadata } from "next"

import { AppPairing } from "@/components/auth/app-pairing"
import { PasskeyForm } from "@/components/auth/passkey-form"
import { ActionForm } from "@/components/app/action-form"
import { DataTable } from "@/components/app/data-table"
import { TextField } from "@/components/page/fields"
import { NameCell } from "@/components/app/name-cell"
import { Pager } from "@/components/app/pager"
import { Badge } from "@/components/ui/badge"
import { PageHeader } from "@/components/opngw/page-header"
import { SectionCard } from "@/components/app/section-card"
import { SettingsRows } from "@/components/opngw/settings-rows"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { pageOf, PAGE_SIZE } from "@/lib/paging"
import { getMe } from "@/lib/session"

import {
  createPairing,
  generateRecoveryCodes,
  passkeyFinish,
  pairingStatus,
  passkeyStart,
  removeDevice,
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

/** A connected phone (opngw ADR-0163 addendum "confirmed pairing"). */
interface Device {
  id: string
  name: string
  client: "app" | "authenticator"
  status: "pending" | "active"
  paired_at: string
  last_used_at: string | null
  push: boolean
}

/**
 * Sign-in of the person: passkeys (the last one stays), the phone apps with their devices and
 * recovery codes. `?devices=` pages the devices.
 */
export default async function SecuritySettings({
  searchParams,
}: {
  searchParams: Promise<{ devices?: string }>
}) {
  const me = await getMe()
  const [t, locale, query] = await Promise.all([
    getT(),
    getLocale(),
    searchParams,
  ])
  const devicePage = pageOf(query.devices)
  const [passkeys, recovery, devices] = await Promise.all([
    load<PasskeyInfo[]>("/me/passkeys"),
    load<{ remaining: number }>("/me/recovery-codes"),
    load<{ devices: Device[]; total: number }>(
      `/me/app-devices?page=${devicePage}&per_page=${PAGE_SIZE}`
    ),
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
            control: (
              <AppPairing
                client="app"
                create={createPairing}
                status={pairingStatus}
              />
            ),
          },
          {
            label: t("pairing.authenticatorName"),
            description: t("pairing.authenticatorHint"),
            control: (
              <AppPairing
                client="authenticator"
                create={createPairing}
                status={pairingStatus}
              />
            ),
          },
        ]}
      />
      <SectionCard title={t("pairing.devices")} flush>
        <DataTable
          bare
          id="app-devices"
          columns={[
            { id: "name", header: t("pairing.deviceName") },
            { id: "kind", header: t("pairing.kind") },
            { id: "status", header: t("pairing.status") },
            { id: "paired", header: t("pairing.pairedAt") },
            { id: "lastUsed", header: t("settings.lastUsed") },
            { id: "push", header: t("pairing.push") },
            { id: "actions", header: "", align: "right", className: "w-0" },
          ]}
          empty={t("pairing.noDevices")}
          emptyIcon={SmartphoneIcon}
          footer={
            <Pager page={devicePage} total={devices.total} name="devices" />
          }
          rows={devices.devices.map((d) => ({
            id: d.id,
            cells: {
              name: (
                <NameCell
                  icon={d.client === "app" ? SmartphoneIcon : ShieldCheckIcon}
                >
                  {d.name}
                </NameCell>
              ),
              kind:
                d.client === "app"
                  ? t("pairing.appName")
                  : t("pairing.authenticatorName"),
              status: (
                <Badge
                  variant={d.status === "active" ? "secondary" : "outline"}
                >
                  {d.status === "active"
                    ? t("pairing.statusActive")
                    : t("pairing.statusPending")}
                </Badge>
              ),
              paired: date.format(new Date(d.paired_at)),
              lastUsed: d.last_used_at
                ? date.format(new Date(d.last_used_at))
                : t("common.never"),
              push: d.push ? t("common.yes") : t("common.no"),
              actions: (
                <ActionForm
                  action={removeDevice.bind(null, d.id)}
                  submit={t("pairing.remove")}
                  confirm={t("pairing.removeConfirm", { name: d.name })}
                  icon={<Trash2Icon />}
                  variant="destructive"
                />
              ),
            },
          }))}
        />
      </SectionCard>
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
