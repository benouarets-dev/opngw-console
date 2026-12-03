"use client"

import * as React from "react"

import type { Me } from "@/lib/types"

const SignedIn = React.createContext<Me | null>(null)

/** Hands the signed-in person to the create pages (for the organization switcher). */
export function CreateContext({
  me,
  children,
}: {
  me: Me
  children: React.ReactNode
}) {
  return <SignedIn value={me}>{children}</SignedIn>
}

/** The signed-in person on a create page, if the layout provided it. */
export function useSignedIn() {
  return React.useContext(SignedIn)
}
