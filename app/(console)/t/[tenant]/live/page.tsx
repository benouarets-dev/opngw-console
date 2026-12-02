import { ActivityIcon } from "lucide-react"
import type { Metadata } from "next"

import { LiveDashboard } from "@/components/live-dashboard"
import { PageHeader } from "@/components/page-header"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { LiveSnapshot } from "@/lib/types"

export const metadata: Metadata = { title: "Live" }

/** Real-time metrics of the tenant (ADR-0041), updated every two seconds. */
export default async function LivePage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  await getTenant(tenant)
  const [t, initial] = await Promise.all([
    getT(),
    load<LiveSnapshot>(`/tenants/${tenant}/live?window=60`),
  ])
  return (
    <>
      <PageHeader
        icon={ActivityIcon}
        title={t("live.title")}
        description={t("live.hint")}
      />
      <LiveDashboard tenant={tenant} initial={initial} />
    </>
  )
}
