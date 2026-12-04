import { AlertCircleIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/page/action-form"
import { DataTable } from "@/components/page/data-table"
import { SelectField, TextField } from "@/components/page/fields"
import { PageHeader } from "@/components/page/page-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ApiError, load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { BucketLifecycle, BucketVersioning } from "@/lib/types"

import {
  addLifecycleRule,
  removeLifecycleRule,
  setVersioning,
} from "../../actions"
import { BucketTabs } from "../tabs"

/** Versioning and lifecycle rules of a bucket (ADR-0107). */
export default async function BucketSettingsPage({
  params,
}: {
  params: Promise<{ tenant: string; bucket: string }>
}) {
  const { tenant, bucket: raw } = await params
  const bucket = decodeURIComponent(raw)
  const { entry } = await getTenant(tenant)
  const writable = canWrite(entry)
  const t = await getT()
  const api = `/tenants/${tenant}/storage/buckets/${encodeURIComponent(bucket)}`
  let versioning: BucketVersioning
  let lifecycle: BucketLifecycle
  try {
    ;[versioning, lifecycle] = await Promise.all([
      load<BucketVersioning>(`${api}/versioning`),
      load<BucketLifecycle>(`${api}/lifecycle`),
    ])
  } catch (error) {
    if (error instanceof ApiError && error.status !== 404) {
      return (
        <>
          <PageHeader title={bucket} />
          <BucketTabs tenant={tenant} bucket={bucket} value="settings" />
          <Alert variant="destructive">
            <AlertCircleIcon />
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        </>
      )
    }
    throw error
  }
  const days = (n: number | null) =>
    n ? t("storage.days", { count: String(n) }) : "—"
  return (
    <>
      <PageHeader title={bucket} description={t("storage.settingsHint")} />
      <BucketTabs tenant={tenant} bucket={bucket} value="settings" />
      <ActionForm
        action={setVersioning.bind(null, tenant, bucket)}
        title={t("storage.versioning")}
        description={t("storage.versioningHint")}
        submit={t("common.save")}
        hideSubmit={!writable}
      >
        <SelectField
          name="status"
          label={t("storage.versioningStatus")}
          disabled={!writable}
          defaultValue={versioning.status ?? ""}
          options={[
            ...(versioning.status
              ? []
              : [{ value: "", label: t("storage.versioningOff") }]),
            { value: "Enabled", label: t("storage.versioningEnabled") },
            { value: "Suspended", label: t("storage.versioningSuspended") },
          ]}
        />
      </ActionForm>
      <DataTable
        id="bucket-lifecycle"
        columns={[
          { id: "prefix", header: t("storage.rulePrefix") },
          { id: "expiration", header: t("storage.ruleExpiration") },
          { id: "noncurrent", header: t("storage.ruleNoncurrent") },
          { id: "uploads", header: t("storage.ruleUploads") },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        rows={lifecycle.rules.map((rule, i) => ({
          id: `${i}:${rule.id}`,
          cells: {
            prefix: rule.prefix || t("storage.allKeys"),
            expiration: days(rule.expiration_days),
            noncurrent: days(rule.noncurrent_days),
            uploads: days(rule.abort_upload_days),
            actions: writable ? (
              <ActionForm
                action={removeLifecycleRule.bind(null, tenant, bucket, i)}
                submit={t("storage.removeRule")}
                confirm={t("storage.removeRuleConfirm")}
                icon={<Trash2Icon />}
                variant="destructive"
              />
            ) : null,
          },
        }))}
        empty={t("storage.noRules")}
      />
      {writable && (
        <ActionForm
          action={addLifecycleRule.bind(null, tenant, bucket)}
          title={t("storage.addRule")}
          description={t("storage.addRuleHint")}
          submit={t("storage.addRule")}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <TextField
              name="prefix"
              label={t("storage.rulePrefix")}
              placeholder="tmp/"
              maxLength={1024}
            />
            <TextField
              name="expiration_days"
              type="number"
              min={1}
              label={t("storage.ruleExpiration")}
            />
            <TextField
              name="noncurrent_days"
              type="number"
              min={1}
              label={t("storage.ruleNoncurrent")}
            />
            <TextField
              name="abort_upload_days"
              type="number"
              min={1}
              label={t("storage.ruleUploads")}
            />
          </div>
        </ActionForm>
      )}
    </>
  )
}
