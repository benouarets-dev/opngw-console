import { PageSkeleton } from "@/components/opngw/page-skeletons"
import { getT } from "@/lib/i18n/server"

/** While a page loads: the @opngw/ui table page skeleton (header, toolbar, rows). */
export default async function Loading() {
  const t = await getT()
  return <PageSkeleton type="table" labels={{ loading: t("common.loading") }} />
}
