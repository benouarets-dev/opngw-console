import { CreateFlow } from "@/components/page/create-flow"
import { TextField } from "@/components/page/fields"
import { ApiError, control, errorMessage } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { RepositoryDetection } from "@/lib/types"

import {
  createWithPreset,
  importRepository,
} from "@/app/(console)/t/[tenant]/applications/actions"

/**
 * A repository without an `opngw.yaml` (the import led here): the framework opngw recognized,
 * offered as a preset to create the application with, or how to make the repository deployable.
 */
export default async function FromPresetPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{
    repository?: string
    branch?: string
    path?: string
    installation?: string
    auto_deploy?: string
  }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const [{ organization, entry }, t] = await Promise.all([
    getTenant(tenant),
    getT(),
  ])
  const repository = {
    repository: query.repository ?? "",
    branch: query.branch || "main",
    path: query.path ?? "",
  }
  const installation = Number(query.installation) || null
  let detected: RepositoryDetection | null = null
  let failure: string | null = null
  try {
    detected = await control<RepositoryDetection>(
      `/tenants/${tenant}/applications/detect`,
      {
        method: "POST",
        body: {
          ...repository,
          ...(installation !== null ? { installation_id: installation } : {}),
        },
      }
    )
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw error
    failure = errorMessage(error)
  }
  const found = Boolean(detected?.preset && detected.starter)
  const hidden = (
    <>
      <input type="hidden" name="repository" value={repository.repository} />
      <input type="hidden" name="branch" value={repository.branch} />
      <input type="hidden" name="path" value={repository.path} />
      {installation !== null && (
        <>
          <input type="hidden" name="installation" value={installation} />
          {query.auto_deploy !== "0" && (
            <input type="hidden" name="auto_deploy" value="on" />
          )}
        </>
      )}
    </>
  )
  const token =
    installation === null ? (
      <TextField
        name="token"
        label={t("apps.token")}
        description={t("apps.tokenHint")}
        type="password"
        autoComplete="off"
      />
    ) : null
  const where = [
    repository.repository.replace(/^https:\/\/github\.com\//, ""),
    `@${repository.branch}`,
    repository.path ? ` · ${repository.path}` : "",
  ].join("")
  const summary = (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
      <dt className="text-muted-foreground">{t("apps.repository")}</dt>
      <dd className="min-w-0 truncate font-mono text-xs leading-5">{where}</dd>
      {found && detected && (
        <>
          <dt className="text-muted-foreground">{t("apps.preset")}</dt>
          <dd className="font-medium">{detected.preset}</dd>
          {detected.kind && (
            <>
              <dt className="text-muted-foreground">{t("appPreset.kind")}</dt>
              <dd>{t(`apps.kind.${detected.kind}`)}</dd>
            </>
          )}
          {detected.port !== null && (
            <>
              <dt className="text-muted-foreground">{t("apps.port")}</dt>
              <dd className="tabular-nums">{detected.port}</dd>
            </>
          )}
        </>
      )}
    </dl>
  )
  return (
    <CreateFlow
      title={t("appPreset.title")}
      description={t("appPreset.hint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      // Without a framework, the form only tries the import again (after adding a file).
      action={(found ? createWithPreset : importRepository).bind(null, tenant)}
      submit={found ? t("appPreset.create") : t("appPreset.retry")}
      cancelHref={`/t/${tenant}/applications`}
      steps={[
        {
          value: "preset",
          label: found ? t("appPreset.found") : t("appPreset.notFound"),
          description: found
            ? t("appPreset.foundHint")
            : (failure ?? t("appPreset.notFoundHint")),
          content: (
            <>
              {hidden}
              {summary}
              {token}
            </>
          ),
        },
      ]}
    />
  )
}
