import { RocketIcon } from "lucide-react"
import Link from "next/link"
import { redirect } from "next/navigation"

import { PageHeader } from "@/components/page-header"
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
        name: `${o.organization.name} / ${e.tenant.name}`,
      }))
  )
  const params = new URLSearchParams(
    Object.entries(query).filter((e): e is [string, string] => !!e[1])
  )
  if (tenants.length === 1) redirect(`/t/${tenants[0].id}/deploy?${params}`)
  return (
    <>
      <PageHeader
        icon={RocketIcon}
        title={t("deploy.title")}
        description={t("deploy.pickTenant")}
      />
      <ul className="flex flex-col gap-2">
        {tenants.map((tenant) => (
          <li key={tenant.id}>
            <Link
              className="underline"
              href={`/t/${tenant.id}/deploy?${params}`}
            >
              {tenant.name}
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
