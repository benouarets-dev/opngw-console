import { cn } from "@/lib/utils"

type Ink = "black" | "white"

function src(kind: "logo" | "icon", ink: Ink) {
  return kind === "logo"
    ? `/brand/opngw-${ink}.png`
    : `/brand/opngw-icon-${ink}.png`
}

const LOGO_SIZES = {
  xs: "h-[13px] w-[73px]",
  sm: "h-3.5 w-[78px]",
  md: "h-[22px] w-[124px]",
} as const

const ICON_SIZES = {
  sm: "h-4 w-[25px]",
  md: "h-5 w-[32px]",
} as const

/** Full opngw wordmark (cloud icon + text) with explicit aspect-locked dimensions for all browsers. */
export function OpngwLogo({
  size = "md",
  className,
  alt = "opngw",
  lightInk = "black",
  darkInk = "white",
}: {
  size?: keyof typeof LOGO_SIZES
  className?: string
  alt?: string
  lightInk?: Ink
  darkInk?: Ink
}) {
  const box = cn("inline-block shrink-0", LOGO_SIZES[size], className)
  if (lightInk === darkInk) {
    return (
      <span className={box}>
        {/* eslint-disable-next-line @next/next/no-img-element -- static brand asset served from /public/brand */}
        <img
          src={src("logo", lightInk)}
          alt={alt}
          width={3446}
          height={614}
          decoding="async"
          className="block size-full object-contain"
        />
      </span>
    )
  }
  return (
    <span className={box}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static brand asset served from /public/brand */}
      <img
        src={src("logo", lightInk)}
        alt={alt}
        width={3446}
        height={614}
        decoding="async"
        className="block size-full object-contain dark:hidden"
      />
      {/* eslint-disable-next-line @next/next/no-img-element -- static brand asset served from /public/brand */}
      <img
        src={src("logo", darkInk)}
        alt={alt}
        width={3446}
        height={614}
        decoding="async"
        className="hidden size-full object-contain dark:block"
      />
    </span>
  )
}

/** Compact opngw cloud icon mark with explicit aspect-locked dimensions for all browsers. */
export function OpngwIcon({
  size = "md",
  className,
  alt = "",
  lightInk = "black",
  darkInk = "white",
}: {
  size?: keyof typeof ICON_SIZES
  className?: string
  alt?: string
  lightInk?: Ink
  darkInk?: Ink
}) {
  const box = cn("inline-block shrink-0", ICON_SIZES[size], className)
  if (lightInk === darkInk) {
    return (
      <span className={box} aria-hidden={alt === "" ? "true" : undefined}>
        {/* eslint-disable-next-line @next/next/no-img-element -- static brand asset served from /public/brand */}
        <img
          src={src("icon", lightInk)}
          alt={alt}
          width={707}
          height={448}
          decoding="async"
          className="block size-full object-contain"
        />
      </span>
    )
  }
  return (
    <span className={box} aria-hidden={alt === "" ? "true" : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static brand asset served from /public/brand */}
      <img
        src={src("icon", lightInk)}
        alt={alt}
        width={707}
        height={448}
        decoding="async"
        className="block size-full object-contain dark:hidden"
      />
      {/* eslint-disable-next-line @next/next/no-img-element -- static brand asset served from /public/brand */}
      <img
        src={src("icon", darkInk)}
        alt={alt}
        width={707}
        height={448}
        decoding="async"
        className="hidden size-full object-contain dark:block"
      />
    </span>
  )
}
