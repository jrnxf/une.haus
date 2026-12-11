import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi, Link } from "@tanstack/react-router"
import { useMemo, useState } from "react"

import {
  ListBody,
  ListRow,
  ListViewHeader,
} from "~/components/list-view/list-view"
import { PageHeader } from "~/components/page-header"
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar"
import { Button } from "~/components/ui/button"
import { RelativeTimeCard } from "~/components/ui/relative-time-card"
import { useListView } from "~/hooks/use-list-view"
import { useTimeZone } from "~/hooks/use-time-zone"
import { notifications } from "~/lib/notifications"
import { formatActorNames } from "~/lib/notifications/format"
import {
  useMarkAllNotificationsRead,
  useMarkGroupRead,
} from "~/lib/notifications/hooks"
import {
  type NotificationRow,
  notificationsListConfig,
} from "~/lib/notifications/list-view"
import {
  getNotificationAction,
  getNotificationUrl,
} from "~/lib/notifications/utils"

const route = getRouteApi("/_authed/notifications/")

// /notifications with the linear-style filters lab on. It loads read and
// unread notifications once, and the views split them in memory.
export function NotificationsListView() {
  const { data } = useSuspenseQuery(
    notifications.grouped.queryOptions({ limit: 50, unreadOnly: false }),
  )
  const { data: unreadCount = 0 } = useSuspenseQuery(
    notifications.unreadCount.queryOptions(),
  )
  const markAllRead = useMarkAllNotificationsRead()
  const markGroupRead = useMarkGroupRead()
  const timeZone = useTimeZone()
  const search = route.useSearch()
  const navigate = route.useNavigate()

  // Day groups count from the time the page mounted, or from the newest
  // notification if that is later.
  const [mountedAt] = useState(() => Date.now())
  const loadedAt = data.at(0)?.latestAt
  const config = useMemo(
    () =>
      notificationsListConfig({
        now: new Date(Math.max(mountedAt, new Date(loadedAt ?? 0).getTime())),
        timeZone,
      }),
    [timeZone, loadedAt, mountedAt],
  )

  const api = useListView({
    config,
    items: data,
    search,
    onSearchChange: (next) =>
      navigate({ search: (prev) => ({ ...prev, ...next }), replace: true }),
  })

  const markRead = (n: NotificationRow) =>
    markGroupRead.mutate({
      data: { type: n.type, entityType: n.entityType, entityId: n.entityId },
    })

  return (
    <>
      <ListViewHeader
        api={api}
        breadcrumbs={
          <PageHeader.Breadcrumbs>
            <PageHeader.Crumb>notifications</PageHeader.Crumb>
          </PageHeader.Breadcrumbs>
        }
        actions={
          <>
            {unreadCount > 0 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => markAllRead.mutate({ data: {} })}
                disabled={markAllRead.isPending}
              >
                read
              </Button>
            )}
            <Button asChild variant="ghost" size="sm">
              <Link to="/notifications/settings">settings</Link>
            </Button>
          </>
        }
      />
      <ListBody
        api={api}
        itemKey={(n) => `${n.type}-${n.entityType}-${n.entityId}`}
        renderRow={(n) => {
          const actor = n.actors[0]
          const preview = api.shows("preview")
            ? n.data?.entityPreview
            : undefined
          return (
            <ListRow
              tall={Boolean(preview)}
              render={
                <Link
                  to={getNotificationUrl(n.entityType, n.entityId, n.data)}
                  onClick={n.isRead ? undefined : () => markRead(n)}
                />
              }
            >
              <span className="flex h-5 w-2 shrink-0 items-center justify-center">
                {!n.isRead && (
                  <span
                    aria-label="unread"
                    className="bg-info size-1.5 rounded-full"
                  />
                )}
              </span>
              {actor ? (
                <Avatar
                  cloudflareId={actor.avatarId}
                  alt={actor.name}
                  className="size-5 shrink-0"
                >
                  <AvatarImage width={40} quality={80} />
                  <AvatarFallback name={actor.name} />
                </Avatar>
              ) : (
                <span className="size-5 shrink-0" />
              )}
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate">
                  <span className="font-medium">
                    {formatActorNames(
                      n.actors.map((a) => a.name),
                      n.count,
                    )}
                  </span>{" "}
                  <span className="text-muted-foreground">
                    {getNotificationAction(
                      n.type,
                      n.entityType,
                      n.data?.entityTitle,
                    )}
                  </span>
                </span>
                {preview && (
                  <span className="text-muted-foreground truncate">
                    {preview}
                  </span>
                )}
              </span>
              <span className="text-muted-foreground flex h-5 shrink-0 items-center whitespace-nowrap">
                <RelativeTimeCard date={new Date(n.latestAt)} variant="muted" />
              </span>
            </ListRow>
          )
        }}
      />
    </>
  )
}
