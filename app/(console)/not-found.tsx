import { SearchXIcon } from "lucide-react"
import Link from "next/link"

import { EmptyState } from "@/components/opngw/empty-state"
import { Button } from "@/components/ui/button"
import { getT } from "@/lib/i18n/server"

/** A page or resource that does not exist (or is not visible to this person). */
export default async function NotFound() {
  const t = await getT()
  return (
    <EmptyState
      icon={SearchXIcon}
      title={t("error.notFound")}
      description={t("error.notFoundHint")}
    >
      <Button variant="outline" nativeButton={false} render={<Link href="/" />}>
        {t("error.home")}
      </Button>
    </EmptyState>
  )
}
