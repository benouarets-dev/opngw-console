import { CreateFlow } from "@/components/page/create-flow"
import { TextAreaField, TextField } from "@/components/page/fields"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"

import { createRuleList } from "@/app/(console)/t/[tenant]/actions"

/** A new IP list the tenant's firewall rules refer to. */
export default async function NewRuleListPage({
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
      title={t("firewall.newList")}
      description={t("firewall.hint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={createRuleList.bind(null, tenant)}
      submit={t("common.create")}
      cancelHref={`/t/${tenant}/firewall?tab=lists`}
      steps={[
        {
          value: "name",
          label: t("firewall.listName"),
          content: (
            <TextField
              id="list-name"
              name="name"
              label={t("firewall.listName")}
              description={t("firewall.listNameHint")}
              required
              pattern="[a-z0-9_]{1,64}"
              placeholder="office"
              className="font-mono"
            />
          ),
        },
        {
          value: "items",
          label: t("firewall.items"),
          content: (
            <TextAreaField
              name="items"
              label={t("firewall.items")}
              description={t("firewall.itemsHint")}
              required
              rows={6}
              className="font-mono text-xs"
              placeholder={"198.51.100.0/24\n2001:db8::/32"}
            />
          ),
        },
      ]}
    />
  )
}
