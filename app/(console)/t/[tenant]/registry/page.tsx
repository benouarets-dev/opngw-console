import { ArrowLeftIcon, ContainerIcon, Trash2Icon } from "lucide-react"
import Link from "next/link"

import { ActionForm } from "@/components/action-form"
import { DataTable } from "@/components/data-table"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { Pager } from "@/components/pager"
import { DetailLayout, Panel, StatusPill, SummaryRow } from "@/components/panel"
import { SearchBar } from "@/components/search-bar"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { CodeBlockCopyButton } from "@/components/ui/code-block"
import { ApiError, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { getTenant } from "@/lib/session"
import type { RegistryRepository, RegistryTag } from "@/lib/types"

import { deleteManifest } from "./actions"

const SIZE = new Intl.NumberFormat("en", {
  notation: "compact",
  style: "unit",
  unit: "byte",
  unitDisplay: "narrow",
})

/**
 * The organization's image registry (ADR-0077): repositories, or the tags of one
 * (`?repository=`), with how to sign in and push in the right rail.
 */
export default async function RegistryPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ q?: string; page?: string; repository?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const [{ organization }, t, locale, info] = await Promise.all([
    getTenant(tenant),
    getT(),
    getLocale(),
    load<{ host: string | null }>("/registry"),
  ])
  const header = (
    <PageHeader
      title={query.repository ?? t("registry.title")}
      description={query.repository ? undefined : t("registry.hint")}
    />
  )
  if (!info.host) {
    return (
      <>
        {header}
        <EmptyState
          icon={ContainerIcon}
          title={t("registry.notConfigured")}
          description={t("registry.notConfiguredHint")}
        />
      </>
    )
  }
  const host = info.host
  // The command line tool speaks plain HTTP only to a local development registry.
  const loginTarget = /^(localhost|127\.0\.0\.1)(:|$)/.test(host)
    ? `http://${host}`
    : host
  const page = pageOf(query.page)
  const paging = {
    q: query.q ?? "",
    offset: String((page - 1) * PAGE_SIZE),
    limit: String(PAGE_SIZE),
  }
  const org = `/organizations/${organization.id}/registry`
  // The repositories also say what the user may do; an unreachable registry is no error page.
  const list = await load<{
    repositories: RegistryRepository[]
    total: number
    can_push: boolean
    can_delete: boolean
  }>(
    `${org}/repositories?${new URLSearchParams(query.repository ? { limit: "1" } : paging)}`
  ).catch((error: unknown) => {
    if (error instanceof ApiError && error.status >= 500) return null
    throw error
  })
  const tags =
    list && query.repository
      ? await load<{ tags: RegistryTag[]; total: number }>(
          `${org}/tags?${new URLSearchParams({ ...paging, repository: query.repository })}`
        )
      : null
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const example = `${host}/${organization.slug}/${query.repository ?? "shop/api"}`

  const rail = (
    <>
      <Panel title={t("registry.connection")}>
        <SummaryRow label={t("registry.host")}>
          <code className="text-xs">{host}</code>
        </SummaryRow>
        <SummaryRow label={t("registry.namespace")}>
          <code className="text-xs">{organization.slug}/</code>
        </SummaryRow>
        {list && (
          <SummaryRow label={t("registry.access")}>
            <StatusPill tone={list.can_push ? "success" : "neutral"}>
              {list.can_push
                ? t("registry.accessPush")
                : t("registry.accessPull")}
            </StatusPill>
          </SummaryRow>
        )}
      </Panel>
      <Panel title={t("registry.signIn")}>
        <div className="flex flex-col gap-3 p-4 text-sm">
          <p className="text-muted-foreground">{t("registry.signInBrowser")}</p>
          <Command value={`opngw registry login ${loginTarget}`} />
          <p className="text-muted-foreground">{t("registry.signInToken")}</p>
          <Command
            value={`echo "$OPNGW_TOKEN" | docker login ${host} -u token --password-stdin`}
          />
        </div>
      </Panel>
      {list?.can_push && (
        <Panel title={t("registry.push")}>
          <div className="flex flex-col gap-3 p-4">
            <Command value={`docker tag shop-api ${example}:1.0`} />
            <Command value={`docker push ${example}:1.0`} />
          </div>
        </Panel>
      )}
    </>
  )

  return (
    <>
      {header}
      <DetailLayout rail={rail}>
        {!list ? (
          <Alert variant="destructive">
            <AlertDescription>{t("registry.unavailable")}</AlertDescription>
          </Alert>
        ) : query.repository && tags ? (
          <>
            <Link
              href="?"
              className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
            >
              <ArrowLeftIcon className="size-4" aria-hidden />
              {t("registry.back")}
            </Link>
            <Panel title={t("registry.tags")}>
              <DataTable
                bare
                columns={[
                  t("registry.tag"),
                  t("registry.digest"),
                  t("registry.size"),
                  t("registry.platforms"),
                  t("registry.created"),
                  "",
                ]}
                empty={t("registry.noTags")}
                rows={tags.tags.map((tag) => [
                  <code key="t" className="font-medium">
                    {tag.tag}
                  </code>,
                  <span key="d" className="flex items-center gap-1">
                    <code className="text-xs text-muted-foreground">
                      {tag.digest.slice(0, 19)}
                    </code>
                    <CodeBlockCopyButton
                      value={`${host}/${organization.slug}/${query.repository}@${tag.digest}`}
                      aria-label={t("common.copy")}
                    />
                  </span>,
                  SIZE.format(tag.size),
                  tag.platforms.join(", ") || "–",
                  tag.created ? date.format(new Date(tag.created)) : "–",
                  <div key="x" className="flex justify-end">
                    {list.can_delete && (
                      <ActionForm
                        action={deleteManifest.bind(
                          null,
                          tenant,
                          organization.id,
                          query.repository as string,
                          tag.digest
                        )}
                        submit={t("registry.deleteManifest")}
                        confirm={t("registry.deleteConfirm")}
                        icon={<Trash2Icon />}
                      />
                    )}
                  </div>,
                ])}
              />
            </Panel>
            <Pager
              page={page}
              total={tags.total}
              params={{ repository: query.repository }}
            />
          </>
        ) : (
          <>
            <SearchBar
              placeholder={t("registry.search")}
              value={query.q}
              reload={t("search.reload")}
            />
            {list.repositories.length === 0 && !query.q ? (
              <EmptyState
                icon={ContainerIcon}
                title={t("registry.empty")}
                description={t("registry.emptyHint")}
              />
            ) : (
              <DataTable
                columns={[t("registry.repository"), t("registry.image")]}
                empty={t("registry.empty")}
                rows={list.repositories.map((r) => [
                  <Link
                    key="n"
                    href={`?${new URLSearchParams({ repository: r.path })}`}
                    className="link-cell"
                  >
                    {r.path}
                  </Link>,
                  <code key="i" className="text-xs text-muted-foreground">
                    {r.image}
                  </code>,
                ])}
              />
            )}
            <Pager page={page} total={list.total} params={{ q: query.q }} />
          </>
        )}
      </DetailLayout>
    </>
  )
}

/** A command with a copy button. */
function Command({ value }: { value: string }) {
  return (
    <div className="flex items-start gap-2 rounded-md bg-muted px-3 py-2">
      <code className="min-w-0 flex-1 text-xs break-all">{value}</code>
      <CodeBlockCopyButton value={value} aria-label="Copy" />
    </div>
  )
}
