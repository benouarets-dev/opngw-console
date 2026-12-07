"use client"

import { useRouter } from "next/navigation"
import * as React from "react"

/**
 * Keeps the approval page current while the sign-in waits for the opngw app: the server page is
 * re-rendered every two seconds and moves on by itself once the app answered (opngw ADR-0163 §5).
 * The interval lives as long as the subscription (no effect).
 */
export function MfaWait() {
  const router = useRouter()
  const subscribe = React.useCallback(() => {
    const timer = window.setInterval(() => router.refresh(), 2000)
    return () => window.clearInterval(timer)
  }, [router])
  React.useSyncExternalStore(
    subscribe,
    () => 0,
    () => 0
  )
  return null
}
