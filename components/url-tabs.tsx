"use client"

import { useRouter } from "next/navigation"
import * as React from "react"

import { Tabs } from "@/components/ui/tabs"

const ActiveTab = React.createContext<unknown>(undefined)

/**
 * Tabs that keep the open tab in `?tab=` (replaceState, no navigation): links, reloads, the
 * breadcrumb and the sidebar's active sub item all follow the tab. Use serverNavigation when
 * the active tab determines which data the page loads.
 */
export function UrlTabs({
  defaultValue,
  serverNavigation = false,
  ...props
}: Omit<React.ComponentProps<typeof Tabs>, "value" | "onValueChange"> & {
  serverNavigation?: boolean
}) {
  const router = useRouter()
  const [value, setValue] = React.useState(defaultValue)
  const active = serverNavigation ? defaultValue : value
  return (
    <ActiveTab.Provider value={active}>
      <Tabs
        {...props}
        value={active}
        onValueChange={(next) => {
          if (serverNavigation) {
            const query = new URLSearchParams({ tab: String(next) })
            router.push(`?${query}`, { scroll: false })
            return
          }
          setValue(next)
          const url = new URL(window.location.href)
          url.searchParams.set("tab", String(next))
          window.history.replaceState(null, "", url)
        }}
      />
    </ActiveTab.Provider>
  )
}

/** Shown only while tab `value` is open, e.g. that tab's action in the page header. */
export function TabOnly({
  value,
  children,
}: {
  value: string
  children: React.ReactNode
}) {
  return React.useContext(ActiveTab) === value ? children : null
}
