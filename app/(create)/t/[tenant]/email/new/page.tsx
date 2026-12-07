import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CircleAlertIcon,
  CircleCheckIcon,
} from "lucide-react"
import Form from "next/form"
import Link from "next/link"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/app/action-form"
import { DetailList } from "@/components/opngw/detail-list"
import { StatusBadge } from "@/components/opngw/status-badge"
import { CheckboxField, TextField } from "@/components/page/fields"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { ApiError, load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type {
  DnsProvider,
  EmailDomain,
  EmailOnboarding,
  EmailOnboardingPurpose,
  OrgDomain,
} from "@/lib/types"

import {
  loadEmail,
  NotConfigured,
  RecordsTable,
} from "@/app/(console)/t/[tenant]/email/shared"

import { rerunOnboarding, startOnboarding, verifyOnboarding } from "./actions"
import { readFlash } from "./flash"
import { WizardFrame } from "./frame"
import {
  ChangesTable,
  ChoiceField,
  CopyAll,
  DnsChoice,
  STATUS_TONE,
  StepList,
} from "./parts"
import { ZoneFields } from "./zone-fields"

const STEPS = ["domain", "dns", "records", "verify"] as const
type Step = (typeof STEPS)[number]

const PURPOSES: EmailOnboardingPurpose[] = ["sending", "routing", "both"]

type Query = {
  step?: string
  domain?: string
  zone?: string
  subdomain?: string
  purpose?: string
  routing_subdomain?: string
  takeover_apex?: string
}

/**
 * Adding an email domain as one wizard (opngw ADR-0133): 1. name and purpose, 2. DNS through a
 * provider or by hand, 3. the records and what automatic DNS did, 4. the one verification of
 * sending and routing. The state is in the URL: steps 1 and 2 carry the input as query
 * parameters until the domain is added; from then on `?domain=` and `?step=` reopen any step, so
 * an unfinished onboarding resumes from its GET (also for domains added without the wizard).
 */
export default async function EmailOnboardingPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<Query>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const [{ organization, entry }, t] = await Promise.all([
    getTenant(tenant),
    getT(),
  ])
  const writable = canWrite(entry)
  const base = `/t/${tenant}/email/new`
  const labels = STEPS.map((s) => t(`email.onboarding.step.${s}`))
  const frame = (step: Step, closeHref: string, children: React.ReactNode) => (
    <WizardFrame
      title={t("email.addDomain")}
      description={t("email.onboarding.hint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      closeHref={closeHref}
      closeLabel={t("common.close")}
      steps={labels}
      current={STEPS.indexOf(step)}
      stepsLabel={t("email.onboarding.steps")}
      step={t(`email.onboarding.step.${step}`)}
      stepDescription={t(`email.onboarding.step.${step}Hint`)}
    >
      {children}
    </WizardFrame>
  )

  // From step 3 on the domain exists: everything comes from its onboarding resource.
  if (query.domain) {
    const domain = query.domain
    const href = (step: Step) =>
      `${base}?domain=${encodeURIComponent(domain)}&step=${step}`
    const detail = `/t/${tenant}/email/${encodeURIComponent(domain)}`
    let onboarding: EmailOnboarding | null
    try {
      onboarding = await loadEmail<EmailOnboarding>(
        `/tenants/${tenant}/email/onboarding/${encodeURIComponent(domain)}`
      )
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) notFound()
      throw error
    }
    if (!onboarding)
      return frame("domain", `/t/${tenant}/email`, <NotConfigured />)
    const flash = await readFlash(onboarding.domain)
    const step: Step =
      query.step === "dns" || query.step === "records" ? query.step : "verify"
    const provider = onboarding.dns.providers.find(
      (p) => p.id === onboarding.dns.provider_id
    )
    const summary = (
      <DetailList
        columns={3}
        items={[
          {
            label: t("email.domain"),
            value: <code className="font-mono">{onboarding.domain}</code>,
          },
          {
            label: t("email.onboarding.purpose"),
            value: t(`email.onboarding.purpose.${onboarding.purpose}`),
          },
          {
            label: t("email.dns.mode"),
            value:
              onboarding.dns.mode === "automatic"
                ? t("email.dns.automaticVia", {
                    provider: provider?.name ?? t("email.dns.unknownProvider"),
                  })
                : t("email.dns.manual"),
          },
        ]}
      />
    )

    if (step === "dns") {
      return frame(
        step,
        detail,
        <>
          {summary}
          {writable ? (
            <ActionForm
              action={rerunOnboarding.bind(null, tenant, onboarding.domain)}
              submit={t("email.dns.apply")}
              success={false}
            >
              <DnsChoice
                tenant={tenant}
                providers={onboarding.dns.providers}
                current={
                  onboarding.dns.mode === "automatic" &&
                  onboarding.dns.provider_id
                    ? `auto:${onboarding.dns.provider_id}`
                    : "manual"
                }
              />
            </ActionForm>
          ) : (
            <ReadOnly text={t("email.onboarding.readOnly")} />
          )}
          <Nav next={{ href: href("records"), label: t("common.next") }} />
        </>
      )
    }

    if (step === "records") {
      const manual = onboarding.dns.mode !== "automatic"
      return frame(
        step,
        detail,
        <>
          {summary}
          {flash && flash.errors.length > 0 && (
            <Alert variant="destructive">
              <CircleAlertIcon />
              <AlertTitle>{t("email.onboarding.errors")}</AlertTitle>
              <AlertDescription>
                <ul className="list-inside list-disc">
                  {flash.errors.map((e) => (
                    <li key={e.name}>
                      <code className="font-mono text-xs">{e.name}</code>:{" "}
                      {e.error}
                    </li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}
          {flash && flash.changes.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="text-sm font-medium">
                {t("email.onboarding.changes")}
              </h3>
              <div className="rounded-lg border">
                <ChangesTable changes={flash.changes} />
              </div>
            </section>
          )}
          <section className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-medium">
                {t("email.onboarding.records")}
              </h3>
              {manual && onboarding.records.length > 0 && (
                <CopyAll records={onboarding.records} />
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              {manual
                ? t("email.onboarding.recordsManualHint")
                : t("email.onboarding.recordsAutoHint", {
                    provider: provider?.name ?? t("email.dns.unknownProvider"),
                  })}
            </p>
            <div className="rounded-lg border">
              <RecordsTable
                id="email-onboarding-records"
                records={onboarding.records}
              />
            </div>
          </section>
          {!manual && writable && (
            <ActionForm
              action={rerunOnboarding.bind(null, tenant, onboarding.domain)}
              submit={t("email.onboarding.applyAgain")}
              variant="outline"
              success={false}
            />
          )}
          <Nav
            back={{ href: href("dns"), label: t("email.onboarding.changeDns") }}
            next={{ href: href("verify"), label: t("common.next") }}
          />
        </>
      )
    }

    const steps = flash?.steps ?? onboarding.steps
    const status = flash ? statusOf(flash.steps) : onboarding.status
    const next = flash ? nextOf(flash.steps) : onboarding.next
    return frame(
      step,
      detail,
      <>
        {summary}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">
            {t("common.status")}
          </span>
          <StatusBadge tone={STATUS_TONE[status]}>
            {t(`email.onboarding.status.${status}`)}
          </StatusBadge>
        </div>
        <Alert>
          {status === "active" ? <CircleCheckIcon /> : <CircleAlertIcon />}
          <AlertTitle>
            {status === "active"
              ? t("email.onboarding.activeTitle")
              : t("email.onboarding.next")}
          </AlertTitle>
          <AlertDescription>
            {status === "active" ? t("email.onboarding.activeHint") : next}
          </AlertDescription>
        </Alert>
        <StepList steps={steps} />
        {writable && status !== "active" && (
          <ActionForm
            action={verifyOnboarding.bind(null, tenant, onboarding.domain)}
            submit={t("email.verify")}
            success={false}
          />
        )}
        <Nav
          back={{ href: href("records"), label: t("common.back") }}
          next={{ href: detail, label: t("email.onboarding.openDomain") }}
        />
      </>
    )
  }

  // Steps 1 and 2: the input travels in the URL until the domain is added.
  const purpose = PURPOSES.find((p) => p === query.purpose) ?? "sending"
  const zone = query.zone?.trim() ?? ""
  if (query.step === "dns" && zone) {
    const providers = await load<DnsProvider[]>(
      `/tenants/${tenant}/dns-providers`
    ).catch(() => [] as DnsProvider[])
    const name = query.subdomain ? `${query.subdomain}.${zone}` : zone
    const input = {
      zone,
      subdomain: query.subdomain ?? "",
      purpose,
      routing_subdomain: query.routing_subdomain ?? "",
      ...(query.takeover_apex === "on" ? { takeover_apex: "on" } : {}),
    }
    const back = `${base}?${new URLSearchParams({ ...input, step: "domain" })}`
    return frame(
      "dns",
      `/t/${tenant}/email`,
      <>
        <DetailList
          columns={2}
          items={[
            {
              label: t("email.domain"),
              value: <code className="font-mono">{name.toLowerCase()}</code>,
            },
            {
              label: t("email.onboarding.purpose"),
              value: t(`email.onboarding.purpose.${purpose}`),
            },
          ]}
        />
        <ActionForm
          action={startOnboarding.bind(null, tenant)}
          submit={t("email.addDomain")}
          success={false}
        >
          {Object.entries(input).map(([key, value]) => (
            <input key={key} type="hidden" name={key} value={value} />
          ))}
          <DnsChoice
            tenant={tenant}
            providers={providers
              .filter((p) =>
                ["cloudflare", "technitium", "hetzner"].includes(p.kind),
              )
              .map(({ id, name, kind }) => ({ id, name, kind }))}
          />
        </ActionForm>
        <Nav back={{ href: back, label: t("common.back") }} />
      </>
    )
  }

  // The zones the tenant knows: its organization's domains and the zones of its email domains.
  const [orgDomains, emailDomains] = await Promise.all([
    load<OrgDomain[]>(`/organizations/${organization.id}/domains`).catch(
      () => [] as OrgDomain[]
    ),
    loadEmail<{ domains: EmailDomain[] }>(
      `/tenants/${tenant}/email/domains?limit=200`
    ).catch(() => null),
  ])
  const zones = [
    ...new Set([
      ...orgDomains.map((d) => d.domain),
      ...(emailDomains?.domains ?? []).map((d) => d.zone),
    ]),
  ].sort()
  return frame(
    "domain",
    `/t/${tenant}/email`,
    <Form action={base} className="flex flex-col gap-6">
      <input type="hidden" name="step" value="dns" />
      <ZoneFields
        zones={zones}
        defaultZone={zone || undefined}
        defaultSubdomain={query.subdomain}
        labels={{
          zone: t("email.zone"),
          zoneHint: t("email.zoneHint"),
          subdomain: t("email.subdomain"),
          subdomainHint: t("email.subdomainHint"),
        }}
      />
      <ChoiceField
        name="purpose"
        legend={t("email.onboarding.purpose")}
        defaultValue={purpose}
        options={PURPOSES.map((p) => ({
          value: p,
          label: t(`email.onboarding.purpose.${p}`),
          description: t(`email.onboarding.purpose.${p}Hint`),
        }))}
      />
      <TextField
        name="routing_subdomain"
        label={t("email.routingSubdomain")}
        description={t("email.onboarding.routingSubdomainHint")}
        placeholder="in"
        maxLength={63}
        autoComplete="off"
        defaultValue={query.routing_subdomain}
      />
      <CheckboxField
        name="takeover_apex"
        label={t("email.onboarding.takeover")}
        description={t("email.onboarding.takeoverHint")}
        defaultChecked={query.takeover_apex === "on"}
      />
      <div className="flex justify-end">
        <Button type="submit">
          {t("common.next")}
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      </div>
    </Form>
  )
}

/** The overall status from steps a call returned, as the API derives it. */
function statusOf(steps: EmailOnboarding["steps"]): EmailOnboarding["status"] {
  if (
    steps.some((s) => s.status === "action_required" || s.status === "failed")
  )
    return "action_required"
  if (steps.every((s) => s.status === "done" || s.status === "skipped"))
    return "active"
  return "pending"
}

/** The detail of the first open step, as the API's `next`. */
function nextOf(steps: EmailOnboarding["steps"]): string | null {
  const open =
    steps.find(
      (s) => s.status === "action_required" || s.status === "failed"
    ) ?? steps.find((s) => s.status === "pending")
  return open?.detail ?? null
}

function ReadOnly({ text }: { text: string }) {
  return <p className="text-sm text-muted-foreground">{text}</p>
}

/** Back and next links between the wizard's steps. */
function Nav({
  back,
  next,
}: {
  back?: { href: string; label: string }
  next?: { href: string; label: string }
}) {
  return (
    <div className="flex items-center justify-between gap-2 border-t pt-4">
      {back ? (
        <Button
          variant="ghost"
          nativeButton={false}
          render={<Link href={back.href} />}
        >
          <ArrowLeftIcon data-icon="inline-start" />
          {back.label}
        </Button>
      ) : (
        <span />
      )}
      {next && (
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href={next.href} />}
        >
          {next.label}
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      )}
    </div>
  )
}
