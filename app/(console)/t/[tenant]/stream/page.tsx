import { FilmIcon, LockIcon } from "lucide-react"
import type { Metadata } from "next"

import { ScrollLink } from "@/components/app/link"
import { NameCell } from "@/components/app/name-cell"
import { NewButton } from "@/components/app/new-button"
import { CursorPager } from "@/components/app/pager"
import { ResourceList } from "@/components/app/resource-list"
import { FilterMenu } from "@/components/opngw/filter-menu"
import { PageHeader } from "@/components/opngw/page-header"
import { SearchField } from "@/components/opngw/search-field"
import { formatBytes } from "@/lib/bytes"
import { getLocale, getT } from "@/lib/i18n/server"
import { listUrl, oneOf } from "@/lib/list"
import { PAGE_SIZE } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type { StreamVideoList } from "@/lib/types"

import {
  formatDuration,
  loadStream,
  NotConfigured,
  STREAM_STATES,
  StreamTabs,
  streamPath,
  VideoState,
  videoName,
} from "./shared"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("stream.title") }
}

/**
 * The tenant's Stream videos (opngw ADR-0131), newest first, with a search over names and a
 * state filter in the URL. Pages follow by creation time: `before` is the oldest video of the
 * previous page, the earlier cursors travel in `trail`.
 */
export default async function StreamPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{
    search?: string
    status?: string
    before?: string
    trail?: string
  }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const before = query.before?.trim() || undefined
  const trail = (query.trail ?? "").split(",").filter(Boolean)
  const state = {
    search: query.search?.trim() || undefined,
    status: oneOf(STREAM_STATES, query.status),
  }
  const api = new URLSearchParams({ limit: String(PAGE_SIZE) })
  if (state.search) api.set("search", state.search)
  if (state.status) api.set("status", state.status)
  if (before) api.set("before", before)
  const [{ entry }, t, locale, list] = await Promise.all([
    getTenant(tenant),
    getT(),
    getLocale(),
    loadStream<StreamVideoList>(`${streamPath(tenant)}?${api}`),
  ])
  const writable = canWrite(entry)
  const time = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const url = listUrl(state)
  const upload = writable && list && (
    <NewButton href={`/t/${tenant}/stream/upload`}>
      {t("stream.uploadVideo")}
    </NewButton>
  )
  const videos = list?.result ?? []
  const last = videos.at(-1)
  const next = list && list.range > 0 && last ? last.created : null
  const page = trail.length + (before ? 2 : 1)
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("stream.title")} description={t("stream.hint")}>
        {upload}
      </PageHeader>
      <StreamTabs tenant={tenant} value="videos" />
      {list ? (
        <ResourceList
          id="stream-videos"
          toolbar={
            <>
              <SearchField
                name="search"
                value={state.search}
                keep={{ status: state.status }}
                placeholder={t("stream.searchPlaceholder")}
              />
              <FilterMenu
                label={t("filter.title")}
                linkAs={ScrollLink}
                active={!!state.status}
                groups={[
                  {
                    label: t("common.status"),
                    items: [
                      {
                        label: t("filter.all"),
                        href: url({ status: undefined }),
                        checked: !state.status,
                      },
                      ...STREAM_STATES.map((s) => ({
                        label: t(`stream.state.${s}`),
                        href: url({ status: s }),
                        checked: state.status === s,
                      })),
                    ],
                  },
                ]}
              />
            </>
          }
          filtered={!!(state.search || state.status)}
          columns={[
            { id: "name", header: t("common.name") },
            { id: "state", header: t("common.status") },
            { id: "duration", header: t("stream.duration"), align: "right" },
            { id: "size", header: t("stream.size"), align: "right" },
            { id: "created", header: t("common.created") },
          ]}
          empty={t("stream.empty")}
          emptyDescription={t("stream.emptyHint")}
          emptyIcon={FilmIcon}
          emptyAction={upload}
          rows={videos.map((v) => ({
            id: v.uid,
            cells: {
              name: (
                <NameCell
                  icon={v.requireSignedURLs ? LockIcon : FilmIcon}
                  href={`/t/${tenant}/stream/${encodeURIComponent(v.uid)}`}
                >
                  <span className="flex flex-col">
                    <span className="truncate">{videoName(v)}</span>
                    <code className="font-mono text-xs text-muted-foreground">
                      {v.uid}
                    </code>
                  </span>
                </NameCell>
              ),
              state: <VideoState video={v} />,
              duration: (
                <span className="tabular-nums">
                  {formatDuration(v.duration)}
                </span>
              ),
              size: v.size > 0 ? formatBytes(locale, v.size) : "–",
              created: (
                <span className="whitespace-nowrap">
                  {time.format(new Date(v.created))}
                </span>
              ),
            },
          }))}
          footer={
            <CursorPager
              href={(cursor, nextTrail) =>
                url({
                  before: cursor,
                  trail: nextTrail.length > 0 ? nextTrail.join(",") : undefined,
                })
              }
              cursor={before}
              trail={trail}
              next={next}
              range={t("stream.range", { page: String(page) })}
            />
          }
        />
      ) : (
        <NotConfigured />
      )}
    </div>
  )
}
