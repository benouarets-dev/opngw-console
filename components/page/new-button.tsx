import { PlusIcon } from "lucide-react"
import Link from "next/link"

import { Button } from "@/components/ui/button"

/** The "New …" button of a list: opens the resource's create page. */
export function NewButton({
  href,
  children,
  variant = "default",
}: {
  href: string
  children: React.ReactNode
  variant?: React.ComponentProps<typeof Button>["variant"]
}) {
  return (
    <Button
      variant={variant}
      nativeButton={false}
      render={<Link href={href} />}
    >
      <PlusIcon data-icon="inline-start" />
      {children}
    </Button>
  )
}
