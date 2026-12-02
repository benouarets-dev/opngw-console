import { NativeSelect as Select } from "@/components/ui/native-select"
import { cn } from "@/lib/utils"

/** Full-width native select (ui/native-select): accessible and works without JavaScript. */
export function NativeSelect({
  className,
  ...props
}: React.ComponentProps<typeof Select>) {
  return <Select className={cn("w-full", className)} {...props} />
}
