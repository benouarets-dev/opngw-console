import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { headers } from "next/headers"
// Sonner's styles as a file: its runtime <style> injection is blocked by the CSP.
import "sonner/dist/styles.css"

import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { I18nProvider } from "@/lib/i18n/client"
import { getLocale } from "@/lib/i18n/server"
import { cn } from "@/lib/utils"

import "./globals.css"

// Fonts are downloaded at build time and served from this origin (no runtime calls).
const sans = Geist({ subsets: ["latin"], variable: "--font-geist-sans" })
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" })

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
  const [nonce, locale] = await Promise.all([
    headers().then((h) => h.get("x-nonce") ?? undefined),
    getLocale(),
  ])
  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={cn("font-sans antialiased", sans.variable, mono.variable)}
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
