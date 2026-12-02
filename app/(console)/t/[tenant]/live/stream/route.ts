import { controlSocket } from "@/lib/control"

/**
 * Server-Sent Events for the live dashboard: relays the management API's WebSocket
 * (`/tenants/{tenant}/live/ws`, a snapshot every two seconds) to the browser, which does not talk
 * to the control plane directly.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ tenant: string }> }
) {
  const { tenant } = await params
  const socket = await controlSocket(
    `/tenants/${encodeURIComponent(tenant)}/live/ws?window=60`
  )
  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    start(controller) {
      const close = () => {
        try {
          controller.close()
        } catch {
          // Already closed.
        }
      }
      socket.addEventListener("message", (event) => {
        controller.enqueue(encoder.encode(`data: ${String(event.data)}\n\n`))
      })
      socket.addEventListener("close", close)
      socket.addEventListener("error", close)
      request.signal.addEventListener("abort", () => socket.close())
    },
    cancel() {
      socket.close()
    },
  })
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
