import { notFound } from "next/navigation"

import { CreateFlow } from "@/components/app/create-flow"
import { TextField } from "@/components/page/fields"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { ContainerRegistry } from "@/lib/types"

import { saveRegistry } from "@/app/(console)/t/[tenant]/container-registries/actions"

/**
 * Adds an external container registry, or (`?id=`) replaces host, login and password of one: the
 * password is write-only, so replacing always asks for it again (opngw ADR-0167).
 */
export default async function NewContainerRegistryPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ id?: string }>
}) {
  const [{ tenant }, { id }] = await Promise.all([params, searchParams])
  const [{ organization, entry }, t] = await Promise.all([
    getTenant(tenant),
    getT(),
  ])
  let current: ContainerRegistry | undefined
  if (id) {
    const registries = await load<ContainerRegistry[]>(
      `/tenants/${tenant}/container-registries`
    )
    current = registries.find((r) => r.id === id)
    if (!current) notFound()
  }
  const back = `/t/${tenant}/container-registries`
  const title = current
    ? t("containerRegistries.replaceTitle")
    : t("containerRegistries.new")
  return (
    <CreateFlow
      title={title}
      description={current?.name}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={saveRegistry.bind(null, tenant, current?.id ?? null)}
      submit={
        current
          ? t("containerRegistries.replace")
          : t("containerRegistries.add")
      }
      cancelHref={back}
      doneHref={back}
      steps={[
        {
          value: "registry",
          label: t("containerRegistries.registry"),
          description: t("containerRegistries.registryHint"),
          content: (
            <>
              <TextField
                name="name"
                label={t("common.name")}
                description={t("containerRegistries.nameHint")}
                required={!current}
                disabled={Boolean(current)}
                defaultValue={current?.name}
                pattern="[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?"
                placeholder="ghcr"
                className="font-mono"
              />
              <TextField
                name="host"
                label={t("containerRegistries.host")}
                description={t("containerRegistries.hostHint")}
                required
                defaultValue={current?.host}
                pattern="[a-z0-9.\-]+(:[0-9]{1,5})?"
                placeholder="ghcr.io"
                className="font-mono"
              />
            </>
          ),
        },
        {
          value: "login",
          label: t("containerRegistries.login"),
          description: t("containerRegistries.loginHint"),
          content: (
            <>
              <TextField
                name="username"
                label={t("containerRegistries.username")}
                required
                maxLength={256}
                defaultValue={current?.username}
                autoComplete="off"
              />
              <TextField
                name="password"
                type="password"
                label={t("containerRegistries.password")}
                description={t("containerRegistries.passwordHint")}
                required
                maxLength={4096}
                autoComplete="new-password"
              />
            </>
          ),
        },
      ]}
    />
  )
}
