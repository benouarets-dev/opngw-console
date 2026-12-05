import { CloudCogIcon } from "lucide-react"
import Link from "next/link"

import { ActionForm } from "@/components/app/action-form"
import { DataTable } from "@/components/app/data-table"
import { SectionCard } from "@/components/app/section-card"
import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import { SelectField } from "@/components/page/fields"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { control, errorMessage } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type {
  DnsProvider,
  EmailDnsAction,
  EmailDnsChange,
  EmailDnsPreview,
  EmailDomain,
} from "@/lib/types"

import { applyDns, rollbackDns } from "../actions"

const ACTION_TONE: Record<EmailDnsAction, Tone> = {
  create: "info",
  exists: "success",
  managed: "success",
  update: "warning",
  conflict: "danger",
}

/** What automatic DNS would do with each planned record. */
async function ChangesTable({ changes }: { changes: EmailDnsChange[] }) {
  const t = await getT()
  return (
    <DataTable
      id="email-dns-preview"
      bare
      columns={[
        { id: "purpose", header: t("email.purpose") },
        { id: "type", header: t("email.type") },
        { id: "name", header: t("common.name") },
        { id: "value", header: t("email.value") },
        { id: "action", header: t("email.dns.action") },
      ]}
      empty={t("common.empty")}
      rows={changes.map((c, i) => ({
        id: `${c.purpose}-${i}`,
        cells: {
          purpose: (
            <div className="flex flex-col">
              <span>{t(`email.purpose.${c.purpose}`)}</span>
              <span className="text-xs text-muted-foreground">
                {c.required ? t("email.required") : t("email.optional")}
              </span>
            </div>
          ),
          type: <code className="font-mono text-xs">{c.type}</code>,
          name: <code className="font-mono text-xs break-all">{c.name}</code>,
          value: (
            <code className="max-w-md font-mono text-xs break-all">
              {c.priority !== undefined ? `${c.priority} ` : ""}
              {c.value}
            </code>
          ),
          action: (
            <div className="flex flex-col gap-1">
              <StatusBadge tone={ACTION_TONE[c.action]}>
                {t(`email.dns.action.${c.action}`)}
              </StatusBadge>
              {c.detail && (
                <span className="max-w-xs text-xs text-muted-foreground">
                  {c.detail}
                </span>
              )}
            </div>
          ),
        },
      }))}
    />
  )
}

/**
 * Automatic DNS of a sending domain (opngw ADR-0108 §13): choose a DNS provider, preview every
 * planned record (create, exists, managed, update, conflict), apply after a confirmation, and
 * roll the tracked records back. The provider is chosen through `?provider=` (a GET form), so the
 * preview is rendered on the server.
 */
export async function AutomaticDns({
  tenant,
  domain,
  providers,
  chosen,
}: {
  tenant: string
  domain: EmailDomain
  providers: DnsProvider[]
  /** `?provider=`: the provider to preview. */
  chosen?: string
}) {
  const t = await getT()
  // Records go through Cloudflare or Technitium; webhook providers answer ACME challenges alone.
  const usable = providers.filter((p) => p.kind !== "webhook")
  const tracked = domain.records.filter((r) => r.managed_id)
  const current = providers.find((p) => p.id === domain.dns_provider_id)
  const selected = usable.find((p) => p.id === chosen)
  let preview: EmailDnsPreview | null = null
  let failure: string | null = null
  if (selected) {
    try {
      preview = await control<EmailDnsPreview>(
        `/tenants/${tenant}/email/domains/${encodeURIComponent(domain.domain)}/dns/preview`,
        { method: "POST", body: { provider_id: selected.id } }
      )
    } catch (error) {
      failure = errorMessage(error)
    }
  }
  const creates =
    preview?.changes.filter(
      (c) => c.action === "create" || c.action === "update"
    ).length ?? 0
  return (
    <SectionCard
      id="automatic-dns"
      title={t("email.dns.title")}
      description={t("email.dns.hint")}
      action={
        <StatusBadge
          tone={domain.dns_mode === "automatic" ? "success" : "neutral"}
        >
          {domain.dns_mode === "automatic"
            ? t("email.dns.automaticVia", {
                provider: current?.name ?? t("email.dns.unknownProvider"),
              })
            : t("email.dns.manual")}
        </StatusBadge>
      }
    >
      <div className="flex flex-col gap-6">
        {usable.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("email.dns.noProvider")}{" "}
            <Link
              href={`/t/${tenant}/certificates`}
              className="text-foreground underline underline-offset-4"
            >
              {t("email.dns.manageProviders")}
            </Link>
          </p>
        ) : (
          <form
            action={`/t/${tenant}/email/${encodeURIComponent(domain.domain)}#automatic-dns`}
            className="flex flex-wrap items-end gap-3"
          >
            <div className="min-w-64 flex-1">
              <SelectField
                id="dns-provider"
                name="provider"
                label={t("email.dns.provider")}
                defaultValue={selected?.id ?? current?.id ?? usable[0].id}
                options={usable.map((p) => ({ value: p.id, label: p.name }))}
              />
            </div>
            <Button type="submit" variant="outline">
              {t("email.dns.preview")}
            </Button>
          </form>
        )}
        {failure && (
          <Alert variant="destructive">
            <CloudCogIcon />
            <AlertTitle>{t("email.dns.previewFailed")}</AlertTitle>
            <AlertDescription>{failure}</AlertDescription>
          </Alert>
        )}
        {preview && selected && (
          <div className="flex flex-col gap-4">
            <div className="-mx-6 border-y">
              <ChangesTable changes={preview.changes} />
            </div>
            {preview.applicable ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="max-w-xl text-sm text-muted-foreground">
                  {creates > 0
                    ? t("email.dns.applyHint", { count: creates })
                    : t("email.dns.nothingToDo")}
                </p>
                {creates > 0 && (
                  <ActionForm
                    action={applyDns.bind(
                      null,
                      tenant,
                      domain.domain,
                      selected.id
                    )}
                    submit={t("email.dns.apply")}
                    confirm={t("email.dns.applyConfirm", {
                      count: creates,
                      provider: selected.name,
                      domain: domain.domain,
                    })}
                    success={t("email.dns.applied")}
                  />
                )}
              </div>
            ) : (
              <Alert variant="destructive">
                <CloudCogIcon />
                <AlertTitle>{t("email.dns.conflicts")}</AlertTitle>
                <AlertDescription>
                  {t("email.dns.conflictsHint")}
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}
        {tracked.length > 0 && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h3 className="text-sm font-medium">
                  {t("email.dns.tracked")}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {t("email.dns.trackedHint")}
                </p>
              </div>
              <ActionForm
                action={rollbackDns.bind(null, tenant, domain.domain)}
                submit={t("email.dns.rollback")}
                confirm={t("email.dns.rollbackConfirm", {
                  count: tracked.length,
                  domain: domain.domain,
                })}
                variant="destructive"
                success={t("email.dns.rolledBack")}
              />
            </div>
            <ul className="flex flex-col divide-y rounded-lg border text-sm">
              {tracked.map((r) => (
                <li
                  key={r.managed_id}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2"
                >
                  <code className="font-mono text-xs">{r.type}</code>
                  <code className="font-mono text-xs break-all">{r.name}</code>
                  <span className="ml-auto font-mono text-xs text-muted-foreground">
                    {r.managed_id}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {tracked.length === 0 && domain.dns_mode === "automatic" && (
          <p className="text-sm text-muted-foreground">
            {t("email.dns.noneTracked")}
          </p>
        )}
      </div>
    </SectionCard>
  )
}
