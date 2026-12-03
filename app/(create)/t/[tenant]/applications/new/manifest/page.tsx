import { CreateFlow } from "@/components/page/create-flow"
import { TextAreaField } from "@/components/page/fields"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"

import { importApplication } from "@/app/(console)/t/[tenant]/applications/actions"

/** A new application of the tenant from an opngw.yaml manifest. */
export default async function ImportApplicationPage({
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
      title={t("apps.import")}
      description={t("apps.hint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={importApplication.bind(null, tenant)}
      submit={t("common.create")}
      cancelHref={`/t/${tenant}/applications`}
      steps={[
        {
          value: "manifest",
          label: t("apps.manifest"),
          description: t("apps.importHint"),
          content: (
            <TextAreaField
              name="manifest"
              label={t("apps.manifest")}
              required
              rows={14}
              spellCheck={false}
              className="font-mono text-xs"
              placeholder={"version: 1\nname: shop\ncomponents:\n  …"}
            />
          ),
        },
      ]}
    />
  )
}
