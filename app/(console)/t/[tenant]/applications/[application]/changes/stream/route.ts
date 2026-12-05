import { controlAs, errorMessage, fromConsole } from "@/lib/control"
import type { ChangeEvent } from "@/lib/types"

import { changesApi } from "../paths"

/** How long the relay waits between reads once it has caught up. */
const PAUSE_MS = 2000

/**
 * Live tail of a database change stream (opngw ADR-0128) as Server-Sent Events: reads
 * `…/changes/{resource}/events` after `after` (the stream's head when the page loaded), sends
 * every event as a `change` event and reads again once it has caught up. Reading consumes
 * nothing. A failed read becomes one `error` event, so the EventSource stops.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ tenant: string; application: string }> }
) {
  if (!fromConsole(request)) {
    return new Response(null, { status: 403 })
  }
  const { tenant, application } = await params
  const query = new URL(request.url).searchParams
  const environment = query.get("environment") ?? ""
  const resource = query.get("resource") ?? ""
  let after = query.get("after") ?? ""
  const base = `${changesApi(encodeURIComponent(tenant), encodeURIComponent(application), environment)}/${encodeURIComponent(resource)}/events`
  const call = await controlAs()
  const encoder = new TextEncoder()
  const signal = request.signal
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: string) =>
        controller.enqueue(
          encoder.encode(
            `event: ${event}\ndata: ${data.replace(/\r?\n/g, " ")}\n\n`
          )
        )
      const wait = () =>
        new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, PAUSE_MS)
          signal.addEventListener(
            "abort",
            () => {
              clearTimeout(timer)
              resolve()
            },
            { once: true }
          )
        })
      // A comment opens the stream at once, so the browser shows it as connected.
      controller.enqueue(encoder.encode(": connected\n\n"))
      while (!signal.aborted) {
        try {
          const search = new URLSearchParams({ limit: "100" })
          if (after) search.set("after", after)
          const page = await call<{
            events: ChangeEvent[]
            cursor: string | null
          }>(`${base}?${search}`)
          for (const event of page.events) {
            send("change", JSON.stringify(event))
            after = event.cursor
          }
          if (page.cursor) continue
        } catch (error) {
          if (!signal.aborted) send("error", errorMessage(error))
          break
        }
        await wait()
      }
      try {
        controller.close()
      } catch {
        // Already closed by the browser.
      }
    },
  })
  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  })
}
