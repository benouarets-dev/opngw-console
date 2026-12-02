/** Whether any of the values contains the search query (case-insensitive); no query matches all. */
export function matches(
  query: string | undefined,
  ...values: (string | null | undefined)[]
): boolean {
  const q = query?.trim().toLowerCase()
  return !q || values.some((v) => v?.toLowerCase().includes(q))
}
