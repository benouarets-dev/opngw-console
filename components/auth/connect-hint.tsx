import { SmartphoneIcon } from "lucide-react"
import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"
import { CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { getT } from "@/lib/i18n/server"

/** Explains that a pairing link belongs on the phone, not in this browser. */
export async function ConnectHint({
  client,
}: {
  client: "app" | "authenticator"
}) {
  const t = await getT()
  const name =
    client === "app" ? t("pairing.appName") : t("pairing.authenticatorName")
  return (
    <>
      <CardHeader className="items-center text-center">
        <SmartphoneIcon
          className="mx-auto size-8 text-muted-foreground"
          aria-hidden
        />
        <CardTitle>{t("pairing.scanTitle", { app: name })}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-center text-sm text-muted-foreground">
        <p>{t("pairing.scanBody", { app: name })}</p>
        <Link
          href="/settings/security"
          className={buttonVariants({ variant: "outline" })}
        >
          {t("pairing.toSettings")}
        </Link>
      </CardContent>
    </>
  )
}
