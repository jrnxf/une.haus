import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { PlayIcon } from "lucide-react"
import { useMemo, useState } from "react"

import {
  ListBody,
  ListRow,
  ListViewHeader,
} from "~/components/list-view/list-view"
import { PageHeader } from "~/components/page-header"
import { Badge } from "~/components/ui/badge"
import { RelativeTimeCard } from "~/components/ui/relative-time-card"
import { UserVideoCard, UserVideoDialog } from "~/components/users/user-video"
import { useListView } from "~/hooks/use-list-view"
import { getMuxPoster } from "~/lib/mux/poster"
import { users, type UserVideoItem } from "~/lib/users"
import { getVideoSource } from "~/lib/users/video-source"
import {
  USER_VIDEO_TYPE_LABELS,
  userVideosListConfig,
} from "~/lib/users/videos-list-view"

const route = getRouteApi("/users/$userId/videos")

const itemKey = (v: UserVideoItem) => `${v.type}-${v.id}`

// A rider's videos with the linear-style filters lab on.
export function UserVideosListView() {
  const { userId } = route.useParams()
  const { data } = useSuspenseQuery(users.allVideos.queryOptions({ userId }))
  const search = route.useSearch()
  const navigate = route.useNavigate()

  const api = useListView({
    config: userVideosListConfig,
    items: data,
    search,
    onSearchChange: (next) =>
      navigate({ search: (prev) => ({ ...prev, ...next }), replace: true }),
  })
  const shows = api.shows

  // The player plays the videos in the order the page shows them.
  const playlist = useMemo(
    () => (api.groups ? api.groups.flatMap((g) => g.items) : api.visible),
    [api.groups, api.visible],
  )
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const activeIndex = playlist.findIndex((v) => itemKey(v) === activeKey)
  const activeItem = playlist[activeIndex] ?? null
  const goTo = (index: number) => {
    const item = playlist[index]
    if (item) setActiveKey(itemKey(item))
  }

  return (
    <>
      <ListViewHeader
        api={api}
        breadcrumbs={
          <PageHeader.Breadcrumbs>
            <PageHeader.Crumb to="/users">users</PageHeader.Crumb>
            <PageHeader.Crumb to={`/users/${userId}`}>
              {userId}
            </PageHeader.Crumb>
            <PageHeader.Crumb>videos</PageHeader.Crumb>
          </PageHeader.Breadcrumbs>
        }
      />
      <ListBody
        api={api}
        itemKey={itemKey}
        renderCard={(v) => (
          <UserVideoCard item={v} onOpen={() => setActiveKey(itemKey(v))} />
        )}
        renderRow={(v) => (
          <ListRow
            render={
              // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- ListRow renders the video title inside it
              <button
                type="button"
                className="w-full text-left"
                onClick={() => setActiveKey(itemKey(v))}
              />
            }
          >
            <span className="relative aspect-video w-16 shrink-0 overflow-clip rounded-sm bg-black">
              <img
                src={getMuxPoster({ playbackId: v.playbackId, width: 128 })}
                alt=""
                loading="lazy"
                className="h-full w-full object-cover"
              />
              <PlayIcon className="absolute inset-0 m-auto size-3 fill-white text-white" />
            </span>
            <span className="min-w-0 flex-1 truncate font-medium">
              {v.title ?? getVideoSource(v).label}
            </span>
            {shows("type") && (
              <Badge variant="secondary" className="shrink-0">
                {USER_VIDEO_TYPE_LABELS[v.type]}
              </Badge>
            )}
            {shows("time") && (
              <span className="shrink-0 whitespace-nowrap">
                <RelativeTimeCard date={v.createdAt} variant="muted" />
              </span>
            )}
          </ListRow>
        )}
      />
      <UserVideoDialog
        item={activeItem}
        position={`${activeIndex + 1} / ${playlist.length}`}
        upcoming={[playlist[activeIndex + 1], playlist[activeIndex + 2]].filter(
          (v) => v !== undefined,
        )}
        canPrev={activeIndex > 0}
        canNext={activeIndex >= 0 && activeIndex < playlist.length - 1}
        onPrev={() => goTo(activeIndex - 1)}
        onNext={() => goTo(activeIndex + 1)}
        onClose={() => setActiveKey(null)}
      />
    </>
  )
}
