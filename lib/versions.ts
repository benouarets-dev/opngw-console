import type { ApiVersion, VersionStatus } from "@/lib/types"

/**
 * The status a version has for clients at `now` (ms): a deprecated version is retired once its
 * sunset has passed – the gateways answer 410 without another deployment.
 */
export function liveStatus(version: ApiVersion, now: number): VersionStatus {
  return version.status === "deprecated" &&
    version.sunset_at !== null &&
    Date.parse(version.sunset_at) <= now
    ? "retired"
    : version.status
}
