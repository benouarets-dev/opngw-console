import { DataTable } from "@/components/data-table"
import { SettingsSection } from "@/components/settings-list"
import { Badge } from "@/components/ui/badge"
import { getLocale, getT } from "@/lib/i18n/server"
import type { ApiUsage, ApiVersion } from "@/lib/types"
import { liveStatus } from "@/lib/versions"

const DAY_MS = 24 * 3600 * 1000

/**
 * Usage statistics of an API (PLAN §5.3): requests, daily trend, callers and last request per
 * version, then every caller per version, so retirements can be planned.
 */
export async function VersionUsage({
  usage,
  versions,
  now,
}: {
  usage: ApiUsage
  versions: ApiVersion[]
  /** Time of the request (ms), for versions past their sunset. */
  now: number
}) {
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const number = new Intl.NumberFormat(locale)
  const time = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const start = new Date(`${usage.since}T00:00:00Z`).getTime()
  const days = Array.from({ length: usage.days }, (_, i) =>
    new Date(start + i * DAY_MS).toISOString().slice(0, 10)
  )
  const total = usage.versions.reduce((sum, v) => sum + v.requests, 0)
  const status = (name: string) => versions.find((v) => v.name === name)
  const label = (name: string) => {
    const v = status(name)
    return (
      <span className="flex items-center gap-2">
        <code className="font-medium">v{name}</code>
        <Badge variant="outline">
          {v ? t(`versions.status.${liveStatus(v, now)}`) : t("usage.removed")}
        </Badge>
      </span>
    )
  }
  return (
    <>
      <SettingsSection
        title={t("usage.title")}
        description={t("usage.hint", { days: usage.days })}
      >
        <DataTable
          columns={[
            t("versions.name"),
            t("usage.requests"),
            t("usage.share"),
            t("usage.trend", { days: usage.days }),
            t("usage.callers"),
            t("usage.lastRequest"),
          ]}
          empty={t("versions.empty")}
          rows={usage.versions.map((v) => {
            const perDay = new Map(v.daily.map((d) => [d.day, d.requests]))
            const peak = Math.max(1, ...v.daily.map((d) => d.requests))
            const share = total > 0 ? v.requests / total : 0
            return [
              label(v.version),
              <span key="r" className="tabular-nums">
                {number.format(v.requests)}
              </span>,
              <span key="s" className="flex items-center gap-2">
                <span className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-primary"
                    style={{ width: `${share * 100}%` }}
                  />
                </span>
                <span className="text-muted-foreground tabular-nums">
                  {Math.round(share * 100)} %
                </span>
              </span>,
              <span
                key="t"
                className="flex h-6 items-end gap-px"
                role="img"
                aria-label={t("usage.trend", { days: usage.days })}
              >
                {days.map((day) => {
                  const requests = perDay.get(day) ?? 0
                  return (
                    <span
                      key={day}
                      title={`${day}: ${number.format(requests)}`}
                      className={
                        requests > 0
                          ? "w-1 rounded-sm bg-primary"
                          : "w-1 rounded-sm bg-muted"
                      }
                      style={{
                        height: `${Math.max(8, (requests / peak) * 100)}%`,
                      }}
                    />
                  )
                })}
              </span>,
              <span key="c" className="tabular-nums">
                {number.format(v.callers.length)}
              </span>,
              v.last_at ? (
                time.format(new Date(v.last_at))
              ) : (
                <span key="l" className="text-muted-foreground">
                  {t("usage.never")}
                </span>
              ),
            ]
          })}
        />
      </SettingsSection>
      <SettingsSection title={t("usage.callers")}>
        <DataTable
          columns={[
            t("versions.name"),
            t("usage.caller"),
            t("usage.kind"),
            t("usage.requests"),
            t("usage.lastRequest"),
          ]}
          empty={t("usage.emptyCallers")}
          rows={usage.versions.flatMap((v) =>
            v.callers.map((c) => [
              label(v.version),
              c.kind === "anonymous" ? (
                <span key="n" className="text-muted-foreground">
                  {t("usage.anonymous")}
                </span>
              ) : (
                <span key="n" className="flex flex-col">
                  {c.kind === "api_key" && (
                    <span className="font-medium">
                      {c.name ?? t("usage.deletedKey")}
                    </span>
                  )}
                  <code className="text-xs text-muted-foreground">{c.id}</code>
                </span>
              ),
              t(`usage.kind.${c.kind}`),
              <span key="r" className="tabular-nums">
                {number.format(c.requests)}
              </span>,
              time.format(new Date(c.last_at)),
            ])
          )}
        />
      </SettingsSection>
    </>
  )
}
