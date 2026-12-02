import { CheckCircle2Icon, TerminalIcon, XCircleIcon } from "lucide-react"

import { ActionForm } from "@/components/action-form"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { Panel, SummaryRow } from "@/components/panel"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ApiError, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import type { RegistryDevice } from "@/lib/types"

import { decide } from "./actions"

/**
 * Where `opngw registry login` sends the browser (verification_uri of the device flow, ADR-0077):
 * shows the request behind the code and lets the signed-in user approve or deny it.
 */
export default async function RegistryDevicePage({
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
        <form className="flex max-w-sm flex-col gap-3 rounded-lg border bg-card p-4 sm:p-6">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {t("device.enter")}
            <Input
              name="code"
              required
              autoComplete="off"
              autoCapitalize="characters"
              placeholder="ABCD-EFGH"
              className="font-mono uppercase"
            />
          </label>
          <Button type="submit" className="w-fit">
            {t("device.lookup")}
          </Button>
        </form>
      </>
    )
  }
  const device = await load<RegistryDevice>(
    `/registry/device/${encodeURIComponent(code)}`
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
      <div className="flex max-w-lg flex-col gap-4">
        <Panel title={t("device.code")}>
          <p className="px-4 py-5 text-center font-mono text-2xl font-semibold tracking-widest">
            {device.user_code}
          </p>
          <SummaryRow label={t("device.client")}>{device.client}</SummaryRow>
          <SummaryRow label={t("device.requested")}>
            {date.format(new Date(device.created_at))}
          </SummaryRow>
          <SummaryRow label={t("device.expires")}>
            {date.format(new Date(device.expires_at))}
          </SummaryRow>
        </Panel>
        <div className="flex gap-2">
          <ActionForm
            action={decide.bind(null, device.user_code, "approve")}
            submit={t("device.approve")}
            success={false}
          />
          <ActionForm
            action={decide.bind(null, device.user_code, "deny")}
            submit={t("device.deny")}
            success={false}
            variant="outline"
          />
        </div>
      </div>
    </>
  )
}
