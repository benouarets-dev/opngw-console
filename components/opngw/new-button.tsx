import { PlusIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

/**
 * The "New …" button of a list: opens the resource's create page. `linkAs` takes a framework
 * link (e.g. Next.js `Link`); it defaults to `<a>`.
 */
export function NewButton({
  href,
  children,
  variant = "default",
  size,
  icon = <PlusIcon data-icon="inline-start" />,
  linkAs: LinkAs = "a",
}: {
  href: string
  children: React.ReactNode
  variant?: React.ComponentProps<typeof Button>["variant"]
  /** `sm` in card headers. */
  size?: React.ComponentProps<typeof Button>["size"]
  /** Leading icon instead of the plus (e.g. a repository). */
  icon?: React.ReactElement
  linkAs?: React.ElementType
}) {
  return (
    <Button
      variant={variant}
      size={size}
      nativeButton={false}
      render={<LinkAs href={href} />}
    >
      {icon}
      {children}
    </Button>
  )
}
