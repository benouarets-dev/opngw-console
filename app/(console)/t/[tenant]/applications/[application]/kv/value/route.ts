import { PUBLIC_ORIGIN, control, fromConsole } from "@/lib/control"
import type { KvValue } from "@/lib/types"

import { kvPage, valueApi } from "../paths"

/**
 * Download of a KV value (ADR-0090) as its bytes (`?env=&ns=&key=`): the management API returns
 * it in base64; the console keeps no copy. Failures lead back to the namespace.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ tenant: string; application: string }> }
) {
  if (!fromConsole(request)) {
    return new Response(null, { status: 403 })
  }
  const { tenant, application: id } = await params
  const query = new URL(request.url).searchParams
  const environment = query.get("env") ?? ""
  const namespace = query.get("ns") ?? ""
  const key = query.get("key") ?? ""
  let value: KvValue
  try {
    value = await control<KvValue>(
      valueApi(tenant, id, environment, namespace, key)
    )
  } catch {
    return Response.redirect(
      new URL(
        `${kvPage(tenant, id, { env: environment, ns: namespace, key })}&download=failed`,
        PUBLIC_ORIGIN
      ),
      303
    )
  }
  const bytes = Buffer.from(value.base64, "base64")
  const name = key.split("/").pop() || "value"
  return new Response(bytes, {
    headers: {
      "content-type": "application/octet-stream",
      "content-length": String(bytes.length),
      "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name)}`,
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  })
}
