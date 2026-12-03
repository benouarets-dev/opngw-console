import { AuthPreferences } from "@/components/auth/auth-preferences"
import { Logo } from "@/components/brand"
import { Card, CardFooter } from "@/components/ui/card"
import { getT } from "@/lib/i18n/server"

/** Sign-in pages: one centred card per task, language and theme below. No session needed. */
export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const t = await getT()
  return (
    <main className="relative flex min-h-svh flex-col items-center justify-center bg-muted/40 p-6 md:p-10">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_60%_55%_at_50%_0%,color-mix(in_oklch,var(--primary)_8%,transparent),transparent)]"
      />
      <div className="relative flex w-full max-w-sm flex-col gap-4">
        <Card className="gap-6 pt-8 shadow-sm [--card-spacing:--spacing(6)] [&_form>button[type=submit]]:w-full">
          {children}
          <CardFooter className="justify-center gap-2 bg-muted/30 py-3 text-xs text-muted-foreground">
            <span>{t("auth.securedBy")}</span>
            <Logo className="h-3 opacity-80" />
          </CardFooter>
        </Card>
        <AuthPreferences />
      </div>
    </main>
  )
}
