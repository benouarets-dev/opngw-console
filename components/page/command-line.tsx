import { CopyButton } from "@/components/page/copy-button"

/** A shell command (or any one-line snippet) in a mono box with a copy button. */
export function CommandLine({ value }: { value: string }) {
  return (
    <div className="flex items-start gap-2 rounded-md border bg-muted/50 px-3 py-2">
      <code className="min-w-0 flex-1 font-mono text-xs leading-5 break-all">
        {value}
      </code>
      <CopyButton value={value} />
    </div>
  )
}
