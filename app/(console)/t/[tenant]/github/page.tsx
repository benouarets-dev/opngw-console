import { redirect } from "next/navigation"

/** GitHub connections moved to the account (ADR-0084); old links land there. */
export default function TenantGitHubPage() {
  redirect("/settings/github")
}
