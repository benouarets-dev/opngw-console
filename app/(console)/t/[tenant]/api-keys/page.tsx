import { BanIcon, EraserIcon, KeyRoundIcon, RefreshCwIcon } from "lucide-react"

import { ActionForm } from "@/components/action-form"
import { FormTagInput } from "@/components/form-controls"
import { PagedTable } from "@/components/paged-table"
import { SearchBar } from "@/components/search-bar"
import { CreateDialog } from "@/components/create-dialog"
import { TextField } from "@/components/field"
import { PageHeader } from "@/components/page-header"
import { load } from "@/lib/control"
import { matches } from "@/lib/search"
import { getLocale, getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { ApiKey } from "@/lib/types"

import {
  createApiKey,
  eraseCredentialData,
  revokeApiKey,
  rotateApiKey,
} from "../actions"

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
      <PageHeader
        icon={KeyRoundIcon}
        title={t("apiKeys.title")}
        description={t("apiKeys.hint")}
      >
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
              hint={t("apiKeys.expiresHint")}
            />
          </CreateDialog>
        )}
      </PageHeader>
      <SearchBar
        placeholder={t("search.table")}
        value={q}
        reload={t("search.reload")}
      />
      <PagedTable
        paged={{ page, params: { q } }}
        columns={[
          t("common.name"),
          "ID",
          t("apiKeys.scopes"),
          t("apiKeys.expires"),
          "",
        ]}
        empty={t("apiKeys.empty")}
        rows={keys
          .filter((k) => matches(q, k.name))
          .map((k) => [
            <span key="n" className="font-medium">
              {k.name}
            </span>,
            <code key="i" className="text-xs">
              {k.id}
            </code>,
            k.scopes.length ? (
              <code key="s" className="text-xs">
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
          ])}
      />
    </>
  )
}
