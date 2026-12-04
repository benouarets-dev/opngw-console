"use client"

/** Checks or clears every `ids` checkbox of its form (the messages shown on the page). */
export function SelectAll({ label }: { label: string }) {
  return (
    <label className="inline-flex items-center gap-2 text-sm text-muted-foreground">
      <input
        type="checkbox"
        className="size-4 accent-primary"
        onChange={(event) => {
          const checked = event.currentTarget.checked
          event.currentTarget.form
            ?.querySelectorAll<HTMLInputElement>('input[name="ids"]')
            .forEach((box) => {
              box.checked = checked
            })
        }}
      />
      {label}
    </label>
  )
}
