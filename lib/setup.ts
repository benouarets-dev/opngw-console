import { cookies } from "next/headers"

/** Cookie that hides the quick start on the overview of one tenant. */
export const guideCookie = (tenant: string) => `opngw_guide_${tenant}`

/** Whether the person hid the quick start of this tenant. */
export async function guideDismissed(tenant: string): Promise<boolean> {
  return (await cookies()).get(guideCookie(tenant))?.value === "hidden"
}
