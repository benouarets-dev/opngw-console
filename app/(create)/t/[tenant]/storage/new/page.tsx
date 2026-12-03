import { CreateFlow } from "@/components/page/create-flow"
import { TextField } from "@/components/page/fields"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"

import { createBucket } from "@/app/(console)/t/[tenant]/storage/actions"

/** A new bucket of the object storage. */
export default async function NewBucketPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ organization, entry }, t] = await Promise.all([
    getTenant(tenant),
    getT(),
  ])
  return (
    <CreateFlow
      title={t("storage.newBucket")}
      description={t("storage.hint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={createBucket.bind(null, tenant)}
      submit={t("common.create")}
      cancelHref={`/t/${tenant}/storage`}
      steps={[
        {
          value: "name",
          label: t("common.name"),
          description: t("storage.bucketNameHint"),
          content: (
            <TextField
              name="name"
              label={t("common.name")}
              required
              minLength={3}
              maxLength={63}
              pattern="[a-z0-9]([a-z0-9-]*[a-z0-9])?"
              placeholder="media"
              className="font-mono"
            />
          ),
        },
      ]}
    />
  )
}
