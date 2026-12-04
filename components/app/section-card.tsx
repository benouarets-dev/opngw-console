import Link from "next/link"

import { SectionCard as BaseSectionCard } from "@/components/opngw/section-card"

/** @opngw/section-card with Next.js links. */
export function SectionCard(
  props: React.ComponentProps<typeof BaseSectionCard>
) {
  return <BaseSectionCard linkAs={Link} {...props} />
}
