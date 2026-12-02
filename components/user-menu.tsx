"use client"

import { LogOutIcon, MoonIcon, SettingsIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTheme } from "next-themes"

import { setLocale, signOut, signOutEverywhere } from "@/app/actions"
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
import { UserAvatar } from "@/components/user-avatar"
import { useI18n } from "@/lib/i18n/client"
import type { Me } from "@/lib/types"

/** Account menu on the right of the top bar: settings, theme, language, sign-out. */
export function UserMenu({ me }: { me: Me }) {
  const { t, locale } = useI18n()
  const { resolvedTheme, setTheme } = useTheme()
  const router = useRouter()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full"
            aria-label={t("nav.account")}
          />
        }
      >
        <UserAvatar
          name={me.user.display_name}
          email={me.user.email}
          size="sm"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-60" align="end">
        <div className="flex items-center gap-2.5 px-2 py-1.5 text-left text-sm">
          <UserAvatar name={me.user.display_name} email={me.user.email} />
          <div className="grid min-w-0 leading-tight">
            <span className="truncate font-medium">{me.user.display_name}</span>
            <span className="truncate text-xs text-muted-foreground">
              {me.user.email}
            </span>
          </div>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem render={<Link href="/settings" />}>
            <SettingsIcon />
            {t("nav.settings")}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() =>
              setTheme(resolvedTheme === "dark" ? "light" : "dark")
            }
          >
            <MoonIcon />
            {t("nav.theme")}
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t("nav.language")}</DropdownMenuLabel>
          {(["de", "en"] as const).map((l) => (
            <DropdownMenuItem
              key={l}
              disabled={l === locale}
              onClick={() => {
                const data = new FormData()
                data.set("locale", l)
                void setLocale(data).then(() => router.refresh())
              }}
            >
              {l === "de" ? "Deutsch" : "English"}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => void signOut()}>
          <LogOutIcon />
          {t("nav.signOut")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => void signOutEverywhere()}>
          <LogOutIcon />
          {t("nav.signOutEverywhere")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
