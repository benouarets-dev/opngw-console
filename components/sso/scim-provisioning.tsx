import { BanIcon } from "lucide-react"

import { ActionForm } from "@/components/page/action-form"
import { DataTable } from "@/components/page/data-table"
import { PagedTable } from "@/components/page/paged-table"
import { SectionCard } from "@/components/page/section-card"
import { Badge } from "@/components/ui/badge"
import { getLocale, getT } from "@/lib/i18n/server"
import { revokeScimToken } from "@/lib/sso-actions"
import type { ScimView } from "@/lib/types"

/** SCIM 2.0: where the identity provider provisions people and groups to, and its tokens. */
export async function ScimProvisioning({
  base,
  scim,
  page,
}: {
  base: string
  scim: ScimView
  /** `?groups=` of the address. */
  page: string | undefined
}) {
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const time = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  return (
    <SectionCard title={t("scim.title")} description={t("scim.hint")}>
      <p className="mb-3 text-sm">
        {scim.base_url ? (
          <>
            {t("scim.url")}:{" "}
            <code className="font-mono text-xs break-all select-all">
              {scim.base_url}
            </code>
          </>
        ) : (
          t("scim.noUrl")
        )}
      </p>
      <p className="mb-3 text-sm text-muted-foreground">
        {t("scim.summary")
          .replace("{users}", String(scim.users))
          .replace("{groups}", String(scim.groups.length))}
      </p>
      <DataTable
        columns={[
          t("scim.token"),
          t("tokens.expires"),
          t("tokens.lastUsed"),
          "",
        ]}
        empty={t("scim.empty")}
        rows={scim.tokens.map((token) => [
          token.name,
          new Date(token.expires_at) < new Date() ? (
            <Badge key="e" variant="destructive">
              {t("tokens.expired")}
            </Badge>
          ) : (
            date.format(new Date(token.expires_at))
          ),
          token.last_used_at ? time.format(new Date(token.last_used_at)) : "–",
          <div key="x" className="flex justify-end">
            <ActionForm
              action={revokeScimToken.bind(null, base, token.id)}
              submit={t("scim.revoke")}
              confirm={t("scim.revokeConfirm")}
              icon={<BanIcon />}
            />
          </div>,
        ])}
      />
      {scim.groups.length > 0 && (
        <div className="mt-4">
          <PagedTable
            page={page}
            name="groups"
            columns={[t("scim.group"), t("scim.members")]}
            empty="–"
            rows={scim.groups.map((g) => [g.name, String(g.members)])}
          />
        </div>
      )}
    </SectionCard>
  )
}
