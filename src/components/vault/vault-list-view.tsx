import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi, Link } from "@tanstack/react-router"
import { HeartIcon, MessageCircleIcon } from "lucide-react"
import { useMemo } from "react"

import {
  ListBody,
  ListRow,
  ListViewHeader,
} from "~/components/list-view/list-view"
import { PageHeader } from "~/components/page-header"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { StatBadge } from "~/components/ui/stat-badge"
import { useListView } from "~/hooks/use-list-view"
import { getMuxPoster } from "~/lib/mux/poster"
import { useSessionUser } from "~/lib/session/hooks"
import { utv } from "~/lib/utv/core"
import { type VaultVideo, vaultListConfig } from "~/lib/utv/list-view"

const route = getRouteApi("/vault/")

// /vault with the linear-style filters lab on.
export function VaultListView() {
  const { data } = useSuspenseQuery(utv.all.queryOptions())
  const sessionUser = useSessionUser()
  const search = route.useSearch()
  const navigate = route.useNavigate()

  const riderName = sessionUser?.name ?? null
  const config = useMemo(() => vaultListConfig({ riderName }), [riderName])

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
            <PageHeader.Crumb>vault</PageHeader.Crumb>
          </PageHeader.Breadcrumbs>
        }
        actions={
          <Button asChild variant="secondary" size="sm">
            <Link to="/vault/history">history</Link>
          </Button>
        }
      />
      <ListBody
        api={api}
        itemKey={(v) => v.id}
        renderCard={(v) => (
          <Link
            to="/vault/$videoId"
            params={{ videoId: v.id }}
            className="group bg-muted relative block aspect-video overflow-clip rounded-md"
          >
            <VaultPoster video={v} width={320} />
            {shows("riders") && v.riders.length > 0 && (
              <span className="absolute inset-x-0 top-0 truncate bg-linear-to-b from-black/60 to-transparent px-2 pt-1 pb-4 text-xs text-white/80">
                {v.riders.slice(0, 3).join(", ")}
                {v.riders.length > 3 ? ` +${v.riders.length - 3}` : ""}
              </span>
            )}
            <span className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-black/60 px-2 py-1 backdrop-blur-xs">
              <span className="min-w-0 flex-1 truncate text-xs font-semibold text-white">
                {v.title}
              </span>
              {shows("stats") && (
                <span className="flex shrink-0 items-center gap-2 text-xs text-white/70">
                  <StatBadge
                    icon={HeartIcon}
                    count={v.likesCount}
                    label="like"
                  />
                  <StatBadge
                    icon={MessageCircleIcon}
                    count={v.messagesCount}
                    label="message"
                  />
                </span>
              )}
            </span>
          </Link>
        )}
        renderRow={(v) => (
          <ListRow
            render={<Link to="/vault/$videoId" params={{ videoId: v.id }} />}
          >
            <span className="bg-muted relative aspect-video w-16 shrink-0 overflow-clip rounded-sm">
              <VaultPoster video={v} width={128} />
            </span>
            <span className="min-w-0 flex-1 truncate font-medium">
              {v.title}
            </span>
            {shows("riders") && v.riders.length > 0 && (
              <span className="text-muted-foreground hidden max-w-56 truncate sm:block">
                {v.riders.join(", ")}
              </span>
            )}
            {shows("disciplines") && v.disciplines && (
              <span className="hidden shrink-0 gap-1 md:flex">
                {v.disciplines.map((d) => (
                  <Badge key={d} variant="secondary">
                    {d}
                  </Badge>
                ))}
              </span>
            )}
            {shows("stats") && (
              <span className="flex shrink-0 items-center gap-2">
                <StatBadge icon={HeartIcon} count={v.likesCount} label="like" />
                <StatBadge
                  icon={MessageCircleIcon}
                  count={v.messagesCount}
                  label="message"
                />
              </span>
            )}
          </ListRow>
        )}
      />
    </>
  )
}

function VaultPoster({ video, width }: { video: VaultVideo; width: number }) {
  const src = getMuxPoster({
    playbackId: video.playbackId,
    time: video.thumbnailSeconds,
    width,
  })
  if (!src) return null
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      className="h-full w-full object-cover transition-transform group-hover:scale-[1.02]"
      style={{ transform: `scale(${video.scale})` }}
    />
  )
}
