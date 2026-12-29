import { useSuspenseInfiniteQuery } from "@tanstack/react-query"
import { createFileRoute, redirect } from "@tanstack/react-router"
import { VideoIcon } from "lucide-react"
import { Suspense, useMemo, useState } from "react"

import { ContentHeaderRow } from "~/components/content-header-row"
import { Filters, type FilterField } from "~/components/filters/filters"
import { InfiniteScrollTrigger } from "~/components/infinite-scroll-trigger"
import { NoResultsEmpty } from "~/components/no-results-empty"
import { PageHeader } from "~/components/page-header"
import { SuspenseLoader } from "~/components/suspense-loader"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "~/components/ui/empty"
import { UserVideoCard, UserVideoDialog } from "~/components/users/user-video"
import { UserVideosListView } from "~/components/users/user-videos-list-view"
import { useFilteredList } from "~/hooks/use-filtered-list"
import { useLab } from "~/lib/labs/hooks"
import { listViewSearchSchema } from "~/lib/list-view/engine"
import { parseUserParams } from "~/lib/path-params"
import { seo } from "~/lib/seo"
import { session } from "~/lib/session/index"
import { users } from "~/lib/users"
import { USER_VIDEO_TYPES, userVideosFiltersSchema } from "~/lib/users/schemas"
import { USER_VIDEO_TYPE_LABELS } from "~/lib/users/videos-list-view"
import { errorFmt } from "~/lib/utils"

type VideoQueryParams = {
  q?: string
  types?: string[]
}

export const Route = createFileRoute("/users/$userId/videos")({
  component: VideosPage,
  params: { parse: parseUserParams },
  validateSearch: userVideosFiltersSchema.extend({
    // The linear-style list view (labs) keeps its own params.
    ...listViewSearchSchema.shape,
  }),
  // Only the params of the infinite list, so its query key stays the same.
  loaderDeps: ({ search: { q, types } }) => ({ q, types }),
  loader: async ({ context, params: { userId }, deps, cause }) => {
    const linear = context.session.labs.includes("linear-filters")
    try {
      const [user] = await Promise.all([
        context.queryClient.ensureQueryData(users.get.queryOptions({ userId })),
        // Skip on "stay" (filter changed on same page) — awaiting here blocks
        // rendering. useDeferredValue + Suspense handle client transitions.
        cause === "stay"
          ? Promise.resolve()
          : linear
            ? context.queryClient.ensureQueryData(
                users.allVideos.queryOptions({ userId }),
              )
            : context.queryClient.ensureInfiniteQueryData(
                users.videos.infiniteQueryOptions({ userId, ...deps }),
              ),
      ])
      return { user }
    } catch (error) {
      await session.flash.set.fn({
        data: { type: "error", message: errorFmt(error) },
      })
      throw redirect({ to: "/users" })
    }
  },
  head: ({ loaderData }) => {
    const user = loaderData?.user
    if (!user) return {}

    return seo({
      title: `${user.name} videos`,
      description: `all videos uploaded by ${user.name} on une.haus`,
      path: `/users/${user.id}/videos`,
    })
  },
})

function VideosPage() {
  const linear = useLab("linear-filters")
  return linear ? <UserVideosListView /> : <RouteComponent />
}

