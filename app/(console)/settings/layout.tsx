import { SettingsNav } from "@/components/settings-nav"
import { getMe } from "@/lib/session"

/**
 * Settings open as a large popup over the console (like a dashboard's account settings): own
 * navigation on the left, the page in the middle, close button and Escape return to the console.
 */
export default async function SettingsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const me = await getMe()
  return (
    <div className="fixed inset-0 z-40 bg-black/30 p-0 sm:p-3 dark:bg-black/60">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        className="relative flex h-full overflow-hidden bg-background shadow-2xl sm:rounded-xl sm:border"
      >
        <SettingsNav me={me} />
        <div className="relative flex-1 overflow-y-auto">
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 pt-16 pb-10 sm:px-8 md:pt-10">
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}
