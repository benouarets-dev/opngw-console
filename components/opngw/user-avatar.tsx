import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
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

/**
 * Initials on a colour chosen by the e-mail address; no external avatar service. With `src` the
 * picture shows and the initials remain the fallback while it loads or when it fails.
 */
export function UserAvatar({
  name,
  email,
  src,
  className,
}: {
  /** The person's name; the initials come from its first two words. */
  name: string
  /** Picks the colour, so a person keeps theirs; the initials fall back to it without a name. */
  email?: string
  /** An optional picture URL (alt text is the name). */
  src?: string
  /** Size and radius, e.g. `size-6 rounded-full`. */
  className?: string
}) {
  const key = email || name
  let hash = 0
  for (const c of key.toLowerCase()) hash = (hash * 31 + c.charCodeAt(0)) | 0
  return (
    <Avatar
      data-slot="user-avatar"
      className={cn("size-8 rounded-lg", className)}
    >
      {src && (
        <AvatarImage
          src={src}
          alt={name || email || ""}
          className="rounded-[inherit]"
        />
      )}
      <AvatarFallback
        className={cn(
          "rounded-lg text-xs font-medium text-white",
          COLORS[Math.abs(hash) % COLORS.length]
        )}
      >
        {initials(name || email || "")}
      </AvatarFallback>
    </Avatar>
  )
}
