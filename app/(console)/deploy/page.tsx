import { BuildingIcon, ChevronRightIcon, LockIcon } from "lucide-react"
import Link from "next/link"
import { redirect } from "next/navigation"

import { EmptyState } from "@/components/opngw/empty-state"
import { PageHeader } from "@/components/opngw/page-header"
import { Card } from "@/components/ui/card"
import { getT } from "@/lib/i18n/server"
import { canWrite, getMe } from "@/lib/session"

/** `/deploy?repository=…` from a "Deploy to opngw" link: pick the tenant (or go straight there). */
export default async function DeployLink({
  searchParams,
}: {
  searchParams: Promise<{ repository?: string; branch?: string; path?: string }>
}) {
  const query = await searchParams
  const [me, t] = await Promise.all([getMe(), getT()])
  const tenants = me.organizations.flatMap((o) =>
    o.tenants
      .filter((e) => canWrite(e))
      .map((e) => ({
        id: e.tenant.id,
        organization: o.organization.name,
        name: e.tenant.name,
      }))
  )
  const params = new URLSearchParams(
    Object.entries(query).filter((e): e is [string, string] => !!e[1])
  )
  if (tenants.length === 1) redirect(`/t/${tenants[0].id}/deploy?${params}`)
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <PageHeader
        title={t("deploy.title")}
        description={t("deploy.pickTenant")}
      />
      {tenants.length === 0 ? (
        <EmptyState icon={LockIcon} title={t("deploy.readOnly")} />
      ) : (
        <Card className="gap-0 py-0">
          <ul className="divide-y">
            {tenants.map((tenant) => (
              <li key={tenant.id}>
                <Link
                  href={`/t/${tenant.id}/deploy?${params}`}
                  className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
                >
                  <span className="flex size-8 items-center justify-center rounded-md border bg-muted/50">
                    <BuildingIcon className="size-4 text-muted-foreground" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">{tenant.name}</span>
                    <span className="truncate text-muted-foreground">
                      {tenant.organization}
                    </span>
                  </span>
                  <ChevronRightIcon className="size-4 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
