import Link from "next/link"

import { CopyButton } from "@/components/app/copy-button"
import { DataTable } from "@/components/app/data-table"
import {
  StatusBadge,
  StatusDot,
  type Tone,
} from "@/components/opngw/status-badge"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { getT } from "@/lib/i18n/server"
import type { MessageKey } from "@/lib/i18n"
import type {
  EmailDnsChange,
  EmailOnboarding,
  EmailOnboardingProvider,
  EmailOnboardingStep,
  EmailOnboardingStepStatus,
  EmailRecord,
} from "@/lib/types"

// Pieces of the email domain wizard (opngw ADR-0133).

/** A radio group of labelled choices that submits `name` with a plain form. */
export function ChoiceField({
  name,
  legend,
  defaultValue,
  options,
}: {
  name: string
  legend: React.ReactNode
  defaultValue: string
  options: {
    value: string
    label: React.ReactNode
    description?: React.ReactNode
  }[]
}) {
  return (
    <FieldSet>
      <FieldLegend variant="label">{legend}</FieldLegend>
      <RadioGroup name={name} defaultValue={defaultValue}>
        {options.map((o) => (
          <Field key={o.value} orientation="horizontal">
            <RadioGroupItem value={o.value} id={`${name}-${o.value}`} />
            <FieldContent>
              <FieldLabel
                htmlFor={`${name}-${o.value}`}
                className="font-normal"
              >
                {o.label}
              </FieldLabel>
              {o.description && (
                <FieldDescription>{o.description}</FieldDescription>
              )}
            </FieldContent>
          </Field>
        ))}
      </RadioGroup>
    </FieldSet>
  )
}

/**
 * The DNS choice of step 2: manual, or automatic through one of the tenant's providers that
 * manage records (`dns` = `manual` or `auto:<provider id>`).
 */
export async function DnsChoice({
  tenant,
  providers,
  current,
}: {
  tenant: string
  providers: EmailOnboardingProvider[]
  /** The choice to preselect; default the only provider, else manual. */
  current?: string
}) {
  const t = await getT()
  return (
    <div className="flex flex-col gap-3">
      <ChoiceField
        name="dns"
        legend={t("email.dns.mode")}
        defaultValue={
          current ??
          (providers.length === 1 ? `auto:${providers[0].id}` : "manual")
        }
        options={[
          ...providers.map((p) => ({
            value: `auto:${p.id}`,
            label: t("email.dns.automaticVia", { provider: p.name }),
            description: t("email.onboarding.dns.autoHint", { kind: p.kind }),
          })),
          {
            value: "manual",
            label: t("email.dns.manual"),
            description: t("email.onboarding.dns.manualHint"),
          },
        ]}
      />
      {providers.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {t("email.dns.noProvider")}{" "}
          <Link
            href={`/t/${tenant}/certificates`}
            className="underline underline-offset-4"
          >
            {t("email.dns.manageProviders")}
          </Link>
        </p>
      )}
    </div>
  )
}

const STEP_TONE: Record<EmailOnboardingStepStatus, Tone> = {
  done: "success",
  pending: "warning",
  action_required: "danger",
  failed: "danger",
  skipped: "neutral",
}

export const STATUS_TONE: Record<EmailOnboarding["status"], Tone> = {
  active: "success",
  pending: "warning",
  action_required: "danger",
}

const CODES = [
  "dns_records_missing",
  "dns_conflict",
  "dns_provider_error",
  "dns_not_applied",
  "not_checked",
  "records_not_found",
  "sending_disabled",
  "waits_for_verification",
  "foreign_mx",
  "domain_routed_elsewhere",
  "mx_not_found",
  "routing_unavailable",
] as const

/** The onboarding's steps with their status, reason and what to do (in English from the API). */
export async function StepList({ steps }: { steps: EmailOnboardingStep[] }) {
  const t = await getT()
  return (
    <ol className="divide-y rounded-lg border">
      {steps.map((s) => {
        const code = CODES.find((c) => c === s.code)
        return (
          <li key={s.id} className="flex items-start gap-3 p-4">
            <span className="pt-1.5">
              <StatusDot tone={STEP_TONE[s.status]} />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium">
                  {t(`email.onboarding.stepId.${s.id}`)}
                </span>
                <StatusBadge tone={STEP_TONE[s.status]}>
                  {t(`email.onboarding.stepStatus.${s.status}`)}
                </StatusBadge>
              </div>
              {(code || s.code) && (
                <span className="text-sm">
                  {code
                    ? t(`email.onboarding.code.${code}` as MessageKey)
                    : s.code}
                </span>
              )}
              {s.detail && (
                <span className="text-xs break-words text-muted-foreground">
                  {s.detail}
                </span>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/** What automatic DNS did with each planned record in the last call. */
export async function ChangesTable({ changes }: { changes: EmailDnsChange[] }) {
  const t = await getT()
  const tone: Record<EmailDnsChange["action"], Tone> = {
    create: "success",
    exists: "neutral",
    managed: "info",
    update: "info",
    conflict: "danger",
  }
  return (
    <DataTable
      id="email-onboarding-changes"
      bare
      columns={[
        { id: "purpose", header: t("email.purpose") },
        { id: "name", header: t("common.name") },
        { id: "action", header: t("email.dns.action") },
      ]}
      empty={t("common.empty")}
      rows={changes.map((c, i) => ({
        id: `${c.purpose}-${i}`,
        cells: {
          purpose: t(`email.purpose.${c.purpose}`),
          name: (
            <span className="flex flex-col">
              <code className="font-mono text-xs break-all">
                {c.type} {c.name}
              </code>
            </span>
          ),
          action: (
            <div className="flex flex-col gap-1">
              <StatusBadge tone={tone[c.action]}>
                {t(`email.dns.action.${c.action}`)}
              </StatusBadge>
              {c.detail && (
                <span className="text-xs text-muted-foreground">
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

/** The records as zone file lines, to paste into a DNS provider's import at once. */
export function zoneFile(records: EmailRecord[]): string {
  return records
    .map((r) =>
      r.type === "MX"
        ? `${r.name}. 3600 IN MX ${r.priority ?? 10} ${r.value}.`
        : `${r.name}. 3600 IN TXT ${quoted(r.value)}`
    )
    .join("\n")
}

/** A TXT value in quotes, split into strings of at most 255 characters (DKIM keys are longer). */
function quoted(value: string): string {
  const parts = value.match(/.{1,255}/g) ?? [""]
  return parts.map((p) => `"${p.replaceAll('"', '\\"')}"`).join(" ")
}

/** Copies every record at once. */
export async function CopyAll({ records }: { records: EmailRecord[] }) {
  const t = await getT()
  return (
    <span className="flex items-center gap-1 text-sm text-muted-foreground">
      {t("email.onboarding.copyAll")}
      <CopyButton
        value={zoneFile(records)}
        label={t("email.onboarding.copyAll")}
      />
    </span>
  )
}
