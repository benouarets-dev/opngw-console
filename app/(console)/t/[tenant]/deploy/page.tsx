import { GitBranchIcon, LockIcon } from "lucide-react"

import { ActionForm } from "@/components/app/action-form"
import { EmptyState } from "@/components/opngw/empty-state"
import { CheckboxField, TextField } from "@/components/page/fields"
import { PageHeader } from "@/components/opngw/page-header"
import { Stepper } from "@/components/opngw/stepper"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { GitHubConnection, GitHubRepository } from "@/lib/types"

import { importRepository } from "../applications/actions"

/**
 * One-click deployment of a repository (`/deploy?repository=…`, a wizard): import it as an
 * application; the application page then asks for whatever is missing and deploys.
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
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <PageHeader title={t("deploy.title")} description={t("deploy.hint")} />
      <Stepper
        label={t("deploy.title")}
        current={0}
        steps={[
          t("deploy.stepImport"),
          t("deploy.stepInputs"),
          t("deploy.stepDeploy"),
        ]}
      />
      {canWrite(entry) ? (
        <ActionForm
          action={importRepository.bind(null, tenant)}
          submit={t("deploy.import")}
          success={false}
          title={
            <span className="flex items-center gap-2">
              <GitBranchIcon className="size-4 text-muted-foreground" />
              <span className="truncate">
                {repository || t("deploy.noRepository")}
              </span>
            </span>
          }
          hint={installed ? t("deploy.installedHint") : undefined}
        >
          <TextField
            name="repository"
            label={t("apps.repository")}
            defaultValue={repository}
            required
            type="url"
            pattern="https://github\.com/.+/.+"
            placeholder="https://github.com/acme/shop"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              name="branch"
              label={t("apps.branch")}
              defaultValue={query.branch ?? installed?.default_branch ?? "main"}
              required
            />
            <TextField
              name="path"
              label={t("apps.path")}
              description={t("apps.pathHint")}
              defaultValue={query.path ?? ""}
              placeholder="."
            />
          </div>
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
              description={t("apps.tokenHint")}
              type="password"
              autoComplete="off"
            />
          )}
        </ActionForm>
      ) : (
        <EmptyState icon={LockIcon} title={t("deploy.readOnly")} />
      )}
    </div>
  )
}
