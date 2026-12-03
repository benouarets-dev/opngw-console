"use client"

import Link from "next/link"
import { useParams, usePathname } from "next/navigation"

import { Mark } from "@/components/brand"
import { ScopeSwitcher } from "@/components/shell/scope-switcher"
import { SearchCommand, type SearchItem } from "@/components/shell/search-command"
import { UserMenu } from "@/components/shell/user-menu"
import { Separator } from "@/components/ui/separator"
import { useI18n } from "@/lib/i18n/client"
import {
  accountSections,
  currentPage,
  currentSection,
  tenantSections,
} from "@/lib/nav"
import type { Me } from "@/lib/types"
import { cn } from "@/lib/utils"

/**
 * The console's frame (Vercel style): a top bar with the mark, the organization/tenant switcher,
 * the quick search and the account menu; the sections as tabs below it; the pages of a section as a
 * sub-navigation on the left of the content.
 */
export function ConsoleFrame({
  me,
  children,
}: {
  me: Me
  children: React.ReactNode
}) {
  const { t } = useI18n()
  const pathname = usePathname()
  const { tenant } = useParams<{ tenant?: string }>()
  const tenants = me.organizations.flatMap((o) =>
    o.tenants.map((e) => ({ org: o.organization, ...e }))
  )
  const entry = tenant ? tenants.find((e) => e.tenant.id === tenant) : undefined
  const orgAdmin = me.organizations.some(
    (o) => o.role === "owner" || o.role === "admin"
  )
  const sections = entry
    ? tenantSections(`/t/${entry.tenant.id}`, entry.role === "admin")
    : accountSections(orgAdmin)
  const section = currentSection(sections, pathname)
  const page = section ? currentPage(section, pathname) : undefined

  const search: SearchItem[] = [
    ...sections.flatMap((s) =>
      s.pages.map((p) => ({
        title: p.label === s.label ? t(p.label) : `${t(s.label)} › ${t(p.label)}`,
        href: p.href,
        section: entry?.tenant.name ?? t("nav.account"),
      }))
    ),
    ...(entry
      ? accountSections(orgAdmin)[0].pages.map((p) => ({
          title: t(p.label),
          href: p.href,
          section: t("nav.account"),
        }))
      : []),
    ...tenants
      .filter((e) => e.tenant.id !== entry?.tenant.id)
      .map((e) => ({
        title: `${e.tenant.name} (${e.org.name})`,
        href: `/t/${e.tenant.id}`,
        section: t("search.tenants"),
      })),
  ]

  const subNav = section && section.pages.length > 1
  return (
    <div className="flex min-h-svh flex-col bg-background">
      <header className="sticky top-0 z-30 border-b bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/60">
        <div className="flex h-14 w-full items-center gap-2 px-4 lg:px-6">
          <Link
            href="/"
            aria-label={t("nav.home")}
            className="flex items-center rounded-md p-1 hover:bg-accent"
          >
            <Mark className="h-5" />
          </Link>
          <Separator
            orientation="vertical"
            className="mx-1 h-5 rotate-[20deg] data-vertical:h-5"
          />
          <ScopeSwitcher me={me} current={entry?.tenant.id} />
          <div className="ml-auto flex items-center gap-2">
            <SearchCommand items={search} />
            <UserMenu user={me.user} />
          </div>
        </div>
        <nav
          aria-label={t("nav.manage")}
          className="flex w-full gap-1 overflow-x-auto overflow-y-hidden px-2 [scrollbar-width:none] lg:px-4 [&::-webkit-scrollbar]:hidden"
        >
          {sections.map((s) => {
            const active = s.key === section?.key
            return (
              <Link
                key={s.key}
                href={s.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative shrink-0 rounded-md px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground",
                  "after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full",
                  active && "font-medium text-foreground after:bg-foreground"
                )}
              >
                {t(s.label)}
              </Link>
            )
          })}
        </nav>
      </header>
      <div
        className={cn(
          "w-full flex-1 px-4 py-8 lg:px-6 lg:py-10",
          subNav && "grid gap-8 lg:grid-cols-[13rem_minmax(0,1fr)]"
        )}
      >
        {subNav && section && (
          <nav aria-label={t(section.label)} className="lg:sticky lg:top-32 lg:self-start">
            <ul className="flex gap-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none] lg:flex-col [&::-webkit-scrollbar]:hidden">
              {section.pages.map((p) => {
                const active = p.href === page?.href
                return (
                  <li key={p.href} className="shrink-0">
                    <Link
                      href={p.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "block rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
                        active && "bg-accent font-medium text-foreground"
                      )}
                    >
                      {t(p.label)}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </nav>
        )}
        <main className="flex min-w-0 flex-col gap-8">{children}</main>
      </div>
    </div>
  )
}
