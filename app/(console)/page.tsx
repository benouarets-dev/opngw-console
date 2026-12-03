import { redirect } from "next/navigation"

import { getMe } from "@/lib/session"

/** The console's start: the first tenant, else the account settings. */
export default async function Home() {
  const me = await getMe()
  const first = me.organizations.flatMap((o) => o.tenants)[0]
  redirect(first ? `/t/${first.tenant.id}` : "/settings")
}
