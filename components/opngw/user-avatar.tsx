import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"

const COLORS = [
  "bg-sky-600",
  "bg-violet-600",
  "bg-emerald-600",
  "bg-amber-600",
  "bg-rose-600",
  "bg-indigo-600",
  "bg-teal-600",
  "bg-fuchsia-600",
]

/** Up to two initials of a name. */
export function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "?"
  )
}

/** Initials on a colour chosen by the e-mail address; no external avatar service. */
export function UserAvatar({
  name,
  email,
  className,
}: {
  name: string
  email: string
  className?: string
}) {
  let hash = 0
  for (const c of email.toLowerCase()) hash = (hash * 31 + c.charCodeAt(0)) | 0
  return (
    <Avatar className={cn("size-8 rounded-lg", className)}>
      <AvatarFallback
        className={cn(
          "rounded-lg text-xs font-medium text-white",
          COLORS[Math.abs(hash) % COLORS.length]
        )}
      >
        {initials(name || email)}
      </AvatarFallback>
    </Avatar>
  )
}
