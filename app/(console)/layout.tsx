import { BookOpenIcon } from "lucide-react"

import { AppSidebar } from "@/components/app-sidebar"
import { HeaderBreadcrumb } from "@/components/header-breadcrumb"
import { UserMenu } from "@/components/user-menu"
import { Button } from "@/components/ui/button"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { getT } from "@/lib/i18n/server"
import { getMe } from "@/lib/session"

/** Documentation of the installation's version. */
const DOCS = "https://github.com/benouarets-dev/opngw/tree/main/docs/guides"

export default async function ConsoleLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [me, t] = await Promise.all([getMe(), getT()])
  return (
    <SidebarProvider>
      <AppSidebar me={me} />
      <SidebarInset>
        {/* Top bar like the Cloudflare dashboard: where you are on the left, help and account on
            the right. The sidebar toggles from its own footer; on phones from here. */}
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 px-4 backdrop-blur lg:px-6">
          <SidebarTrigger className="-ml-1 md:hidden" />
          <div className="min-w-0 flex-1">
            <HeaderBreadcrumb me={me} />
          </div>
          <Button
            variant="ghost"
            size="sm"
            nativeButton={false}
            render={<a href={DOCS} target="_blank" rel="noreferrer" />}
          >
            <BookOpenIcon />
            <span className="hidden sm:inline">{t("nav.docs")}</span>
          </Button>
          <UserMenu me={me} />
        </header>
        <main className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
