"use client"

import {
  ArrowUpRightIcon,
  ChevronsUpDownIcon,
  LanguagesIcon,
  LogOutIcon,
  MonitorIcon,
  MoonIcon,
  SunIcon,
  SunMoonIcon,
  type LucideIcon,
} from "lucide-react"
import { useTheme } from "next-themes"

import { UserAvatar } from "@/components/opngw/user-avatar"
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
import { cn } from "@/lib/utils"

/** A link of the menu (account settings, docs). */
export interface UserMenuLink {
  label: React.ReactNode
  href: string
  icon: LucideIcon
  /** Opens in a new tab, with an arrow. */
  external?: boolean
}

/** An extra entry above sign out (e.g. "Sign out everywhere"). */
export interface UserMenuAction {
  label: React.ReactNode
  icon: LucideIcon
  onSelect: () => void | Promise<void>
  /** Shown in the destructive colour. */
  destructive?: boolean
}

export interface UserMenuLanguage {
  value: string
  label: string
  /** An emoji flag or any short marker. */
  flag?: string
}

export interface UserMenuLabels {
  theme: string
  system: string
  light: string
  dark: string
  language: string
  signOut: string
  /** Accessible name of the trigger; `{name}` is the person. */
  menu: string
  /** Read after external links (they open a new tab). */
  newTab: string
}

export const USER_MENU_LABELS: UserMenuLabels = {
  theme: "Theme",
  system: "System",
  light: "Light",
  dark: "Dark",
  language: "Language",
  signOut: "Sign out",
  menu: "Account menu for {name}",
  newTab: "(opens in a new tab)",
}

const LABELS = USER_MENU_LABELS

/**
 * The person at the bottom of the sidebar (avatar, name, email): links, the theme as a submenu
 * (next-themes), the language, extra `actions` and sign out. Language, actions and sign out are
 * callbacks, e.g. Server Actions; without `languages`, `actions` or `onSignOut` their entries are
 * left out. `linkAs` takes a
 * framework link (e.g. Next.js `Link`) for internal links.
 */
export function UserMenu({
  user,
  links = [],
  languages = [],
  locale,
  onLocaleChange,
  onSignOut,
  actions = [],
  linkAs: LinkAs = "a",
  labels: custom,
  className,
}: {
  /** The signed-in person; the email shows when there is no name. */
  user: { name?: string; email: string; avatarUrl?: string }
  /** Links in the first group (account settings, docs). */
  links?: UserMenuLink[]
  /** Languages to switch between; without any there is no language submenu. */
  languages?: UserMenuLanguage[]
  /** The current language's `value`. */
  locale?: string
  onLocaleChange?: (locale: string) => void | Promise<void>
  /** Shows "Sign out". */
  onSignOut?: () => void | Promise<void>
  /** Extra entries in the last group, before sign out (e.g. "Sign out everywhere"). */
  actions?: UserMenuAction[]
  /** The link component for internal links, e.g. Next.js `Link`. */
  linkAs?: React.ElementType
  /** Texts; see `USER_MENU_LABELS`. */
  labels?: Partial<UserMenuLabels>
  /** Classes of the trigger. */
  className?: string
}) {
  const labels = { ...LABELS, ...custom }
  const { theme, setTheme } = useTheme()
  const { isMobile } = useSidebar()
  const name = user.name || user.email
  const avatar = (size: string) => (
    <UserAvatar
      name={name}
      email={user.email}
      src={user.avatarUrl}
      className={`${size} shrink-0 rounded-full`}
    />
  )
  const themes = [
    { value: "system", label: labels.system, icon: MonitorIcon },
    { value: "light", label: labels.light, icon: SunIcon },
    { value: "dark", label: labels.dark, icon: MoonIcon },
  ] as const
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                aria-label={labels.menu.replace("{name}", name)}
                className={cn("data-popup-open:bg-sidebar-accent", className)}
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
            <ChevronsUpDownIcon
              aria-hidden
              className="ml-auto text-muted-foreground"
            />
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
            {links.length > 0 && (
              <>
                <DropdownMenuSeparator className="mx-0 my-0" />
                <DropdownMenuGroup className="p-1">
                  {links.map(({ label, href, icon: Icon, external }) => (
                    <DropdownMenuItem
                      key={href}
                      render={
                        external ? (
                          <a href={href} target="_blank" rel="noreferrer" />
                        ) : (
                          <LinkAs href={href} />
                        )
                      }
                    >
                      <Icon aria-hidden />
                      {label}
                      {external && (
                        <>
                          <span className="sr-only"> {labels.newTab}</span>
                          <ArrowUpRightIcon
                            aria-hidden
                            className="ml-auto text-muted-foreground"
                          />
                        </>
                      )}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
              </>
            )}
            <DropdownMenuSeparator className="mx-0 my-0" />
            <div className="flex flex-col gap-1 p-1">
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <SunMoonIcon />
                  <span className="flex-1">{labels.theme}</span>
                  <span className="w-14 text-xs opacity-60">
                    {themes.find((option) => option.value === theme)?.label ??
                      labels.system}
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
              {languages.length > 0 && (
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <LanguagesIcon />
                    <span className="flex-1">{labels.language}</span>
                    <span className="w-14 text-xs opacity-60">
                      {languages.find((l) => l.value === locale)?.label}
                    </span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    <DropdownMenuRadioGroup
                      value={locale}
                      onValueChange={(v) => void onLocaleChange?.(String(v))}
                    >
                      {languages.map((l) => (
                        <DropdownMenuRadioItem key={l.value} value={l.value}>
                          {l.flag && (
                            <span
                              aria-hidden
                              className="text-base leading-none"
                            >
                              {l.flag}
                            </span>
                          )}
                          {l.label}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              )}
            </div>
            {(actions.length > 0 || onSignOut) && (
              <>
                <DropdownMenuSeparator className="mx-0 my-0" />
                <DropdownMenuGroup className="p-1">
                  {actions.map(
                    ({ label, icon: Icon, onSelect, destructive }, i) => (
                      <DropdownMenuItem
                        key={i}
                        variant={destructive ? "destructive" : "default"}
                        onClick={() => void onSelect()}
                      >
                        <Icon />
                        {label}
                      </DropdownMenuItem>
                    )
                  )}
                  {onSignOut && (
                    <DropdownMenuItem onClick={() => void onSignOut()}>
                      <LogOutIcon />
                      {labels.signOut}
                    </DropdownMenuItem>
                  )}
                </DropdownMenuGroup>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
