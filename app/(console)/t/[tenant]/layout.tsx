import { PauseCircleIcon } from "lucide-react"

import { DeletionBanner } from "@/components/deletion/deletion-banner"
import { DeletionProvider } from "@/components/deletion/deletion-context"
import { EmptyState } from "@/components/opngw/empty-state"
import { ApiError, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import type { DeletionView } from "@/lib/types"

/** The deletion that covers the tenant (its own or its organization's), or null. */
async function deletionOf(tenant: string): Promise<DeletionView | null> {
  try {
    return await load<DeletionView>(
      `/tenants/${encodeURIComponent(tenant)}/deletion`
    )
  } catch (error) {
    // 404: none; anything else (older API, no access) must not break the tenant's pages.
    if (error instanceof ApiError) return null
    throw error
  }
}

/**
 * Every page of a tenant: a scheduled deletion shows as a banner above the page (opngw ADR-0164
 * addendum). A suspended tenant answers its API with 423, so its pages are not rendered at all:
 * the banner and an explanation take their place (the error page covers a suspension that
 * starts while a page loads).
 */
export default async function TenantLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [deletion, t, locale] = await Promise.all([
    deletionOf(tenant),
    getT(),
    getLocale(),
  ])
  return (
    <DeletionProvider value={deletion}>
      {deletion && <DeletionBanner t={t} locale={locale} deletion={deletion} />}
      {deletion?.suspend ? (
        <EmptyState
          icon={PauseCircleIcon}
          variant="permission"
          title={t("deletion.suspendedTitle")}
          description={t("deletion.suspendedPage")}
        />
      ) : (
        children
      )}
    </DeletionProvider>
  )
}
