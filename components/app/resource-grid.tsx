import Link from "next/link"

import { ResourceCard as BaseResourceCard } from "@/components/opngw/resource-grid"

export { ResourceGrid } from "@/components/opngw/resource-grid"

/** @opngw/resource-grid's card with Next.js links. */
export function ResourceCard(
  props: React.ComponentProps<typeof BaseResourceCard>
) {
  return <BaseResourceCard linkAs={Link} {...props} />
}
