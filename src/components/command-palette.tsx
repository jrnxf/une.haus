import { lazy, Suspense, useState } from "react"
import { useHotkeys } from "react-hotkeys-hook"

import { usePeripherals } from "~/hooks/use-peripherals"

// The palette (with cmdk and fzf) is not needed to paint a page. Loading it
// on the first open keeps it out of the main chunk.
const CommandPaletteDialog = lazy(() =>
  import("~/components/command-palette-dialog").then((m) => ({
    default: m.CommandPaletteDialog,
  })),
)

export function CommandPalette() {
  const [open, setOpen] = usePeripherals("search")
  const [loaded, setLoaded] = useState(open)
  if (open && !loaded) setLoaded(true)

  // After the first open, the dialog owns this shortcut.
  useHotkeys(
    "mod+k",
    (e) => {
      e.preventDefault()
      setOpen(true)
    },
    { enableOnFormTags: true, enabled: !loaded },
    [setOpen],
  )

  if (!loaded) return null

  return (
    <Suspense>
      <CommandPaletteDialog />
    </Suspense>
  )
}
