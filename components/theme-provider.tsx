"use client"

import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes"
import * as React from "react"

/** next-themes with the system default and the `d` hotkey to toggle light and dark. */
export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      {...props}
    >
      <ThemeHotkey />
      {children}
    </NextThemesProvider>
  )
}

function editable(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  )
}

/** Presses of `d` outside inputs toggle the theme (listener attached by a ref callback). */
function ThemeHotkey() {
  const { resolvedTheme, setTheme } = useTheme()
  const listen = React.useCallback(
    (node: HTMLSpanElement | null) => {
      if (!node) return
      const onKey = (event: KeyboardEvent) => {
        if (
          event.key !== "d" ||
          event.repeat ||
          event.defaultPrevented ||
          event.metaKey ||
          event.ctrlKey ||
          event.altKey ||
          editable(event.target)
        )
          return
        setTheme(resolvedTheme === "dark" ? "light" : "dark")
      }
      document.addEventListener("keydown", onKey)
      return () => document.removeEventListener("keydown", onKey)
    },
    [resolvedTheme, setTheme]
  )
  return <span ref={listen} hidden />
}
