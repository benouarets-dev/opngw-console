import { ConsoleFrame } from "@/components/shell/console-frame"
import { getMe } from "@/lib/session"

/** The signed-in console: top bar, section tabs, sub-navigation and the page. */
export default async function ConsoleLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const me = await getMe()
  return <ConsoleFrame me={me}>{children}</ConsoleFrame>
}
