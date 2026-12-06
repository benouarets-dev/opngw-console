import { OnThisPage } from "@/components/opngw/on-this-page"

/** A detail page: the main column of cards and a rail on the right for summary and next steps. */
export function DetailLayout({
  rail,
  children,
}: {
  rail: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex min-w-0 flex-col gap-6">{children}</div>
      <aside className="flex min-w-0 flex-col gap-6">{rail}</aside>
    </div>
  )
}

export interface TocEntry {
  id: string
  label: React.ReactNode
  /** Red entry (danger zone). */
  danger?: boolean
}

/**
 * A long settings page (Cloudflare style): a stack of cards with a sticky table of contents on the
 * right that jumps to each card (`id`). The contents hide below `xl`.
 */
export function TocLayout({
  toc,
  label,
  children,
}: {
  toc: TocEntry[]
  /** Accessible name of the contents. */
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_13rem]">
      <div className="flex min-w-0 flex-col gap-6">{children}</div>
      <OnThisPage
        className="sticky top-20 hidden xl:flex"
        labels={{ title: label }}
        headings={toc.map((entry) => ({
          id: entry.id,
          depth: 2,
          title: entry.danger ? (
            <span className="text-destructive">{entry.label}</span>
          ) : (
            entry.label
          ),
        }))}
      />
    </div>
  )
}
