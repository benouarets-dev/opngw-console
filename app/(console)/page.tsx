import { redirect } from "next/navigation"

import { getMe } from "@/lib/session"

/** Opens the first tenant the user can access. */
export default async function Home() {
  const me = await getMe()
  const first = me.organizations.flatMap((o) => o.tenants)[0]
  redirect(first ? `/t/${first.tenant.id}` : "/settings")
}
