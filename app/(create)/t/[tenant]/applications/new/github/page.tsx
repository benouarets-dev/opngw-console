import { CreateFlow } from "@/components/app/create-flow"
import { TextField } from "@/components/page/fields"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import { HOST_PATTERN } from "@/lib/wrangler"

import { importRepository } from "@/app/(console)/t/[tenant]/applications/actions"

/** A new application of the tenant from a GitHub repository by its URL. */
export default async function FromGitHubPage({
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
      title={t("apps.fromGitHub")}
      description={t("apps.fromGitHubHint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={importRepository.bind(null, tenant)}
      submit={t("common.create")}
      cancelHref={`/t/${tenant}/applications`}
      steps={[
        {
          value: "repository",
          label: t("apps.repository"),
          content: (
            <>
              <TextField
                name="repository"
                label={t("apps.repository")}
                required
                type="url"
                pattern="https://github\.com/.+/.+"
                placeholder="https://github.com/acme/shop"
              />
              <TextField
                name="branch"
                label={t("apps.branch")}
                defaultValue="main"
                required
              />
              <TextField
                name="path"
                label={t("apps.path")}
                description={t("apps.pathHint")}
                placeholder="."
              />
              <TextField
                name="host"
                label={t("wrangler.host")}
                description={t("wrangler.hostImportHint")}
                placeholder="web.example.com"
                pattern={HOST_PATTERN}
                autoComplete="off"
                spellCheck={false}
                className="font-mono"
              />
            </>
          ),
        },
        {
          value: "access",
          label: t("apps.token"),
          content: (
            <TextField
              name="token"
              label={t("apps.token")}
              description={t("apps.tokenHint")}
              type="password"
              autoComplete="off"
            />
          ),
        },
      ]}
    />
  )
}
