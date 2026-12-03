import { AppSidebar } from "@/components/shell/app-sidebar"
import { SiteHeader } from "@/components/shell/site-header"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { getMe } from "@/lib/session"

/** The signed-in console: inset sidebar and the page as a card next to it. */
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
        <SiteHeader me={me} />
        <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 p-4 md:p-6 lg:p-8">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
