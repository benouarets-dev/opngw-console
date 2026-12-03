/**
 * The state of a list page in the URL: `q`, `sort`, `view` and filters. Default values are left
 * out (`undefined`), so a link to the default list is a clean URL.
 */
export type ListState = Record<string, string | undefined>

/** Builds URLs of a list with some parameters changed (`undefined` removes one); paging starts over. */
export function listUrl(state: ListState) {
  return (change: ListState = {}) => {
    const next = new URLSearchParams()
    for (const [k, v] of Object.entries({ ...state, ...change }))
      if (v) next.set(k, v)
    const s = next.toString()
    return s ? `?${s}` : "?"
  }
}

/** The value if it is one of the allowed ones (a filter or sort from the URL). */
export function oneOf<T extends string>(
  values: readonly T[],
  value: string | string[] | undefined
): T | undefined {
  return values.find((v) => v === value)
}

/** Compares ISO timestamps newest first. */
export function newestFirst(a: string, b: string) {
  return b.localeCompare(a)
}
