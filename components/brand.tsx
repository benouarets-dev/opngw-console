import { cn } from "@/lib/utils"

/** The opngw wordmark, black on light and white on dark. */
export function Logo({ className }: { className?: string }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- local asset with fixed size */}
      <img
        src="/brand/opngw-black.png"
        alt="opngw"
        width={3446}
        height={614}
        className={cn("h-5 w-auto dark:hidden", className)}
      />
      {/* eslint-disable-next-line @next/next/no-img-element -- local asset with fixed size */}
      <img
        src="/brand/opngw-white.png"
        alt="opngw"
        width={3446}
        height={614}
        className={cn("hidden h-5 w-auto dark:block", className)}
      />
    </>
  )
}

/** The opngw mark for small places (switcher tile, auth header). */
export function Mark({ className }: { className?: string }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- local asset with fixed size */}
      <img
        src="/brand/opngw-icon-black.png"
        alt=""
        width={707}
        height={448}
        className={cn("h-4 w-auto dark:hidden", className)}
      />
      {/* eslint-disable-next-line @next/next/no-img-element -- local asset with fixed size */}
      <img
        src="/brand/opngw-icon-white.png"
        alt=""
        width={707}
        height={448}
        className={cn("hidden h-4 w-auto dark:block", className)}
      />
    </>
  )
}
