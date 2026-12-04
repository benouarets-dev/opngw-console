"use client"

import { SearchIcon } from "lucide-react"
import * as React from "react"

import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Kbd } from "@/components/ui/kbd"

/**
 * The search of a list toolbar (Vercel style): full width, a magnifier on the left and the `/`
 * shortcut on the right that focuses it. A plain GET form, so the query lives in the URL (`?q=`);
 * hidden fields keep the other parameters (tab, view, filters).
 */
export function SearchField({
  placeholder = "Search…",
  value,
  keep = {},
  name = "q",
}: {
  placeholder?: string
  value?: string
  keep?: Record<string, string | undefined>
  name?: string
}) {
  // `/` outside other inputs focuses the field (listener attached by a ref callback).
  const focusOnSlash = React.useCallback((input: HTMLInputElement | null) => {
    if (!input) return
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing =
        !!target &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
      if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey) {
        event.preventDefault()
        input.focus()
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [])
  return (
    <form action="" className="min-w-0 flex-1" role="search">
      {Object.entries(keep).map(([k, v]) =>
        v ? <input key={k} type="hidden" name={k} value={v} /> : null
      )}
      <InputGroup className="h-9">
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          ref={focusOnSlash}
          type="search"
          name={name}
          defaultValue={value}
          placeholder={placeholder}
          aria-label={placeholder}
        />
        <InputGroupAddon align="inline-end">
          <Kbd>/</Kbd>
        </InputGroupAddon>
      </InputGroup>
    </form>
  )
}
