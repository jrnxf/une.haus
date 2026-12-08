import { useLocation } from "@tanstack/react-router"

import { PageHeader } from "~/components/page-header"

// The tabs of the linear-style sius view (labs). "active" is the list of
// open rounds and every open round under it.
export function SiuTabs() {
  const archived = useLocation({
    select: (l) => l.pathname.startsWith("/games/sius/archived"),
  })
  // h-9 matches the buttons on the right, so the row keeps one height.
  return (
    <div className="flex h-9 items-center">
      <PageHeader.Tabs>
        <PageHeader.Tab to="/games/sius" active={!archived}>
          active
        </PageHeader.Tab>
        <PageHeader.Tab to="/games/sius/archived" active={archived}>
          archived
        </PageHeader.Tab>
      </PageHeader.Tabs>
    </div>
  )
}
