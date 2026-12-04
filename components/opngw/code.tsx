"use client"

import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
} from "@/components/ui/code-block"
import { useHighlightedCode } from "@/hooks/use-highlighted-code"
import { cn } from "@/lib/utils"

/**
 * Code, commands, configuration or key material in a shadcn/ui code block with a copy button.
 * `language` is a language of the code block's highlighter (bash, yaml, json, ts, …); anything
 * else, such as `pem` or `plain`, renders as plain text. `size="sm"` is for short snippets.
 */
export function Code({
  value,
  language = "plain",
  title,
  lineNumbers = false,
  wrap = false,
  size = "default",
  copy = true,
  copyLabel = "Copy",
  className,
  contentClassName,
}: {
  value: string
  language?: string
  /** File name or language, shown in the header. */
  title?: React.ReactNode
  lineNumbers?: boolean
  /** Wrap long lines instead of scrolling (tokens, keys, logs). */
  wrap?: boolean
  size?: "default" | "sm"
  copy?: boolean
  copyLabel?: string
  className?: string
  /** E.g. a maximum height (`max-h-96`) for long output. */
  contentClassName?: string
}) {
  const lines = useHighlightedCode(value, language)
  const actions = copy && (
    <CodeBlockActions>
      <CodeBlockCopyButton value={value} aria-label={copyLabel} />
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
