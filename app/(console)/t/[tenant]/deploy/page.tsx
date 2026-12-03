import { ActionForm } from "@/components/action-form"
import { CheckboxField, TextField } from "@/components/field"
import { PageHeader } from "@/components/page-header"
import { SettingsPanel, SettingsSection } from "@/components/settings-list"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { GitHubConnection, GitHubRepository } from "@/lib/types"

import { importRepository } from "../applications/actions"

/**
 * One-click deployment of a repository (`/deploy?repository=…`): import it as an application;
 * the application page then asks for whatever is missing and deploys.
 */
export default async function DeployPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ repository?: string; branch?: string; path?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const { entry } = await getTenant(tenant)
  const [t, connection] = await Promise.all([
    getT(),
    load<GitHubConnection>(`/tenants/${tenant}/github`),
  ])
  const repositories =
    connection.installations.length > 0
      ? await load<GitHubRepository[]>(`/tenants/${tenant}/github/repositories`)
      : []
  const repository = (query.repository ?? "").replace(/\.git$/, "")
  const installed = repositories.find(
    (r) => r.html_url.toLowerCase() === repository.toLowerCase()
  )
  return (
    <>
      <PageHeader title={t("deploy.title")} description={t("deploy.hint")} />
      <SettingsSection title={repository || t("deploy.noRepository")}>
        <SettingsPanel>
          {canWrite(entry) ? (
            <ActionForm
              action={importRepository.bind(null, tenant)}
              submit={t("deploy.import")}
            >
              <TextField
                name="repository"
                label={t("apps.repository")}
                defaultValue={repository}
                required
                type="url"
                pattern="https://github\\.com/.+/.+"
              />
              <TextField
                name="branch"
                label={t("apps.branch")}
                defaultValue={
                  query.branch ?? installed?.default_branch ?? "main"
                }
                required
              />
              <TextField
                name="path"
                label={t("apps.path")}
                hint={t("apps.pathHint")}
                defaultValue={query.path ?? ""}
              />
              {installed ? (
                <>
                  <input
                    type="hidden"
                    name="installation"
                    value={String(installed.installation_id)}
                  />
                  <CheckboxField
                    name="auto_deploy"
                    label={t("apps.autoDeploy")}
                    defaultChecked
                  />
                </>
              ) : (
                <TextField
                  name="token"
                  label={t("apps.token")}
                  hint={t("apps.tokenHint")}
                  type="password"
                  autoComplete="off"
                />
              )}
            </ActionForm>
          ) : (
            <p className="text-sm text-muted-foreground">
              {t("deploy.readOnly")}
            </p>
          )}
        </SettingsPanel>
      </SettingsSection>
    </>
  )
}
