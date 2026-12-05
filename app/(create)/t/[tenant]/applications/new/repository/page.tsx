import { notFound } from "next/navigation"

import { CreateFlow } from "@/components/app/create-flow"
import { CheckboxField, SelectField, TextField } from "@/components/page/fields"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { GitHubConnection, GitHubRepository } from "@/lib/types"
import { HOST_PATTERN } from "@/lib/wrangler"

import { importRepository } from "@/app/(console)/t/[tenant]/applications/actions"

/** A new application of the tenant from a repository of a connected GitHub installation. */
export default async function FromRepositoryPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ organization, entry }, t, github] = await Promise.all([
    getTenant(tenant),
    getT(),
    load<GitHubConnection>(`/tenants/${tenant}/github`),
  ])
  const repositories =
    github.installations.length > 0
      ? await load<GitHubRepository[]>(
          `/tenants/${tenant}/github/repositories`
        ).catch(() => [])
      : []
  if (repositories.length === 0) notFound()
  return (
    <CreateFlow
      title={t("apps.fromRepository")}
      description={t("apps.fromRepositoryHint")}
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
              <SelectField
                id="pick"
                name="pick"
                label={t("apps.repository")}
                required
                options={(["organization", "personal"] as const)
                  .map((source) => ({
                    group:
                      source === "organization"
                        ? t("github.sourceOrganization", {
                            organization: organization.name,
                          })
                        : t("github.sourcePersonal"),
                    options: repositories
                      .filter((r) => r.source === source)
                      .map((r) => ({
                        value: `${r.installation_id} ${r.html_url} ${r.default_branch}`,
                        label: r.full_name,
                      })),
                  }))
                  .filter((g) => g.options.length > 0)}
              />
              <TextField
                id="pick-path"
                name="path"
                label={t("apps.path")}
                description={t("apps.pathHint")}
                placeholder="."
              />
              <TextField
                id="pick-host"
                name="host"
                label={t("wrangler.host")}
                description={t("wrangler.hostImportHint")}
                placeholder="web.example.com"
                pattern={HOST_PATTERN}
                autoComplete="off"
                spellCheck={false}
                className="font-mono"
              />
              <CheckboxField
                name="auto_deploy"
                label={t("apps.autoDeploy")}
                defaultChecked
              />
            </>
          ),
        },
      ]}
    />
  )
}
