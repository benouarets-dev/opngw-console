"use client"

import { ChevronRightIcon, type LucideIcon } from "lucide-react"

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar"

/** A page of the navigation. */
export interface AppNavLink {
  href: string
  label: string
  /** Further path prefixes that belong to this link (wizards, detail pages elsewhere). */
  match?: string[]
  /** Active only on exactly this path, not on the pages under it (an overview). */
  exact?: boolean
  /** A count or "New" on the right of the entry (top-level entries). */
  badge?: React.ReactNode
}

/** An entry of the sidebar: a page, or a group of pages that folds in and out. */
export interface AppNavItem extends AppNavLink {
  icon: LucideIcon
  children?: AppNavLink[]
}

const under = (pathname: string, path: string) =>
  pathname === path ||
  pathname.startsWith(path.endsWith("/") ? path : `${path}/`)

/** The entry and page that match the path best (the longest matching prefix). */
export function activeLink(
  groups: AppNavItem[][],
  pathname: string
): { item: AppNavItem; link: AppNavLink } | undefined {
  let best: { item: AppNavItem; link: AppNavLink; length: number } | undefined
  for (const item of groups.flat()) {
    for (const link of item.children ?? [item]) {
      for (const path of [link.href, ...(link.match ?? [])]) {
        const hit = link.exact ? pathname === path : under(pathname, path)
        if (hit && (!best || path.length > best.length))
          best = { item, link, length: path.length }
      }
    }
  }
  return best && { item: best.item, link: best.link }
}

export interface AppSidebarLabels {
  /** Accessible name of the navigation landmark. */
  nav: string
}

export const APP_SIDEBAR_LABELS: AppSidebarLabels = {
  nav: "Main",
}

/**
 * The console's sidebar (Vercel / Supabase style): a header slot (organization switcher), groups of
 * entries divided by lines — entries with pages fold them in and out, the active one open — and a
 * footer slot (user menu). It collapses to icons (⌘/Ctrl B or the rail); collapsed, an entry with
 * pages links to its first page instead of folding, since the pages are hidden. On phones it is a
 * sheet. Entries are links and buttons in a `nav` landmark, so Tab and Enter work throughout; the
 * active page carries `aria-current="page"`. The current path comes in as `pathname` (e.g.
 * `usePathname()`), links render with `linkAs` (e.g. Next.js `Link`, default `<a>`). Place it in
 * a shadcn `SidebarProvider`.
 */
export function AppSidebar({
  groups,
  pathname,
  header,
  footer,
  linkAs: LinkAs = "a",
  collapsible = "icon",
  labels: custom,
  className,
}: {
  /** Groups of entries; a line divides the groups. */
  groups: AppNavItem[][]
  /** The current path, e.g. `usePathname()`. */
  pathname: string
  /** At the top, e.g. an `OrgSwitcher`. */
  header?: React.ReactNode
  /** At the bottom, e.g. a `UserMenu`. */
  footer?: React.ReactNode
  /** The link component, e.g. Next.js `Link`. */
  linkAs?: React.ElementType
  /** How it collapses: to icons, off the canvas, or not at all. */
  collapsible?: "icon" | "offcanvas" | "none"
  /** Texts; see `APP_SIDEBAR_LABELS`. */
  labels?: Partial<AppSidebarLabels>
  className?: string
}) {
  const labels = { ...APP_SIDEBAR_LABELS, ...custom }
  const active = activeLink(groups, pathname)
  const { state, isMobile } = useSidebar()
  const iconOnly = state === "collapsed" && !isMobile && collapsible === "icon"
  const link = (href: string, current: boolean) => (
    <LinkAs href={href} aria-current={current ? "page" : undefined} />
  )
  return (
    <Sidebar
      collapsible={collapsible}
      data-slot="app-sidebar"
      className={className}
    >
      {header && (
        <SidebarHeader className="h-14 justify-center border-b py-0">
          {header}
        </SidebarHeader>
      )}
      <SidebarContent>
        <nav aria-label={labels.nav} className="contents">
          {groups.map((group, index) => (
            <div key={index} className="contents">
              {index > 0 && <SidebarSeparator className="mx-0" />}
              <SidebarGroup>
                <SidebarMenu>
                  {group.map((item) =>
                    item.children && !iconOnly ? (
                      <Collapsible
                        key={item.label}
                        defaultOpen={active?.item === item}
                        className="group/collapsible"
                        render={<SidebarMenuItem />}
                      >
                        <CollapsibleTrigger
                          render={
                            <SidebarMenuButton
                              tooltip={item.label}
                              isActive={active?.item === item}
                            />
                          }
                        >
                          <item.icon aria-hidden />
                          <span>{item.label}</span>
                          <ChevronRightIcon
                            aria-hidden
                            className="ml-auto text-muted-foreground transition-transform duration-200 group-data-open/collapsible:rotate-90 motion-reduce:transition-none"
                          />
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <SidebarMenuSub>
                            {item.children.map((child) => (
                              <SidebarMenuSubItem key={child.href}>
                                <SidebarMenuSubButton
                                  isActive={active?.link === child}
                                  render={link(
                                    child.href,
                                    active?.link === child
                                  )}
                                >
                                  <span>{child.label}</span>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                            ))}
                          </SidebarMenuSub>
                        </CollapsibleContent>
                      </Collapsible>
                    ) : (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton
                          isActive={active?.item === item}
                          tooltip={item.label}
                          render={link(
                            item.children?.[0]?.href ?? item.href,
                            active?.link === item ||
                              (iconOnly && active?.item === item)
                          )}
                        >
                          <item.icon aria-hidden />
                          <span>{item.label}</span>
                        </SidebarMenuButton>
                        {item.badge !== undefined && (
                          <SidebarMenuBadge>{item.badge}</SidebarMenuBadge>
                        )}
                      </SidebarMenuItem>
                    )
                  )}
                </SidebarMenu>
              </SidebarGroup>
            </div>
          ))}
        </nav>
      </SidebarContent>
      {footer && <SidebarFooter>{footer}</SidebarFooter>}
      <SidebarRail />
    </Sidebar>
  )
}
