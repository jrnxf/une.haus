import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi, Link } from "@tanstack/react-router"
import { HeartIcon, MessageCircleIcon, PaperclipIcon } from "lucide-react"
import { useMemo } from "react"

import {
  ListBody,
  ListRow,
  ListViewHeader,
} from "~/components/list-view/list-view"
import { PageHeader } from "~/components/page-header"
import { RichText } from "~/components/rich-text"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { RelativeTimeCard } from "~/components/ui/relative-time-card"
import { StatBadge } from "~/components/ui/stat-badge"
import { useListView } from "~/hooks/use-list-view"
import { posts } from "~/lib/posts"
import { postsListConfig } from "~/lib/posts/list-view"
import { useSessionUser } from "~/lib/session/hooks"

const route = getRouteApi("/posts/")

// /posts with the linear-style filters lab on.
export function PostsListView() {
  const { data } = useSuspenseQuery(posts.all.queryOptions())
  const sessionUser = useSessionUser()
  const search = route.useSearch()
  const navigate = route.useNavigate()

  const userId = sessionUser?.id ?? null
  const config = useMemo(() => postsListConfig({ userId }), [userId])

  const api = useListView({
    config,
    items: data,
    search,
    onSearchChange: (next) =>
      navigate({ search: (prev) => ({ ...prev, ...next }), replace: true }),
  })

  const shows = api.shows
  // Tags in a tag filter stand out in the rows.
  const activeTags =
    api.state.filters.find((f) => f.field === "tags")?.values ?? []

  return (
    <>
      <ListViewHeader
        api={api}
        breadcrumbs={
          <PageHeader.Breadcrumbs>
            <PageHeader.Crumb>posts</PageHeader.Crumb>
          </PageHeader.Breadcrumbs>
        }
        actions={
          <Button asChild size="sm">
            <Link to="/posts/create">create</Link>
          </Button>
        }
      />
      <ListBody
        api={api}
        itemKey={(p) => p.id}
        renderRow={(p) => (
          <ListRow
            tall
            render={<Link to="/posts/$postId" params={{ postId: p.id }} />}
          >
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex min-w-0 items-center gap-2">
                {p.media && (
                  <PaperclipIcon
                    aria-label={`${p.media} attached`}
                    className="text-muted-foreground size-3 shrink-0"
                  />
                )}
                <span className="truncate font-medium">{p.title}</span>
              </span>
              {shows("excerpt") && (
                <RichText
                  content={p.content}
                  mentionMode="plainText"
                  className="text-muted-foreground line-clamp-1"
                />
              )}
              {shows("tags") && p.tags.length > 0 && (
                <span className="flex flex-wrap gap-1">
                  {p.tags.map((tag) => (
                    <Badge
                      key={tag}
                      variant={
                        activeTags.includes(tag) ? "default" : "secondary"
                      }
                    >
                      {tag}
                    </Badge>
                  ))}
                </span>
              )}
            </span>
            {(shows("author") || shows("stats")) && (
              <span className="flex shrink-0 flex-col items-end gap-1">
                {shows("author") && (
                  <span className="text-muted-foreground flex items-center gap-1 whitespace-nowrap">
                    <span className="max-w-32 truncate">{p.user.name}</span>
                    <span aria-hidden>·</span>
                    <RelativeTimeCard date={p.createdAt} variant="muted" />
                  </span>
                )}
                {shows("stats") && (
                  <span className="flex items-center gap-2">
                    <StatBadge icon={HeartIcon} count={p.likes} label="like" />
                    <StatBadge
                      icon={MessageCircleIcon}
                      count={p.messages}
                      label="message"
                    />
                  </span>
                )}
              </span>
            )}
          </ListRow>
        )}
      />
    </>
  )
}
