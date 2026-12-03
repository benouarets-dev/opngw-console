import {
  BanIcon,
  ContainerIcon,
  MonitorIcon,
  SmartphoneIcon,
  TerminalIcon,
} from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/page/action-form"
import { DataTable } from "@/components/page/data-table"
import { SectionCard } from "@/components/page/section-card"
import { Badge } from "@/components/ui/badge"
import { NameCell } from "@/components/page/name-cell"
import { PageHeader } from "@/components/page/page-header"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { getMe } from "@/lib/session"
import type { AppLogin, RegistryLogin } from "@/lib/types"

import { revokeRegistryLogin, revokeSession } from "../actions"
import { revokeAppLogin, signOutEverywhereAction } from "./actions"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("settings.title") }
}

interface SessionInfo {
  id: string
  created_at: string
  last_seen_at: string
  expires_at: string
  persistent: boolean
  current: boolean
}

export default async function SessionSettings() {
  const me = await getMe()
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const [sessions, apps, logins] = await Promise.all([
    load<SessionInfo[]>("/account/sessions"),
    load<AppLogin[]>("/me/app-logins"),
    load<RegistryLogin[]>("/me/registry-logins"),
  ])
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  return (
    <div className="flex max-w-5xl flex-col gap-8">
      <PageHeader title={t("sessions.title")} description={me.user.email} />
      <SectionCard
        title={t("sessions.title")}
        description={t("sessions.hint")}

        flush
      >
        <DataTable
          id="sessions"
          bare
          columns={[
            { id: "kind", header: t("sessions.kind") },
            { id: "started", header: t("sessions.started"), sortable: true },
            { id: "lastSeen", header: t("sessions.lastSeen"), sortable: true },
            { id: "expires", header: t("sessions.expires"), sortable: true },
            { id: "actions", header: "", align: "right", className: "w-0" },
          ]}
          empty="–"
          rows={sessions.map((s) => ({
            id: s.id,
            sortValues: {
              started: s.created_at,
              lastSeen: s.last_seen_at,
              expires: s.expires_at,
            },
            cells: {
              kind: (
                <NameCell
                  icon={MonitorIcon}
                  extra={
                    s.current && (
                      <Badge variant="secondary">{t("sessions.current")}</Badge>
                    )
                  }
                >
                  {s.persistent
                    ? t("sessions.persistent")
                    : t("sessions.temporary")}
                </NameCell>
              ),
              started: date.format(new Date(s.created_at)),
              lastSeen: date.format(new Date(s.last_seen_at)),
              expires: date.format(new Date(s.expires_at)),
              actions: s.current ? null : (
                <ActionForm
                  action={revokeSession.bind(null, s.id)}
                  submit={t("sessions.revoke")}
                  confirm={t("sessions.revokeConfirm")}
                  icon={<BanIcon />}
                  variant="destructive"
                />
              ),
            },
          }))}
        />
      </SectionCard>
      {apps.length > 0 && (
        <SectionCard
          title={t("sessions.apps")}
          description={t("sessions.appsHint")}

          flush
        >
          <DataTable
            id="app-logins"
            bare
            columns={[
              { id: "device", header: t("sessions.device"), sortable: true },
              {
                id: "lastSeen",
                header: t("sessions.lastSeen"),
                sortable: true,
              },
              { id: "expires", header: t("sessions.expires"), sortable: true },
              { id: "push", header: t("sessions.notifications") },
              { id: "actions", header: "", align: "right", className: "w-0" },
            ]}
            empty="–"
            rows={apps.map((a) => ({
              id: a.id,
              sortValues: {
                device: a.label,
                lastSeen: a.last_used_at ?? a.created_at,
                expires: a.expires_at,
              },
              cells: {
                device: <NameCell icon={SmartphoneIcon}>{a.label}</NameCell>,
                lastSeen: date.format(new Date(a.last_used_at ?? a.created_at)),
                expires: date.format(new Date(a.expires_at)),
                push: a.push ? "✓" : "–",
                actions: (
                  <ActionForm
                    action={revokeAppLogin.bind(null, a.id)}
                    submit={t("sessions.revoke")}
                    confirm={t("sessions.revokeConfirm")}
                    icon={<BanIcon />}
                    variant="destructive"
                  />
                ),
              },
            }))}
          />
        </SectionCard>
      )}
      <SectionCard
        title={t("registry.logins")}
        description={t("registry.loginsHint")}
        flush
      >
        <DataTable
          id="registry-logins"
          bare
          columns={[
            { id: "name", header: t("device.client"), sortable: true },
            { id: "access", header: t("registry.loginAccess") },
            { id: "lastUsed", header: t("registry.lastUsed"), sortable: true },
            { id: "expires", header: t("registry.expires"), sortable: true },
            { id: "actions", header: "", align: "right", className: "w-0" },
          ]}
          empty={t("registry.noLogins")}
          rows={logins.map((l) => ({
            id: l.id,
            sortValues: {
              name: l.label,
              lastUsed: l.last_used_at,
              expires: l.expires_at,
            },
            cells: {
              name: (
                <NameCell
                  icon={l.access === "account" ? TerminalIcon : ContainerIcon}
                >
                  {l.label}
                </NameCell>
              ),
              access:
                l.access === "account"
                  ? t("registry.loginAccount")
                  : t("registry.loginRegistry"),
              lastUsed: l.last_used_at
                ? date.format(new Date(l.last_used_at))
                : t("tokens.never"),
              expires: date.format(new Date(l.expires_at)),
              actions: (
                <ActionForm
                  action={revokeRegistryLogin.bind(null, l.id)}
                  submit={t("registry.revoke")}
                  confirm={t("registry.revokeConfirm")}
                  icon={<BanIcon />}
                  variant="destructive"
                />
              ),
            },
          }))}
        />
      </SectionCard>
      <ActionForm
        title={t("nav.signOutEverywhere")}
        description={t("sessions.signOutEverywhereHint")}
        danger
        confirm={t("sessions.signOutEverywhereConfirm")}
        submit={t("nav.signOutEverywhere")}
        variant="destructive"
        action={signOutEverywhereAction}
      />
    </div>
  )
}
