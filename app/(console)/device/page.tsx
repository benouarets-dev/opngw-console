import { CheckCircle2Icon, TerminalIcon, XCircleIcon } from "lucide-react"

import { DeviceApproval } from "@/components/app/device-approval"
import { EmptyState } from "@/components/opngw/empty-state"
import { TextField } from "@/components/page/fields"
import { PageHeader } from "@/components/opngw/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter } from "@/components/ui/card"
import { ApiError, load } from "@/lib/control"
import type { MessageKey } from "@/lib/i18n"
import { getLocale, getT } from "@/lib/i18n/server"
import type { RegistryDevice } from "@/lib/types"

import { decide } from "./actions"

/** Readable names of the clients the command line tool and docker send. */
const CLIENTS: Record<string, MessageKey> = {
  "opngw cli": "device.clientCli",
  docker: "device.clientDocker",
}

/**
 * Where `opngw login`, `opngw registry login` and the docker credential helper send the browser
 * (verification_uri of the device flow, ADR-0089): shows which client asks and what it will be
 * able to do, and lets the signed-in user approve or deny it.
 */
export default async function DevicePage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; done?: string }>
}) {
  const [{ code, done }, t, locale] = await Promise.all([
    searchParams,
    getT(),
    getLocale(),
  ])
  const header = (
    <PageHeader title={t("device.title")} description={t("device.hint")} />
  )
  if (done === "approved" || done === "denied") {
    return (
      <>
        {header}
        <EmptyState
          icon={done === "approved" ? CheckCircle2Icon : XCircleIcon}
          title={
            done === "approved" ? t("device.approved") : t("device.denied")
          }
        />
      </>
    )
  }
  if (!code) {
    return (
      <>
        {header}
        <form className="max-w-sm">
          <Card>
            <CardContent>
              <TextField
                name="code"
                label={t("device.enter")}
                required
                autoComplete="off"
                autoCapitalize="characters"
                placeholder="ABCD-EFGH"
                className="font-mono uppercase"
              />
            </CardContent>
            <CardFooter className="justify-end bg-muted/30">
              <Button type="submit">{t("device.lookup")}</Button>
            </CardFooter>
          </Card>
        </form>
      </>
    )
  }
  const device = await load<RegistryDevice>(
    `/device/${encodeURIComponent(code)}`
  ).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  })
  if (!device || device.status !== "pending") {
    return (
      <>
        {header}
        <EmptyState icon={TerminalIcon} title={t("device.unknown")} />
      </>
    )
  }
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  return (
    <>
      {header}
      <DeviceApproval
        code={device.user_code}
        client={
          device.client in CLIENTS ? t(CLIENTS[device.client]) : device.client
        }
        access={
          device.access === "account"
            ? t("device.accessAccount")
            : t("device.accessRegistry")
        }
        requested={date.format(new Date(device.created_at))}
        expires={date.format(new Date(device.expires_at))}
        approve={decide.bind(null, device.user_code, "approve")}
        deny={decide.bind(null, device.user_code, "deny")}
        labels={{
          code: t("device.code"),
          client: t("device.client"),
          access: t("device.access"),
          requested: t("device.requested"),
          expires: t("device.expires"),
          approve: t("device.approve"),
          deny: t("device.deny"),
        }}
      />
    </>
  )
}
