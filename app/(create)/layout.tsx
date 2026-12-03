import { CreateContext } from "@/components/page/create-context"
import { getMe } from "@/lib/session"

/** Create flows: full pages of their own, signed in, without the sidebar. */
export default async function CreateLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const me = await getMe()
  return <CreateContext me={me}>{children}</CreateContext>
}
