import { PlusIcon } from "lucide-react"
import Link from "next/link"

import { Button } from "@/components/ui/button"

/** The "New …" button of a list: opens the resource's create page. */
export function NewButton({
  href,
  children,
  variant = "default",
  size,
  icon = <PlusIcon data-icon="inline-start" />,
}: {
  href: string
  children: React.ReactNode
  variant?: React.ComponentProps<typeof Button>["variant"]
  /** `sm` in card headers. */
  size?: React.ComponentProps<typeof Button>["size"]
  /** Leading icon instead of the plus (e.g. a repository). */
  icon?: React.ReactElement
}) {
  return (
    <Button
      variant={variant}
      size={size}
      nativeButton={false}
      render={<Link href={href} />}
    >
      {icon}
      {children}
    </Button>
  )
}
