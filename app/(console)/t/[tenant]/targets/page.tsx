import { Trash2Icon, WaypointsIcon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/action-form"
import { CreateDialog } from "@/components/create-dialog"
import { PagedTable } from "@/components/paged-table"
import { SelectField, TextField } from "@/components/field"
import { PageHeader } from "@/components/page-header"
import { RefBadge, RefList } from "@/components/ref-badge"
import { SearchBar } from "@/components/search-bar"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { matches } from "@/lib/search"
import { canWrite, getTenant } from "@/lib/session"
import type { Pool } from "@/lib/types"

import { addTarget, removeTarget } from "../actions"

export const metadata: Metadata = { title: "Targets" }

/** Every target address with the pools it belongs to (targets are members of pools). */
export default async function TargetsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ q?: string; page?: string }>
}) {
  const [{ tenant }, { q, page }] = await Promise.all([params, searchParams])
  const [{ entry }, t, pools] = await Promise.all([
    getTenant(tenant),
    getT(),
    load<Pool[]>(`/tenants/${tenant}/pools`),
  ])
  const base = `/t/${tenant}`
  const writable = canWrite(entry)
  const addresses = [...new Set(pools.flatMap((p) => p.targets))].sort()
  const poolsOf = (address: string) =>
    pools.filter((p) => p.targets.includes(address))
  return (
    <>
      <PageHeader
        icon={WaypointsIcon}
        title={t("targets.addresses")}
        description={t("targets.addressesHint")}
      >
        {writable && pools.length > 0 && (
          <CreateDialog
            trigger={t("targets.add")}
            title={t("targets.add")}
            description={t("targets.addHint")}
            action={addTarget.bind(null, tenant)}
            submit={t("common.create")}
          >
            <TextField
              name="address"
              label={t("targets.address")}
              required
              placeholder="10.0.0.10:8080"
            />
            <SelectField name="pool_id" label={t("routes.pool")} required>
              {pools.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </SelectField>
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
        columns={[t("targets.address"), t("targets.pools"), "mTLS", ""]}
        empty={t("targets.noAddresses")}
        rows={addresses
          .filter((a) => matches(q, a, ...poolsOf(a).map((p) => p.name)))
          .map((a) => {
            const member = poolsOf(a)
            return [
              <code key="a" className="text-sm">
                {a}
              </code>,
              <RefList key="p">
                {member.map((p) => (
                  <RefBadge
                    key={p.id}
                    href={`${base}/target-pools?q=${encodeURIComponent(p.name)}`}
                  >
                    {p.name}
                  </RefBadge>
                ))}
              </RefList>,
              member.some((p) => p.tls) ? t("common.yes") : t("common.no"),
              writable ? (
                <ActionForm
                  key="d"
                  action={removeTarget.bind(null, tenant, a)}
                  submit={t("targets.remove")}
                  confirm={t("targets.removeConfirm")}
                  icon={<Trash2Icon />}
                />
              ) : null,
            ]
          })}
      />
    </>
  )
}
