"use client"

import * as React from "react"

import type { DeletionView } from "@/lib/types"

// The current tenant's deletion, for the parts of its pages that render in the browser (the
// error page explains a suspension with it).

const DeletionContext = React.createContext<DeletionView | null>(null)

export function DeletionProvider({
  value,
  children,
}: {
  value: DeletionView | null
  children: React.ReactNode
}) {
  return <DeletionContext value={value}>{children}</DeletionContext>
}

/** The deletion that covers the current tenant, or null. */
export function useDeletion(): DeletionView | null {
  return React.use(DeletionContext)
}
