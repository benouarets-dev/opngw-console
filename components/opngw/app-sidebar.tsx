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
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  SidebarSeparator,
} from "@/components/ui/sidebar"

/** A page of the navigation. */
export interface AppNavLink {
  href: string
  label: string
  /** Further path prefixes that belong to this link (wizards, detail pages elsewhere). */
  match?: string[]
  /** Active only on exactly this path, not on the pages under it (an overview). */
  exact?: boolean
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

/**
 * The console's sidebar (Vercel / Supabase style): a header slot (organization switcher), groups of
 * entries divided by lines — entries with pages fold them in and out, the active one open — and a
 * footer slot (user menu). It collapses to icons. The current path comes in as `pathname` (e.g.
 * `usePathname()`), links render with `linkAs` (e.g. Next.js `Link`, default `<a>`). Place it in
 * a shadcn `SidebarProvider`.
 */
export function AppSidebar({
  groups,
  pathname,
  header,
  footer,
  linkAs: LinkAs = "a",
}: {
  /** Groups of entries; a line divides the groups. */
  groups: AppNavItem[][]
  pathname: string
  header?: React.ReactNode
  footer?: React.ReactNode
  linkAs?: React.ElementType
}) {
  const active = activeLink(groups, pathname)
  return (
    <Sidebar collapsible="icon">
      {header && (
        <SidebarHeader className="h-14 justify-center border-b py-0">
          {header}
        </SidebarHeader>
      )}
      <SidebarContent>
        {groups.map((group, index) => (
          <div key={index} className="contents">
            {index > 0 && <SidebarSeparator className="mx-0" />}
            <SidebarGroup>
              <SidebarMenu>
                {group.map((item) =>
                  item.children ? (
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
                        <item.icon />
                        <span>{item.label}</span>
                        <ChevronRightIcon className="ml-auto text-muted-foreground transition-transform duration-200 group-data-open/collapsible:rotate-90" />
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <SidebarMenuSub>
                          {item.children.map((child) => (
                            <SidebarMenuSubItem key={child.href}>
                              <SidebarMenuSubButton
                                isActive={active?.link === child}
                                render={<LinkAs href={child.href} />}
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
                        render={<LinkAs href={item.href} />}
                      >
                        <item.icon />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                )}
              </SidebarMenu>
            </SidebarGroup>
          </div>
        ))}
      </SidebarContent>
      {footer && <SidebarFooter>{footer}</SidebarFooter>}
      <SidebarRail />
    </Sidebar>
  )
}
