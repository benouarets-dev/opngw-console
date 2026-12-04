import { LinkTabs } from "@/components/page/link-tabs"
import { getT } from "@/lib/i18n/server"

/** Objects and settings of a bucket. */
export async function BucketTabs({
  tenant,
  bucket,
  value,
}: {
  tenant: string
  bucket: string
  value: "objects" | "settings"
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
          value: "settings",
          label: t("storage.settings"),
          href: `${base}/settings`,
        },
      ]}
    />
  )
}
