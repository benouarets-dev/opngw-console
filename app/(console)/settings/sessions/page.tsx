import { BanIcon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/page/action-form"
import { DataTable } from "@/components/page/data-table"
import { SectionCard } from "@/components/page/section-card"
import { Badge } from "@/components/ui/badge"
import { PageHeader } from "@/components/page/page-header"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { getMe } from "@/lib/session"
import type { AppLogin } from "@/lib/types"

import { revokeSession } from "../actions"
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
  const [sessions, apps] = await Promise.all([
    load<SessionInfo[]>("/account/sessions"),
    load<AppLogin[]>("/me/app-logins"),
  ])
  const dateTime = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  return (
    <div className="flex max-w-5xl flex-col gap-8">
      <PageHeader title={t("sessions.title")} description={me.user.email} />
      <SectionCard
        title={t("sessions.title")}
        description={t("sessions.hint")}

        flush
      >
        <DataTable
          bare
          columns={[
            t("sessions.started"),
            t("sessions.lastSeen"),
            t("sessions.expires"),
            t("sessions.kind"),
            "",
          ]}
          empty="–"
          rows={sessions.map((s) => [
            dateTime.format(new Date(s.created_at)),
            dateTime.format(new Date(s.last_seen_at)),
            dateTime.format(new Date(s.expires_at)),
            <span key="k" className="flex items-center gap-2">
              {s.persistent
                ? t("sessions.persistent")
                : t("sessions.temporary")}
              {s.current && (
                <Badge variant="secondary">{t("sessions.current")}</Badge>
              )}
            </span>,
            s.current ? null : (
              <ActionForm
                key="r"
                action={revokeSession.bind(null, s.id)}
                submit={t("sessions.revoke")}
                icon={<BanIcon />}
              />
            ),
          ])}
        />
      </SectionCard>
      {apps.length > 0 && (
        <SectionCard
          title={t("sessions.apps")}
          description={t("sessions.appsHint")}

          flush
        >
          <DataTable
            bare
            columns={[
              t("sessions.device"),
              t("sessions.lastSeen"),
              t("sessions.expires"),
              t("sessions.notifications"),
              "",
            ]}
            empty="–"
            rows={apps.map((a) => [
              a.label,
              dateTime.format(new Date(a.last_used_at ?? a.created_at)),
              dateTime.format(new Date(a.expires_at)),
              a.push ? "✓" : "–",
              <ActionForm
                key="r"
                action={revokeAppLogin.bind(null, a.id)}
                submit={t("sessions.revoke")}
                icon={<BanIcon />}
              />,
            ])}
          />
        </SectionCard>
      )}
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
