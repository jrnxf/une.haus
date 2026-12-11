import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi, Link } from "@tanstack/react-router"
import { CheckIcon } from "lucide-react"
import { useMemo } from "react"

import {
  ListBody,
  ListRow,
  ListViewHeader,
} from "~/components/list-view/list-view"
import { PageHeader } from "~/components/page-header"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { useListView } from "~/hooks/use-list-view"
import { useSessionUser } from "~/lib/session/hooks"
import { type Trick, tricks } from "~/lib/tricks"
import { useLandings } from "~/lib/tricks/landings/hooks"
import { tricksListConfig } from "~/lib/tricks/list-view"

const route = getRouteApi("/tricks/")

// /tricks with the linear-style filters lab on.
export function TricksListView() {
  const { data } = useSuspenseQuery(tricks.graph.queryOptions())
  const sessionUser = useSessionUser()
  const { landedSet } = useLandings()
  const search = route.useSearch()
  const navigate = route.useNavigate()

  const landed = sessionUser ? landedSet : null
  const config = useMemo(
    () => tricksListConfig({ landed, byId: data.byId }),
    [landed, data.byId],
  )

  const api = useListView({
    config,
    items: data.tricks,
    search,
    onSearchChange: (next) =>
      navigate({ search: (prev) => ({ ...prev, ...next }), replace: true }),
  })

  const shows = api.shows
  const isLanded = (t: Trick) => landedSet.has(t.id)

  return (
    <>
      <ListViewHeader
        api={api}
        breadcrumbs={
          <PageHeader.Breadcrumbs>
            <PageHeader.Crumb>tricks</PageHeader.Crumb>
          </PageHeader.Breadcrumbs>
        }
        actions={
          <>
            <Button asChild variant="secondary" size="sm">
              <Link to="/tricks/glossary/elements">glossary</Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/tricks/create">create</Link>
            </Button>
          </>
        }
      />
      <ListBody
        api={api}
        itemKey={(t) => t.id}
        renderRow={(t) => (
          <ListRow
            render={
              <Link to="/tricks/$trickId" params={{ trickId: String(t.id) }} />
            }
          >
            {landed && shows("mark") && (
              <span className="flex w-3.5 shrink-0 justify-center">
                {isLanded(t) && (
                  <CheckIcon
                    aria-label="landed"
                    className="text-muted-foreground size-3.5"
                  />
                )}
              </span>
            )}
            <span className="w-40 shrink-0 truncate font-medium sm:w-56">
              {t.name}
            </span>
            <span className="text-muted-foreground hidden min-w-0 flex-1 truncate sm:block">
              {shows("description") ? t.description : null}
            </span>
            <span className="flex-1 sm:hidden" />
            {shows("inventor") && t.inventedBy && (
              <span className="text-muted-foreground hidden shrink-0 whitespace-nowrap md:block">
                {t.inventedBy}
                {t.yearLanded ? ` · ${t.yearLanded}` : ""}
              </span>
            )}
            {shows("elements") && t.elements.length > 0 && (
              <span className="flex shrink-0 gap-1">
                {t.elements.map((e) => (
                  <Badge key={e} variant="secondary">
                    {e}
                  </Badge>
                ))}
              </span>
            )}
          </ListRow>
        )}
      />
    </>
  )
}
