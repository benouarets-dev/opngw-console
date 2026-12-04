import { ScrollLink } from "@/components/app/link"
import { LinkTabs as BaseLinkTabs } from "@/components/opngw/link-tabs"

/** @opngw/link-tabs with links that keep the scroll position. */
export function LinkTabs(props: React.ComponentProps<typeof BaseLinkTabs>) {
  return <BaseLinkTabs linkAs={ScrollLink} {...props} />
}