function RouteComponent() {
  const { userId } = Route.useParams()
  const searchParams = Route.useSearch()
  const navigate = Route.useNavigate()

  const videoFilterFields: FilterField[] = useMemo(
    () => [
      {
        key: "q",
        label: "title",
        type: "text" as const,
        placeholder: "search...",
        operators: [{ value: "contains", label: "contains" }],
        defaultOperator: "contains",
      },
      {
        key: "types",
        label: "type",
        type: "multiselect" as const,
        operators: [{ value: "contain", label: "contain" }],
        defaultOperator: "contain",
        options: USER_VIDEO_TYPES.map((t) => ({
          value: t,
          label: USER_VIDEO_TYPE_LABELS[t],
        })),
      },
    ],
    [],
  )

  const { filters, filterFields, handleFiltersChange, queryParams } =
    useFilteredList({
      fields: videoFilterFields,
      searchParams,
      navigate,
    })

  return (
    <>
      <PageHeader>
        <PageHeader.Breadcrumbs>
          <PageHeader.Crumb to="/users">users</PageHeader.Crumb>
          <PageHeader.Crumb to={`/users/${userId}`}>{userId}</PageHeader.Crumb>
          <PageHeader.Crumb>videos</PageHeader.Crumb>
        </PageHeader.Breadcrumbs>
      </PageHeader>

      <div className="flex h-full flex-col">
        <ContentHeaderRow
          sticky
          className="max-w-none gap-2 p-4"
          left={
            <Filters
              fields={filterFields}
              filters={filters}
              onFiltersChange={handleFiltersChange}
            />
          }
        />

        <Suspense fallback={<SuspenseLoader />}>
          <VideoGallery
            userId={userId}
            queryParams={queryParams as VideoQueryParams}
          />
        </Suspense>
      </div>
    </>
  )
}

function VideoGallery({
  userId,
  queryParams,
}: {
  userId: number
  queryParams: VideoQueryParams
}) {
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useSuspenseInfiniteQuery(
      users.videos.infiniteQueryOptions({ userId, ...queryParams }),
    )

  const items = useMemo(() => data.pages.flatMap((p) => p.items), [data])
  const [scrollRoot, setScrollRoot] = useState<HTMLDivElement | null>(null)
  const [activeIndex, setActiveIndex] = useState<number | null>(null)

  const activeItem = activeIndex === null ? null : (items[activeIndex] ?? null)

  const goTo = (index: number) => {
    if (index < 0 || index >= items.length) return
    setActiveIndex(index)
    // Keep the next clip ready as the rider approaches the end of the list
    if (index >= items.length - 2 && hasNextPage && !isFetchingNextPage) {
      fetchNextPage()
    }
  }

  const goNext = async () => {
    if (activeIndex === null) return
    if (activeIndex < items.length - 1) {
      goTo(activeIndex + 1)
      return
    }
    if (hasNextPage && !isFetchingNextPage) {
      await fetchNextPage()
      setActiveIndex(activeIndex + 1)
    }
  }

  const canPrev = activeIndex !== null && activeIndex > 0
  const canNext =
    activeIndex !== null && (activeIndex < items.length - 1 || hasNextPage)

  const isFiltered = Boolean(
    queryParams.q || (queryParams.types && queryParams.types.length > 0),
  )

  if (items.length === 0) {
    return isFiltered ? (
      <NoResultsEmpty />
    ) : (
      <div className="p-4 md:p-6">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <VideoIcon />
            </EmptyMedia>
            <EmptyTitle>no videos</EmptyTitle>
            <EmptyDescription>
              this rider hasn't uploaded any videos yet
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-y-auto" ref={setScrollRoot}>
      <div className="@container flex w-full flex-col px-4 pb-6">
        <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3 @7xl:grid-cols-4">
          {items.map((item, index) => (
            <UserVideoCard
              key={`${item.type}-${item.id}`}
              item={item}
              onOpen={() => goTo(index)}
            />
          ))}
        </div>
        <InfiniteScrollTrigger
          hasNextPage={hasNextPage}
          isFetchingNextPage={isFetchingNextPage}
          fetchNextPage={fetchNextPage}
          root={scrollRoot}
        />
      </div>

      <UserVideoDialog
        item={activeItem}
        position={`${(activeIndex ?? 0) + 1} / ${items.length}${hasNextPage ? "+" : ""}`}
        upcoming={
          activeIndex === null
            ? []
            : [items[activeIndex + 1], items[activeIndex + 2]].filter(
                (item) => item !== undefined,
              )
        }
        canPrev={canPrev}
        canNext={canNext}
        onPrev={() => activeIndex !== null && goTo(activeIndex - 1)}
        onNext={goNext}
        onClose={() => setActiveIndex(null)}
      />
    </div>
  )
}
