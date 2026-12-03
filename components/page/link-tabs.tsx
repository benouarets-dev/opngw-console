import Link from "next/link"

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"

/** Tabs of a page whose state is the URL (`?tab=` or sub-paths): links, not buttons. */
export function LinkTabs({
  value,
  tabs,
}: {
  value: string
  tabs: { value: string; label: React.ReactNode; href: string }[]
}) {
  return (
    <Tabs value={value} className="-mt-2">
      <TabsList variant="line">
        {tabs.map((tab) => (
          <TabsTrigger
            key={tab.value}
            value={tab.value}
            nativeButton={false}
            render={<Link href={tab.href} scroll={false} />}
          >
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}
