import { BanIcon, KeyRoundIcon, UsersIcon } from "lucide-react"

import { ActionForm } from "@/components/page/action-form"
import { DataTable } from "@/components/page/data-table"
import { NameCell } from "@/components/page/name-cell"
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
        id="scim-tokens"
        columns={[
          { id: "name", header: t("scim.token"), sortable: true },
          { id: "expires", header: t("tokens.expires"), sortable: true },
          { id: "lastUsed", header: t("tokens.lastUsed"), sortable: true },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={t("scim.empty")}
        emptyIcon={KeyRoundIcon}
        rows={scim.tokens.map((token) => ({
          id: token.id,
          sortValues: {
            name: token.name,
            expires: token.expires_at,
            lastUsed: token.last_used_at,
          },
          cells: {
            name: <NameCell icon={KeyRoundIcon}>{token.name}</NameCell>,
            expires:
              new Date(token.expires_at) < new Date() ? (
                <Badge variant="destructive">{t("tokens.expired")}</Badge>
              ) : (
                date.format(new Date(token.expires_at))
              ),
            lastUsed: token.last_used_at
              ? date.format(new Date(token.last_used_at))
              : "–",
            actions: (
              <ActionForm
                action={revokeScimToken.bind(null, base, token.id)}
                submit={t("scim.revoke")}
                confirm={t("scim.revokeConfirm")}
                variant="destructive"
                icon={<BanIcon />}
              />
            ),
          },
        }))}
      />
      {scim.groups.length > 0 && (
        <div className="mt-4">
          <PagedTable
            page={page}
            name="groups"
            id="scim-groups"
            columns={[
              { id: "name", header: t("scim.group"), sortable: true },
              { id: "members", header: t("scim.members"), sortable: true },
            ]}
            empty="–"
            emptyIcon={UsersIcon}
            rows={scim.groups.map((g) => ({
              id: g.name,
              sortValues: { name: g.name, members: g.members },
              cells: {
                name: <NameCell icon={UsersIcon}>{g.name}</NameCell>,
                members: String(g.members),
              },
            }))}
          />
        </div>
      )}
    </SectionCard>
  )
}
