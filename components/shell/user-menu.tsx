"use client"

import {
  ArrowUpRightIcon,
  BookOpenIcon,
  ChevronsUpDownIcon,
  LanguagesIcon,
  LogOutIcon,
  MonitorIcon,
  MoonIcon,
  SettingsIcon,
  SunIcon,
  SunMoonIcon,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTheme } from "next-themes"

import { setLocale, signOut } from "@/app/actions"
import { DOCS_URL } from "@/components/shell/help-buttons"
import { UserAvatar } from "@/components/shell/user-avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { useI18n } from "@/lib/i18n/client"
import type { User } from "@/lib/types"

const LANGUAGES = [
  { value: "en", label: "English", flag: "🇬🇧" },
  { value: "de", label: "Deutsch", flag: "🇩🇪" },
] as const

/**
 * The person at the bottom of the sidebar (avatar, name, email): account, docs, theme as a
 * submenu, language, sign out.
 */
export function UserMenu({ user }: { user: User }) {
  const { t, locale } = useI18n()
  const { theme, setTheme } = useTheme()
  const { isMobile } = useSidebar()
  const router = useRouter()
  const name = user.display_name || user.email
  const language = async (value: string) => {
    const form = new FormData()
    form.set("locale", value)
    await setLocale(form)
    router.refresh()
  }
  const avatar = (size: string) => (
    <UserAvatar
      name={name}
      email={user.email}
      className={`${size} shrink-0 rounded-full`}
    />
  )
  const themes = [
    { value: "system", label: t("settings.themeSystem"), icon: MonitorIcon },
    { value: "light", label: t("settings.themeLight"), icon: SunIcon },
    { value: "dark", label: t("settings.themeDark"), icon: MoonIcon },
  ] as const
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                className="data-popup-open:bg-sidebar-accent"
              />
            }
          >
            {avatar("size-8")}
            <span className="grid min-w-0 flex-1 text-left leading-tight">
              <span className="truncate text-sm font-medium">{name}</span>
              <span className="truncate text-xs text-muted-foreground">
                {user.email}
              </span>
            </span>
            <ChevronsUpDownIcon className="ml-auto text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--anchor-width) min-w-64 p-0"
            side={isMobile ? "bottom" : "top"}
            align="start"
            sideOffset={6}
          >
            <div className="flex items-center gap-3 px-3 py-3">
              {avatar("size-9")}
              <span className="grid min-w-0 leading-tight">
                <span className="truncate text-sm font-medium">{name}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {user.email}
                </span>
              </span>
            </div>
            <DropdownMenuSeparator className="mx-0 my-0" />
            <DropdownMenuGroup className="p-1">
              <DropdownMenuItem render={<Link href="/settings" />}>
                <SettingsIcon />
                {t("nav.account")}
              </DropdownMenuItem>
              <DropdownMenuItem
                render={<a href={DOCS_URL} target="_blank" rel="noreferrer" />}
              >
                <BookOpenIcon />
                {t("nav.docs")}
                <ArrowUpRightIcon className="ml-auto text-muted-foreground" />
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator className="mx-0 my-0" />
            <div className="flex flex-col gap-1 p-1">
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <SunMoonIcon />
                  <span className="flex-1">{t("nav.themeLabel")}</span>
                  <span className="w-14 text-xs opacity-60">
                    {themes.find((option) => option.value === theme)?.label ??
                      t("settings.themeSystem")}
                  </span>
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuRadioGroup
                    value={theme ?? "system"}
                    onValueChange={(v) => setTheme(String(v))}
                  >
                    {themes.map(({ value, label, icon: Icon }) => (
                      <DropdownMenuRadioItem key={value} value={value}>
                        <Icon />
                        {label}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <LanguagesIcon />
                  <span className="flex-1">{t("nav.language")}</span>
                  <span className="w-14 text-xs opacity-60">
                    {LANGUAGES.find((l) => l.value === locale)?.label}
                  </span>
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuRadioGroup
                    value={locale}
                    onValueChange={(v) => void language(String(v))}
                  >
                    {LANGUAGES.map((l) => (
                      <DropdownMenuRadioItem key={l.value} value={l.value}>
                        <span aria-hidden className="text-base leading-none">
                          {l.flag}
                        </span>
                        {l.label}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            </div>
            <DropdownMenuSeparator className="mx-0 my-0" />
            <DropdownMenuGroup className="p-1">
              <DropdownMenuItem onClick={() => void signOut()}>
                <LogOutIcon />
                {t("nav.signOut")}
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
