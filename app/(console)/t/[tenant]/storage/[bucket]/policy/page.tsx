import { AlertCircleIcon, BanIcon, LinkIcon } from "lucide-react"

import { ActionForm } from "@/components/app/action-form"
import {
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/page/fields"
import { PageHeader } from "@/components/opngw/page-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { FieldSet, FieldLegend } from "@/components/ui/field"
import { ApiError, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { BucketPolicyView } from "@/lib/types"

import { BucketTabs } from "../tabs"
import { createSignedUrl, revokeSignedUrls, setBucketPolicy } from "./actions"

const SIGNED_METHODS = ["GET", "HEAD", "PUT", "DELETE"]
const CORS_METHODS = ["GET", "HEAD", "PUT", "POST", "DELETE"]
/** Lifetimes a signed URL can be issued with (the longest is S3's and R2's 7 days). */
const EXPIRIES = [900, 3600, 21600, 86400, 604800]

/**
 * A bucket's policy (opngw ADR-0127 addendum): the keys its public hosts serve, the signed URLs it
 * issues and its CORS rule, plus issuing a signed URL and revoking every issued one.
 */
export default async function BucketPolicyPage({
  params,
}: {
  params: Promise<{ tenant: string; bucket: string }>
}) {
  const { tenant, bucket: raw } = await params
  const bucket = decodeURIComponent(raw)
  const { entry } = await getTenant(tenant)
  const writable = canWrite(entry)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  let view: BucketPolicyView
  try {
    view = await load<BucketPolicyView>(
      `/tenants/${tenant}/storage/buckets/${encodeURIComponent(bucket)}/policy`
    )
  } catch (error) {
    if (error instanceof ApiError) {
      return (
        <>
          <PageHeader title={bucket} />
          <BucketTabs tenant={tenant} bucket={bucket} value="policy" />
          <Alert variant="destructive">
            <AlertCircleIcon />
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        </>
      )
    }
    throw error
  }
  const { policy } = view
  const signed = policy.signed_urls
  const cors = policy.cors
  const duration = (seconds: number) =>
    seconds % 86400 === 0
      ? t("storage.signedDays", { count: String(seconds / 86400) })
      : seconds % 3600 === 0
        ? t("storage.signedHours", { count: String(seconds / 3600) })
        : t("storage.signedMinutes", { count: String(seconds / 60) })
  const expiries = EXPIRIES.filter((s) => s <= signed.max_expires_seconds)
  if (expiries.length === 0) expiries.push(signed.max_expires_seconds)
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  return (
    <>
      <PageHeader
        title={bucket}
        description={
          view.updated_at
            ? `${t("storage.policyHint")} ${t("storage.policyUpdated", { date: date.format(new Date(view.updated_at)) })}`
            : t("storage.policyHint")
        }
      />
      <BucketTabs tenant={tenant} bucket={bucket} value="policy" />
      <ActionForm
        action={setBucketPolicy.bind(null, tenant, bucket)}
        title={t("storage.policy")}
        description={t("storage.policyFormHint")}
        submit={t("common.save")}
        hideSubmit={!writable}
      >
        <TextAreaField
          name="public_prefixes"
          label={t("storage.publicPrefixes")}
          description={t("storage.publicPrefixesHint")}
          disabled={!writable}
          defaultValue={policy.public_prefixes.join("\n")}
          placeholder="public/"
          rows={3}
        />
        <FieldSet className="gap-3">
          <FieldLegend variant="label">{t("storage.signedUrls")}</FieldLegend>
          <CheckboxField
            name="signed_enabled"
            label={t("storage.signedEnabled")}
            description={t("storage.signedEnabledHint")}
            disabled={!writable}
            defaultChecked={signed.enabled}
          />
          <div className="flex flex-wrap gap-4">
            {SIGNED_METHODS.map((m) => (
              <CheckboxField
                key={m}
                id={`signed-${m}`}
                name="signed_methods"
                value={m}
                label={m}
                disabled={!writable}
                defaultChecked={signed.methods.includes(m)}
              />
            ))}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <TextAreaField
              name="signed_prefixes"
              label={t("storage.signedPrefixes")}
              description={t("storage.signedPrefixesHint")}
              disabled={!writable}
              defaultValue={signed.prefixes.join("\n")}
              placeholder="uploads/"
              rows={2}
            />
            <TextField
              name="signed_max_hours"
              type="number"
              min={1}
              max={168}
              step="any"
              label={t("storage.signedMaxHours")}
              description={t("storage.signedMaxHoursHint")}
              disabled={!writable}
              defaultValue={String(signed.max_expires_seconds / 3600)}
            />
          </div>
        </FieldSet>
        <FieldSet className="gap-3">
          <FieldLegend variant="label">{t("storage.cors")}</FieldLegend>
          <TextAreaField
            name="cors_origins"
            label={t("storage.corsOrigins")}
            description={t("storage.corsOriginsHint")}
            disabled={!writable}
            defaultValue={cors?.allowed_origins.join("\n") ?? ""}
            placeholder="https://app.example.com"
            rows={2}
          />
          <div className="flex flex-wrap gap-4">
            {CORS_METHODS.map((m) => (
              <CheckboxField
                key={m}
                id={`cors-${m}`}
                name="cors_methods"
                value={m}
                label={m}
                disabled={!writable}
                defaultChecked={
                  cors
                    ? cors.allowed_methods.includes(m)
                    : m === "GET" || m === "HEAD"
                }
              />
            ))}
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <TextField
              name="cors_headers"
              label={t("storage.corsHeaders")}
              disabled={!writable}
              defaultValue={cors?.allowed_headers.join(", ") ?? ""}
              placeholder="content-type"
            />
            <TextField
              name="cors_expose"
              label={t("storage.corsExpose")}
              disabled={!writable}
              defaultValue={cors?.expose_headers.join(", ") ?? ""}
              placeholder="ETag"
            />
            <TextField
              name="cors_max_age"
              type="number"
              min={0}
              max={86400}
              label={t("storage.corsMaxAge")}
              disabled={!writable}
              defaultValue={String(cors?.max_age_seconds ?? 3600)}
            />
          </div>
        </FieldSet>
      </ActionForm>
      {writable && signed.enabled && (
        <ActionForm
          action={createSignedUrl.bind(null, tenant, bucket)}
          title={t("storage.signedUrl")}
          description={t("storage.signedUrlHint")}
          submit={
            <>
              <LinkIcon data-icon="inline-start" />
              {t("storage.signedCreate")}
            </>
          }
          success={false}
          labels={{
            secretTitle: t("storage.signedUrl"),
            secretDescription: t("storage.signedUrlOnce"),
          }}
        >
          <div className="grid gap-4 md:grid-cols-[10rem_1fr_12rem]">
            <SelectField
              name="method"
              label={t("storage.signedMethod")}
              defaultValue={signed.methods[0]}
              options={signed.methods.map((m) => ({ value: m, label: m }))}
            />
            <TextField
              name="key"
              label={t("storage.objectKey")}
              required
              maxLength={1024}
              placeholder="uploads/report.pdf"
            />
            <SelectField
              name="expires_seconds"
              label={t("storage.signedExpiry")}
              defaultValue={String(
                expiries.includes(3600) ? 3600 : expiries[0]
              )}
              options={expiries.map((s) => ({
                value: String(s),
                label: duration(s),
              }))}
            />
          </div>
        </ActionForm>
      )}
      {writable && (
        <ActionForm
          action={revokeSignedUrls.bind(null, tenant, bucket)}
          title={t("storage.signedRevoke")}
          description={t("storage.signedRevokeHint", {
            generation: String(view.signing_generation),
          })}
          submit={
            <>
              <BanIcon data-icon="inline-start" />
              {t("storage.signedRevoke")}
            </>
          }
          confirm={t("storage.signedRevokeConfirm")}
          variant="destructive"
          danger
          success={t("storage.signedRevoked")}
        />
      )}
    </>
  )
}
