import { useQuery, useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi, Link } from "@tanstack/react-router"
import { useMemo } from "react"

import {
  ListBody,
  ListRow,
  ListViewHeader,
} from "~/components/list-view/list-view"
import { PageHeader } from "~/components/page-header"
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { useListView } from "~/hooks/use-list-view"
import { useSessionUser } from "~/lib/session/hooks"
import { users } from "~/lib/users"
import { usersListConfig } from "~/lib/users/list-view"

const route = getRouteApi("/users/")

const NO_FOLLOWS: ReadonlySet<number> = new Set()

// /users with the linear-style filters lab on.
export function UsersListView() {
  const { data } = useSuspenseQuery(users.directory.queryOptions())
  const sessionUser = useSessionUser()
  const me = sessionUser?.id ?? null
  const { data: follows } = useQuery({
    ...users.follows.queryOptions({ userId: me ?? 0 }),
    enabled: me !== null,
  })
  const search = route.useSearch()
  const navigate = route.useNavigate()

  const following = useMemo(
    () =>
      follows ? new Set(follows.following.users.map((u) => u.id)) : NO_FOLLOWS,
    [follows],
  )
  const config = useMemo(
    () => usersListConfig({ users: data, me, following }),
    [data, me, following],
  )

  const api = useListView({
    config,
    items: data,
    search,
    onSearchChange: (next) =>
      navigate({ search: (prev) => ({ ...prev, ...next }), replace: true }),
  })
  const shows = api.shows

  return (
    <>
      <ListViewHeader
        api={api}
        breadcrumbs={
          <PageHeader.Breadcrumbs>
            <PageHeader.Crumb>users</PageHeader.Crumb>
          </PageHeader.Breadcrumbs>
        }
        actions={
          <Button asChild variant="secondary" size="sm">
            <Link to="/users/globe">globe</Link>
          </Button>
        }
      />
      <ListBody
        api={api}
        itemKey={(u) => u.id}
        renderRow={(u) => (
          <ListRow
            render={<Link to="/users/$userId" params={{ userId: u.id }} />}
          >
            <Avatar
              cloudflareId={u.avatarId}
              alt={u.name}
              className="size-5 shrink-0"
            >
              <AvatarImage width={40} quality={80} />
              <AvatarFallback name={u.name} />
            </Avatar>
            <span className="min-w-0 truncate font-medium">{u.name}</span>
            {following.has(u.id) && (
              <span className="text-muted-foreground shrink-0 whitespace-nowrap">
                · following
              </span>
            )}
            <span className="flex-1" />
            {shows("location") && u.location && (
              <span className="text-muted-foreground hidden max-w-60 truncate md:block">
                {u.location.label}
              </span>
            )}
            {shows("disciplines") && u.disciplines && (
              <span className="hidden shrink-0 gap-1 sm:flex">
                {u.disciplines.map((d) => (
                  <Badge key={d} variant="secondary">
                    {d}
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
