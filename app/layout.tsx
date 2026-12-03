import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { headers } from "next/headers"

// Sonner injects its CSS with an inline <style> at runtime, which the CSP blocks; ship it as a file.
import "sonner/dist/styles.css"
import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { I18nProvider } from "@/lib/i18n/client"
import { getLocale } from "@/lib/i18n/server"
import { cn } from "@/lib/utils"

// Geist for text and code (shadcn/ui's default). next/font downloads them at build time and serves
// them from this origin (no runtime calls).
const fontSans = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
})
const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
})

export const metadata: Metadata = {
  title: { default: "opngw console", template: "%s · opngw" },
  robots: { index: false, follow: false },
  icons: {
    icon: [
      {
        url: "/brand/opngw-icon-black.png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/brand/opngw-icon-white.png",
        media: "(prefers-color-scheme: dark)",
      },
    ],
  },
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const nonce = (await headers()).get("x-nonce") ?? undefined
  const locale = await getLocale()
  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={cn(
        "antialiased",
        fontSans.variable,
        fontMono.variable,
        "font-sans"
      )}
    >
      <body>
        <ThemeProvider nonce={nonce}>
          <I18nProvider locale={locale}>
            <TooltipProvider>
              {children}
              <Toaster position="top-right" />
            </TooltipProvider>
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
