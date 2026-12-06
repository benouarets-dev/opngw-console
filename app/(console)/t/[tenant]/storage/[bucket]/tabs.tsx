import { LinkTabs } from "@/components/app/link-tabs"
import { getT } from "@/lib/i18n/server"

/** Objects, policy and settings of a bucket. */
export async function BucketTabs({
  tenant,
  bucket,
  value,
}: {
  tenant: string
  bucket: string
  value: "objects" | "policy" | "settings"
}) {
  const t = await getT()
  const base = `/t/${tenant}/storage/${encodeURIComponent(bucket)}`
  return (
    <LinkTabs
      value={value}
      label={bucket}
      tabs={[
        { value: "objects", label: t("storage.objects"), href: base },
        {
          value: "policy",
          label: t("storage.policy"),
          href: `${base}/policy`,
        },
        {
          value: "settings",
          label: t("storage.settings"),
          href: `${base}/settings`,
        },
      ]}
    />
  )
}
