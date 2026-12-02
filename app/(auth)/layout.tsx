import { OpngwLogo } from "@/components/brand-mark"
import { AuthPreferences } from "@/components/auth-preferences"
import { getT } from "@/lib/i18n/server"

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const t = await getT()
  return (
    <main className="relative flex h-svh flex-col items-center justify-center overflow-y-auto bg-background px-4 py-2 sm:px-12 sm:py-3">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_65%_55%_at_50%_0%,color-mix(in_oklch,var(--primary)_7%,transparent),transparent)]" />
      <div className="relative my-auto w-full max-w-[400px]">
        <div className="pointer-events-none absolute top-2 right-full z-0 hidden h-8 w-max origin-bottom-right -rotate-90 items-center gap-2 rounded-t-lg bg-primary px-3.5 text-[0.7rem] font-medium tracking-[0.01em] whitespace-nowrap text-white shadow-[0_-2px_10px_rgba(0,0,0,0.12)] select-none min-[480px]:inline-flex">
          <span className="shrink-0 opacity-95">{t("auth.securedBy")}</span>
          <OpngwLogo size="xs" lightInk="white" darkInk="white" />
        </div>
        <div className="relative z-10 w-full overflow-hidden rounded-[calc(var(--radius)*2.2)] border border-border/80 bg-card shadow-[0_20px_50px_-12px_rgba(0,0,0,0.08),0_4px_12px_-2px_rgba(0,0,0,0.04)] dark:border-white/[0.08] dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.65),0_0_0_1px_rgba(255,255,255,0.04)] [&_form>button[type=submit]]:w-full">
          {children}
          <div className="flex items-center justify-center gap-2 border-t border-border/60 px-6 py-3.5 text-xs text-muted-foreground/85 min-[480px]:hidden dark:border-white/[0.06]">
            <span>{t("auth.securedBy")}</span>
            <OpngwLogo size="sm" className="opacity-85" />
          </div>
        </div>
        <div className="relative mt-3">
          <AuthPreferences />
        </div>
      </div>
    </main>
  )
}
