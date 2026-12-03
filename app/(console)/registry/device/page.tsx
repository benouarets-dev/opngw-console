import { redirect } from "next/navigation"

/**
 * The former approval page of `opngw registry login` (ADR-0077): device logins of every client
 * are approved at `/device` now (ADR-0089).
 */
export default async function RegistryDeviceRedirect({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>
}) {
  const { code } = await searchParams
  redirect(code ? `/device?${new URLSearchParams({ code })}` : "/device")
}
