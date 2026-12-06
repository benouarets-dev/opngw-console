"use client"

import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
} from "@/components/ui/code-block"
import {
  CopyButton,
  type CopyButtonLabels,
} from "@/components/opngw/copy-button"
import { useHighlightedCode } from "@/hooks/use-highlighted-code"
import { cn } from "@/lib/utils"

/**
 * Code, commands, configuration or key material in a shadcn/ui code block with a copy button.
 * `language` is a language of the code block's highlighter (bash, yaml, json, ts, …); anything
 * else, such as `pem` or `plain`, renders as plain text. `size="sm"` is for short snippets.
 */
export function Code({
  value,
  display,
  language = "plain",
  title,
  lineNumbers = false,
  wrap = false,
  size = "default",
  copy = true,
  copyLabel,
  labels,
  className,
  contentClassName,
}: {
  /** The code; copied as is. */
  value: string
  /** Shown instead of `value` (e.g. a masked secret); the copy button still copies `value`. */
  display?: string
  /** A language of the highlighter (bash, yaml, json, ts, …); anything else is plain text. */
  language?: string
  /** File name or language, shown in the header. */
  title?: React.ReactNode
  /** Number the lines. */
  lineNumbers?: boolean
  /** Wrap long lines instead of scrolling (tokens, keys, logs). */
  wrap?: boolean
  /** `sm` for short snippets. */
  size?: "default" | "sm"
  /** Show the copy button. */
  copy?: boolean
  /** @deprecated Use `labels.copy`. */
  copyLabel?: string
  /** Texts of the copy button; see `COPY_BUTTON_LABELS`. */
  labels?: Partial<CopyButtonLabels>
  className?: string
  /** E.g. a maximum height (`max-h-96`) for long output. */
  contentClassName?: string
}) {
  const lines = useHighlightedCode(display ?? value, language)
  const actions = copy && (
    <CodeBlockActions>
      <CopyButton
        value={value}
        toast={false}
        labels={{ ...(copyLabel ? { copy: copyLabel } : null), ...labels }}
      />
    </CodeBlockActions>
  )
  return (
    <CodeBlock size={size} className={cn("bg-muted/30", className)}>
      {title ? (
        <CodeBlockHeader>
          <CodeBlockTitle>{title}</CodeBlockTitle>
          {actions}
        </CodeBlockHeader>
      ) : (
        actions
      )}
      <CodeBlockContent
        lineNumbers={lineNumbers}
        wrap={wrap}
        className={contentClassName}
      >
        {lines.map((line, index) => (
          <CodeBlockLine key={index}>{line}</CodeBlockLine>
        ))}
      </CodeBlockContent>
    </CodeBlock>
  )
}
