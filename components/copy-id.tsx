import { CodeBlockCopyButton } from "@/components/ui/code-block"

/** An id people hand to other tools (`sub`, `org_id`), with a button to copy it. */
export function CopyId({ value, label }: { value: string; label: string }) {
  return (
    <span className="flex items-center gap-1 text-xs text-muted-foreground">
      <span className="font-mono">{value}</span>
      <CodeBlockCopyButton value={value} aria-label={label} />
    </span>
  )
}
