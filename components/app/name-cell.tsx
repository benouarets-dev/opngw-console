import Link from "next/link"

import { NameCell as BaseNameCell } from "@/components/opngw/name-cell"

/** @opngw/name-cell with Next.js links. */
export function NameCell(props: React.ComponentProps<typeof BaseNameCell>) {
  return <BaseNameCell linkAs={Link} {...props} />
}
