import { useSyncExternalStore } from "react"

const noop = () => () => {}

// The visitor's time zone. The server does not know it, so the server and
// the first client render use UTC, and React renders again with the real
// zone after hydration. Day groups then never mismatch on hydration.
export function useTimeZone() {
  return useSyncExternalStore(
    noop,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => "UTC",
  )
}
