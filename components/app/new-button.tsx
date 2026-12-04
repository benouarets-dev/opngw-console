import Link from "next/link"

import { NewButton as BaseNewButton } from "@/components/opngw/new-button"

/** @opngw/new-button with Next.js links. */
export function NewButton(props: React.ComponentProps<typeof BaseNewButton>) {
  return <BaseNewButton linkAs={Link} {...props} />
}
