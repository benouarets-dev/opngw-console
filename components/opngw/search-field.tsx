"use client"

import { SearchIcon } from "lucide-react"
import * as React from "react"

import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Kbd } from "@/components/ui/kbd"
import { cn } from "@/lib/utils"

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
  label,
  shortcut = true,
  id,
  className,
}: {
  /** Shown while the field is empty; also the accessible name without `label`. */
  placeholder?: string
  /** The current query (e.g. from `searchParams.q`). */
  value?: string
  /** Query parameters kept as hidden fields (tab, view, filters). */
  keep?: Record<string, string | undefined>
  /** The query parameter. */
  name?: string
  /** The accessible name; defaults to the placeholder. */
  label?: string
  /** Focus the field with `/` and show the key hint. */
  shortcut?: boolean
  /** The field's id, so `<Label htmlFor>` names it. */
  id?: string
  /** Classes of the form. */
  className?: string
}) {
  // `/` outside other inputs focuses the field (listener attached by a ref callback).
  const focusOnSlash = React.useCallback(
    (input: HTMLInputElement | null) => {
      if (!input || !shortcut) return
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
    },
    [shortcut]
  )
  return (
    <form action="" className={cn("min-w-0 flex-1", className)} role="search">
      {Object.entries(keep).map(([k, v]) =>
        v ? <input key={k} type="hidden" name={k} value={v} /> : null
      )}
      <InputGroup className="h-9">
        <InputGroupAddon>
          <SearchIcon aria-hidden />
        </InputGroupAddon>
        <InputGroupInput
          ref={focusOnSlash}
          id={id}
          type="search"
          name={name}
          defaultValue={value}
          placeholder={placeholder}
          aria-label={label ?? placeholder}
          aria-keyshortcuts={shortcut ? "/" : undefined}
        />
        {shortcut && (
          <InputGroupAddon align="inline-end" className="max-sm:hidden">
            <Kbd aria-hidden>/</Kbd>
          </InputGroupAddon>
        )}
      </InputGroup>
    </form>
  )
}
