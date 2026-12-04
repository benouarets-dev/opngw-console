"use client"

import { BookOpenIcon, SettingsIcon } from "lucide-react"
import Link from "next/link"
import { useParams, usePathname, useRouter } from "next/navigation"

import { setLocale, signOut } from "@/app/actions"
import { OrgSwitcher } from "@/components/app/org-switcher"
import {
  type AppNavItem,
  AppSidebar,
  activeLink,
} from "@/components/opngw/app-sidebar"
import { HelpButtons } from "@/components/opngw/help-buttons"
import {
  SearchCommand,
  type SearchItem,
} from "@/components/opngw/search-command"
import { ShortcutsDialog } from "@/components/opngw/shortcuts-dialog"
import { TopBar } from "@/components/opngw/top-bar"
import { UserMenu } from "@/components/opngw/user-menu"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { useI18n } from "@/lib/i18n/client"
import { type NavItem, accountItem, tenantNav } from "@/lib/nav"
import type { Me } from "@/lib/types"

/** The guides of opngw. */
export const DOCS_URL =
  "https://github.com/benouarets-dev/opngw/tree/main/docs/guides"

const LANGUAGES = [
  { value: "en", label: "English", flag: "🇬🇧" },
  { value: "de", label: "Deutsch", flag: "🇩🇪" },
]

/** A tenant's home and the account's first page match only themselves, not the pages below. */
const home = (href: string) => /^\/t\/[^/]+$/.test(href) || href === "/settings"

/**
 * The frame of the console from the @opngw/ui shell items: the sidebar with the organization
 * switcher, the tenant's navigation and the account, the person at the bottom; the top bar with
 * the account's pages (outside a tenant), the page's name, "Create new" (in a tenant), ⌘K search,
 * the "?" shortcuts list and the help buttons. App glue only: navigation, texts and actions of
 * this app go in as props.
 */
export function ConsoleShell({
  me,
  children,
}: {
  me: Me
  children: React.ReactNode
}) {
  const { t, locale } = useI18n()
  const { tenant } = useParams<{ tenant?: string }>()
  const pathname = usePathname()
  const router = useRouter()
  const translate = (groups: NavItem[][]): AppNavItem[][] =>
    groups.map((group) =>
      group.map((item) => ({
        ...item,
        label: t(item.label),
        exact: home(item.href),
        children: item.children?.map((link) => ({
          ...link,
          label: t(link.label),
          exact: home(link.href),
        })),
      }))
    )
  const tenants = me.organizations.flatMap((o) =>
    o.tenants.map((e) => ({ org: o.organization, ...e }))
  )
  const orgAdmin = me.organizations.some(
    (o) => o.role === "owner" || o.role === "admin"
  )
  // The tenant of the page; the sidebar falls back to the first one on account pages.
  const entry = tenants.find((e) => e.tenant.id === tenant)
  const sidebarEntry = entry ?? tenants[0]
  const base = entry ? `/t/${entry.tenant.id}` : undefined
  const sidebar = translate([
    ...(sidebarEntry
      ? tenantNav(`/t/${sidebarEntry.tenant.id}`, sidebarEntry.role === "admin")
      : []),
    [accountItem(orgAdmin)],
  ])
  const pages = translate([
    ...(entry && base ? tenantNav(base, entry.role === "admin") : []),
    [accountItem(orgAdmin)],
  ])
  // The page's name also for account pages a member cannot open from the menu.
  const active = activeLink(
    translate([
      ...(entry && base ? tenantNav(base, entry.role === "admin") : []),
      [accountItem(true)],
    ]),
    pathname
  )
  const search: SearchItem[] = [
    ...pages.flat().flatMap((item) =>
      (item.children ?? [item]).map((link) => ({
        title: item.children ? `${item.label} › ${link.label}` : link.label,
        href: link.href,
        section: entry?.tenant.name ?? t("nav.account"),
      }))
    ),
    ...tenants
      .filter((e) => e.tenant.id !== entry?.tenant.id)
      .map((e) => ({
        title: `${e.tenant.name} (${e.org.name})`,
        href: `/t/${e.tenant.id}`,
        section: t("search.tenants"),
      })),
  ]
  const account = pages.at(-1)?.[0]
  const create = base
    ? [
        { label: t("apps.new"), href: `${base}/applications` },
        { label: t("databases.newSqlite"), href: `${base}/databases` },
        {
          label: t("databases.newPostgres"),
          href: `${base}/databases?tab=postgres`,
        },
        { label: t("storage.newBucket"), href: `${base}/storage` },
        { label: t("apiKeys.new"), href: `${base}/api-keys` },
      ]
    : []
  const language = async (value: string) => {
    const form = new FormData()
    form.set("locale", value)
    await setLocale(form)
    router.refresh()
  }
  return (
    <SidebarProvider>
      <AppSidebar
        groups={sidebar}
        pathname={pathname}
        linkAs={Link}
        header={<OrgSwitcher me={me} current={sidebarEntry?.tenant.id} />}
        footer={
          <UserMenu
            user={{ name: me.user.display_name, email: me.user.email }}
            links={[
              {
                label: t("nav.account"),
                href: "/settings",
                icon: SettingsIcon,
              },
              {
                label: t("nav.docs"),
                href: DOCS_URL,
                icon: BookOpenIcon,
                external: true,
              },
            ]}
            languages={LANGUAGES}
            locale={locale}
            onLocaleChange={language}
            onSignOut={signOut}
            linkAs={Link}
            labels={{
              theme: t("nav.themeLabel"),
              system: t("settings.themeSystem"),
              light: t("settings.themeLight"),
              dark: t("settings.themeDark"),
              language: t("nav.language"),
              signOut: t("nav.signOut"),
            }}
          />
        }
      />
      <SidebarInset>
        <TopBar
          title={active?.link.label}
          live={pathname.endsWith("/live")}
          area={
            entry
              ? undefined
              : {
                  label: t("nav.account"),
                  links: account?.children ?? [],
                  current: active?.link.href,
                }
          }
          create={create}
          createLabel={t("nav.createNew")}
          linkAs={Link}
        >
          <SearchCommand
            items={search}
            onNavigate={router.push}
            placeholder={t("search.placeholder")}
            empty={t("search.empty")}
          />
          <ShortcutsDialog
            labels={{
              title: t("shortcuts.title"),
              hint: t("shortcuts.hint"),
              search: t("shortcuts.search"),
              listSearch: t("shortcuts.listSearch"),
              theme: t("shortcuts.theme"),
              help: t("shortcuts.help"),
              close: t("shortcuts.close"),
            }}
          />
          <HelpButtons
            docsUrl={DOCS_URL}
            docsLabel={t("nav.docs")}
            agentLabel={t("nav.agent")}
            agentHint={t("nav.agentSoon")}
          />
        </TopBar>
        {children}
      </SidebarInset>
    </SidebarProvider>
  )
}
