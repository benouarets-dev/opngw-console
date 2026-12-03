import { getMe } from "@/lib/session"

/** Create flows: full pages of their own, signed in, without the sidebar. */
export default async function CreateLayout({
  children,
}: {
  children: React.ReactNode
}) {
  await getMe()
  return children
}
