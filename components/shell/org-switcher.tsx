"use client"

import { CheckIcon, ChevronsUpDownIcon } from "lucide-react"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { useI18n } from "@/lib/i18n/client"
import type { Me } from "@/lib/types"

const DOTS = [
  "from-emerald-400 to-teal-600",
  "from-sky-400 to-indigo-600",
  "from-amber-400 to-rose-600",
  "from-fuchsia-400 to-violet-600",
]

/**
 * The organization at the top of the sidebar (or, `plain`, in the header of a create page);
 * choosing another opens its first tenant.
 */
export function OrgSwitcher({
  me,
  current,
  plain,
}: {
  me: Me
  current?: string
  plain?: boolean
}) {
  const { t } = useI18n()
  const orgs = me.organizations
  const active =
    orgs.find((o) => o.tenants.some((e) => e.tenant.id === current)) ?? orgs[0]
  const dot = (index: number) =>
    `size-5 shrink-0 rounded-full bg-gradient-to-br ${DOTS[index % DOTS.length]}`
  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          plain ? (
            <Button variant="ghost" className="gap-2.5 px-2 font-medium" />
          ) : (
            <SidebarMenuButton
              size="lg"
              className="group-data-[collapsible=icon]:justify-center data-popup-open:bg-sidebar-accent"
            />
          )
        }
      >
        <span className={dot(Math.max(0, orgs.indexOf(active)))} />
        <span className="truncate font-medium group-data-[collapsible=icon]:hidden">
          {active?.organization.name ?? "opngw"}
        </span>
        <ChevronsUpDownIcon
          className={
            plain
              ? "text-muted-foreground"
              : "ml-auto group-data-[collapsible=icon]:hidden"
          }
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-64" align="start">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t("settings.organizations")}</DropdownMenuLabel>
          {orgs.map((o, index) => {
            const first = o.tenants[0]
            return (
              <DropdownMenuItem
                key={o.organization.id}
                disabled={!first}
                render={
                  <Link
                    href={first ? `/t/${first.tenant.id}` : "/settings/tenants"}
                  />
                }
              >
                <span className={dot(index)} />
                <span className="truncate">{o.organization.name}</span>
                {o === active && <CheckIcon className="ml-auto" />}
              </DropdownMenuItem>
            )
          })}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/settings/tenants" />}>
          {t("tenants.all")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
  if (plain) return menu
  return (
    <SidebarMenu>
      <SidebarMenuItem>{menu}</SidebarMenuItem>
    </SidebarMenu>
  )
}
