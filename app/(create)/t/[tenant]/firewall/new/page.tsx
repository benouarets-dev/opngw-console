import { CreateFlow } from "@/components/page/create-flow"
import { SelectField, TextAreaField, TextField } from "@/components/page/fields"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"

import { createRule } from "@/app/(console)/t/[tenant]/actions"

/** A new custom firewall rule of the tenant; live when saved (ADR-0082). */
export default async function NewFirewallRulePage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ organization, entry }, t] = await Promise.all([
    getTenant(tenant),
    getT(),
  ])
  return (
    <CreateFlow
      title={t("firewall.newRule")}
      description={t("firewall.hint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={createRule.bind(null, tenant)}
      submit={t("common.create")}
      cancelHref={`/t/${tenant}/firewall`}
      steps={[
        {
          value: "rule",
          label: t("firewall.expression"),
          content: (
            <>
              <TextField
                name="description"
                label={t("firewall.description")}
                maxLength={200}
                placeholder="Admin area only from the office"
              />
              <TextAreaField
                name="expression"
                label={t("firewall.expression")}
                description={t("firewall.expressionHint")}
                required
                rows={4}
                spellCheck={false}
                className="font-mono text-xs"
                placeholder='http.path starts_with "/admin" and not ip.src in $office'
              />
            </>
          ),
        },
        {
          value: "action",
          label: t("firewall.action"),
          content: (
            <>
              <SelectField
                name="action"
                label={t("firewall.action")}
                defaultValue="block"
                options={[
                  { value: "block", label: t("firewall.block") },
                  { value: "challenge", label: t("firewall.challenge") },
                  { value: "log", label: t("firewall.log") },
                  { value: "skip", label: t("firewall.skip") },
                  { value: "set_header", label: t("firewall.setHeader") },
                  { value: "rate_limit", label: t("firewall.rateLimit") },
                ]}
              />
              <TextField
                name="status"
                type="number"
                min={400}
                max={599}
                defaultValue={403}
                label={t("firewall.status")}
              />
            </>
          ),
        },
        {
          value: "header",
          label: t("firewall.setHeader"),
          content: (
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                name="header_name"
                label={t("firewall.headerName")}
                placeholder="x-risk"
                className="font-mono"
              />
              <TextField
                name="header_value"
                label={t("firewall.headerValue")}
              />
            </div>
          ),
        },
        {
          value: "rate",
          label: t("firewall.rateLimit"),
          content: (
            <>
              <div className="grid grid-cols-[minmax(0,1fr)_10rem] gap-4">
                <TextField
                  name="requests"
                  type="number"
                  min={1}
                  label={t("firewall.requests")}
                  placeholder="10"
                />
                <SelectField
                  name="window_seconds"
                  label={t("rate.per")}
                  defaultValue="60"
                  options={[
                    { value: "1", label: t("rate.second") },
                    { value: "60", label: t("rate.minute") },
                    { value: "3600", label: t("rate.hour") },
                    { value: "86400", label: t("rate.day") },
                  ]}
                />
              </div>
              <TextField
                name="keys"
                label={t("firewall.keys")}
                description={t("firewall.keysHint")}
                placeholder='ip.src, http.arg["user"]'
                className="font-mono"
              />
            </>
          ),
        },
      ]}
    />
  )
}
