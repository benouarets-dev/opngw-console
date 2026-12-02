"use client"

import {
  BuildingIcon,
  ClockIcon,
  GlobeIcon,
  KeyRoundIcon,
  LockIcon,
  SlidersHorizontalIcon,
  UsersIcon,
  XIcon,
} from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import * as React from "react"

import { Button } from "@/components/ui/button"
import { UserAvatar } from "@/components/user-avatar"
import { useI18n } from "@/lib/i18n/client"
import type { Me } from "@/lib/types"
import { cn } from "@/lib/utils"

/**
 * Navigation of the settings popup, its close button (also Escape) and the signed-in user. Pages
 * inside the popup replace each other in the history, so closing returns to the console page it
 * was opened from.
 */
export function SettingsNav({ me }: { me: Me }) {
  const { t } = useI18n()
  const pathname = usePathname()
  const router = useRouter()
  const manages = me.organizations.some(
    (o) => o.role === "owner" || o.role === "admin"
  )
  const groups = [
    {
      label: t("settings.profile"),
      items: [
        {
          href: "/settings",
          label: t("settings.general"),
          icon: SlidersHorizontalIcon,
        },
        {
          href: "/settings/security",
          label: t("settings.security"),
          icon: LockIcon,
        },
        {
          href: "/settings/sessions",
          label: t("sessions.title"),
          icon: ClockIcon,
        },
        {
          href: "/settings/tokens",
          label: t("tokens.title"),
          icon: KeyRoundIcon,
        },
      ],
    },
    ...(me.organizations.length > 0
      ? [
          {
            label: t("settings.account"),
            items: [
              ...(manages
                ? [
                    {
                      href: "/settings/members",
                      label: t("settings.members"),
                      icon: UsersIcon,
                    },
                    {
                      href: "/settings/domains",
                      label: t("domains.title"),
                      icon: GlobeIcon,
                    },
                  ]
                : []),
              {
                href: "/settings/tenants",
                label: t("settings.tenants"),
                icon: BuildingIcon,
              },
            ],
          },
        ]
      : []),
  ]
  const close = React.useCallback(() => {
    if (window.history.length > 1) router.back()
    else router.push("/")
  }, [router])
  // Escape closes the popup (listener lives as long as the close button).
  const escape = React.useCallback(
    (node: HTMLButtonElement | null) => {
      if (!node) return
      const onKey = (event: KeyboardEvent) => {
        if (
          event.key === "Escape" &&
          !document.querySelector("[data-slot=create-dialog]")
        ) {
          close()
        }
      }
      document.addEventListener("keydown", onKey)
      return () => document.removeEventListener("keydown", onKey)
    },
    [close]
  )
  const links = groups.flatMap((g) => g.items)
  return (
    <>
      <nav
        aria-label={t("settings.title")}
        className="absolute inset-x-0 top-0 z-10 flex gap-1 overflow-x-auto border-b bg-sidebar p-2 pr-12 md:hidden"
      >
        {links.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            replace
            aria-current={pathname === item.href ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-lg px-3 py-1.5 text-sm whitespace-nowrap",
              pathname === item.href && "bg-sidebar-accent font-medium"
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      <nav
        aria-label={t("settings.title")}
        className="hidden w-64 shrink-0 flex-col border-r bg-sidebar md:flex"
      >
        <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-3 pt-6">
          {groups.map((group) => (
            <div key={group.label} className="flex flex-col gap-0.5">
              <p className="px-3 pb-1 text-xs font-medium text-muted-foreground">
                {group.label}
              </p>
              {group.items.map((item) => {
                const active = pathname === item.href
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    replace
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-9 items-center gap-2.5 rounded-lg px-3 text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-accent",
                      active && "bg-sidebar-accent font-medium"
                    )}
                  >
                    <item.icon className="size-4 text-muted-foreground" />
                    {item.label}
                  </Link>
                )
              })}
            </div>
          ))}
        </div>
        <div className="flex items-center gap-3 border-t p-4">
          <UserAvatar name={me.user.display_name} email={me.user.email} />
          <div className="grid min-w-0 text-sm leading-tight">
            <span className="truncate font-medium">{me.user.display_name}</span>
            <span className="truncate text-xs text-muted-foreground">
              {me.user.email}
            </span>
          </div>
        </div>
      </nav>
      <Button
        ref={escape}
        variant="ghost"
        size="icon-sm"
        className="absolute top-3 right-3 z-10 sm:top-6 sm:right-6"
        aria-label={t("common.close")}
        onClick={close}
      >
        <XIcon />
      </Button>
    </>
  )
}
