import { BanIcon, EraserIcon, KeyRoundIcon, RefreshCwIcon } from "lucide-react"

import { ActionForm } from "@/components/page/action-form"
import { CreateDialog } from "@/components/page/create-dialog"
import { SearchField } from "@/components/page/data-table"
import { TextField } from "@/components/page/fields"
import { FormTagInput } from "@/components/page/form-controls"
import { PageHeader } from "@/components/page/page-header"
import { PagedTable } from "@/components/page/paged-table"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { matches } from "@/lib/search"
import { canWrite, getTenant } from "@/lib/session"
import type { ApiKey } from "@/lib/types"

import {
  createApiKey,
  eraseCredentialData,
  revokeApiKey,
  rotateApiKey,
} from "../actions"

/** API keys of the tenant: the secret is shown once at creation and rotation. */
export default async function ApiKeysPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ q?: string; page?: string }>
}) {
  const [{ tenant }, { q, page }] = await Promise.all([params, searchParams])
  const { entry } = await getTenant(tenant)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const keys = await load<ApiKey[]>(`/tenants/${tenant}/api-keys`)
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  return (
    <>
      <PageHeader title={t("apiKeys.title")} description={t("apiKeys.hint")}>
        {writable && (
          <CreateDialog
            trigger={t("apiKeys.new")}
            title={t("apiKeys.new")}
            action={createApiKey.bind(null, tenant)}
            submit={t("common.create")}
          >
            <TextField
              name="name"
              label={t("common.name")}
              required
              maxLength={100}
              placeholder="billing-service"
            />
            <FormTagInput
              name="scopes"
              label={t("apiKeys.scopes")}
              description={t("access.scopesHint")}
              placeholder="orders:read"
            />
            <TextField
              name="expires_in_days"
              type="number"
              min={1}
              label={t("apiKeys.expiresInDays")}
              description={t("apiKeys.expiresHint")}
            />
          </CreateDialog>
        )}
      </PageHeader>
      <PagedTable
        page={page}
        params={{ q }}
        toolbar={<SearchField placeholder={t("search.table")} value={q} />}
        columns={[
          t("common.name"),
          "ID",
          t("apiKeys.scopes"),
          t("apiKeys.expires"),
          { label: "", align: "right", className: "w-0" },
        ]}
        empty={t("apiKeys.empty")}
        emptyIcon={KeyRoundIcon}
        rows={keys
          .filter((k) => matches(q, k.name))
          .map((k) => ({
            key: k.id,
            cells: [
              <span key="n" className="font-medium">
                {k.name}
              </span>,
              <code key="i" className="font-mono text-xs text-muted-foreground">
                {k.id}
              </code>,
              k.scopes.length ? (
                <code key="s" className="font-mono text-xs">
                  {k.scopes.join(" ")}
                </code>
              ) : (
                "–"
              ),
              k.expires_at
                ? date.format(new Date(k.expires_at))
                : t("apiKeys.never"),
              <div key="x" className="flex justify-end gap-1">
                {writable && (
                  <>
                    <ActionForm
                      action={rotateApiKey.bind(null, tenant, k.id)}
                      submit={t("apiKeys.rotate")}
                      icon={<RefreshCwIcon />}
                    />
                    <ActionForm
                      action={revokeApiKey.bind(null, tenant, k.id)}
                      submit={t("apiKeys.revoke")}
                      icon={<BanIcon />}
                    />
                  </>
                )}
                {entry.role === "admin" && (
                  <ActionForm
                    action={eraseCredentialData.bind(null, tenant, k.id)}
                    submit={t("apiKeys.eraseData")}
                    confirm={t("apiKeys.eraseConfirm")}
                    icon={<EraserIcon />}
                  />
                )}
              </div>,
            ],
          }))}
      />
    </>
  )
}
