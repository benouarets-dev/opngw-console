import { AppSidebar } from "@/components/shell/app-sidebar"
import { TopBar } from "@/components/shell/top-bar"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { getMe } from "@/lib/session"

/** The signed-in console: the fixed sidebar, the top bar and the page at full width. */
export default async function ConsoleLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const me = await getMe()
  return (
    <SidebarProvider>
      <AppSidebar me={me} />
      <SidebarInset>
        <TopBar me={me} />
        <div className="flex w-full flex-1 flex-col gap-8 px-4 py-8 lg:px-8 lg:py-10">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
