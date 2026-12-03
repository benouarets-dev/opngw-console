import type { Metadata } from "next"

import { LiveDashboard } from "@/components/observe/live-dashboard"
import { PageHeader } from "@/components/page/page-header"
import { StatusBadge } from "@/components/page/status-badge"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { LiveSnapshot } from "@/lib/types"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("live.title") }
}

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
        title={t("live.title")}
        description={t("live.hint")}
        badge={
          <StatusBadge tone="success" pulse>
            {t("live.title")}
          </StatusBadge>
        }
      />
      <LiveDashboard tenant={tenant} initial={initial} />
    </>
  )
}
