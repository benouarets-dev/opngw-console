import { CreateFlow, type CreateStep } from "@/components/page/create-flow"
import { CheckboxField, TextField } from "@/components/page/fields"
import { FieldSet } from "@/components/ui/field"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { StorageBucket } from "@/lib/types"

import { createKey } from "@/app/(console)/t/[tenant]/storage/actions"

/** A new S3 access key of the object storage; the secret is shown once on this page. */
export default async function NewStorageKeyPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ organization, entry }, t, buckets] = await Promise.all([
    getTenant(tenant),
    getT(),
    // An access key lists at most 100 buckets.
    load<{ buckets: StorageBucket[]; total: number }>(
      `/tenants/${tenant}/storage/buckets?limit=100`
    ),
  ])
  const steps: CreateStep[] = [
    {
      value: "key",
      label: t("common.name"),
      description: t("storage.newKeyHint"),
      content: (
        <>
          <TextField
            name="name"
            label={t("common.name")}
            required
            maxLength={100}
            placeholder="uploads"
          />
          <CheckboxField
            name="write"
            label={t("storage.write")}
            description={t("storage.writeHint")}
          />
        </>
      ),
    },
  ]
  if (buckets.buckets.length > 0) {
    steps.push({
      value: "buckets",
      label: t("storage.buckets"),
      content: (
        <FieldSet className="gap-3">
          {buckets.buckets.map((b) => (
            <CheckboxField
              key={b.id}
              id={`bucket-${b.id}`}
              name="buckets"
              value={b.name}
              label={<code className="font-mono">{b.name}</code>}
            />
          ))}
        </FieldSet>
      ),
    })
  }
  return (
    <CreateFlow
      title={t("storage.newKey")}
      description={t("storage.keysHint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={createKey.bind(null, tenant)}
      submit={t("common.create")}
      cancelHref={`/t/${tenant}/storage/keys`}
      steps={steps}
    />
  )
}
