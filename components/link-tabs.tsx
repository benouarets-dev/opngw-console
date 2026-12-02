import Link from "next/link"

import { cn } from "@/lib/utils"

/** Tabs that are pages of their own (`?tab=`), so each loads only what it shows. */
export function LinkTabs({
  tabs,
  active,
  label,
}: {
  tabs: { id: string; label: string }[]
  active: string
  label: string
}) {
  return (
    <nav
      aria-label={label}
      className="-mt-2 flex gap-1 overflow-x-auto border-b"
    >
      {tabs.map((tab) => (
        <Link
          key={tab.id}
          href={`?tab=${tab.id}`}
          aria-current={tab.id === active ? "page" : undefined}
          className={cn(
            "border-b-2 border-transparent px-3 py-2 text-sm whitespace-nowrap text-muted-foreground hover:text-foreground",
            tab.id === active && "border-primary font-medium text-foreground"
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  )
}
