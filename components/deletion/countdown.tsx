"use client"

import * as React from "react"

import { remaining, secondsUntil } from "@/lib/deletion-view"

// One interval for every countdown on the page: it runs while at least one countdown is mounted
// and stops with the last one (useSyncExternalStore, no effect).
const listeners = new Set<() => void>()
let timer: number | undefined
let now = 0

function subscribe(listener: () => void) {
  listeners.add(listener)
  now = Date.now()
  if (timer === undefined) {
    timer = window.setInterval(() => {
      now = Date.now()
      for (const notify of listeners) notify()
    }, 1000)
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0 && timer !== undefined) {
      window.clearInterval(timer)
      timer = undefined
    }
  }
}

function snapshot() {
  if (now === 0) now = Date.now()
  return now
}

/** The current time in milliseconds, ticking every second; `serverNow` while rendering on the server. */
export function useNow(serverNow: number): number {
  return React.useSyncExternalStore(subscribe, snapshot, () => serverNow)
}

/**
 * The time left until `runAt` (`3d 04:05:06`), ticking every second. `secondsLeft` is the
 * server's count, which the first render uses so server and browser agree.
 */
export function Countdown({
  runAt,
  secondsLeft,
  className,
}: {
  runAt: string
  secondsLeft: number
  className?: string
}) {
  const current = useNow(Date.parse(runAt) - secondsLeft * 1000)
  return (
    <span
      className={className ?? "font-mono text-xs tabular-nums"}
      suppressHydrationWarning
    >
      {remaining(secondsUntil(runAt, current))}
    </span>
  )
}
