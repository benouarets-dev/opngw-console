import type { ReadReplication } from "@/lib/types"

/**
 * `read_replication` of a database form (opngw ADR-0125 addendum): `mode`, `primary_region` and
 * `regions` (one entry per region from the region picker, or separated by commas or lines).
 */
export function readReplication(formData: FormData): ReadReplication {
  const primary = String(formData.get("primary_region") ?? "").trim()
  return {
    mode: formData.get("mode") === "auto" ? "auto" : "disabled",
    ...(primary ? { primary_region: primary } : {}),
    regions: [
      ...new Set(
        formData
          .getAll("regions")
          .flatMap((v) => String(v).split(/[\n,]/))
          .map((v) => v.trim())
          .filter(Boolean)
      ),
    ],
  }
}
