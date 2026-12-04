"use client"

import Link from "next/link"

/** A Next.js link that keeps the scroll position: tabs, filters, sorting and views of a list. */
export function ScrollLink(props: React.ComponentProps<typeof Link>) {
  return <Link scroll={false} {...props} />
}
