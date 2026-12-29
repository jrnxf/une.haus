import { createFileRoute, redirect } from "@tanstack/react-router"

import { ActivityFeed, ActivityListView } from "~/components/activity-feed"
import { PageHeader } from "~/components/page-header"
import { useLab } from "~/lib/labs/hooks"
import { listViewSearchSchema } from "~/lib/list-view/engine"
import { parseUserParams } from "~/lib/path-params"
import { seo } from "~/lib/seo"
import { session } from "~/lib/session/index"
import { users } from "~/lib/users"
import { activityTypesFromFilters } from "~/lib/users/activity-list-view"
import { errorFmt } from "~/lib/utils"

export const Route = createFileRoute("/users/$userId/activity")({
  component: RouteComponent,
  params: { parse: parseUserParams },
  // The linear-style activity view (labs) keeps its filter in the URL.
  validateSearch: listViewSearchSchema,
  loaderDeps: ({ search }) => ({ filters: search.filters }),
  loader: async ({ context, params: { userId }, deps, cause }) => {
    const linear = context.session.labs.includes("linear-filters")
    // "stay" = the filter changed on this page. The deferred value in the
    // view keeps the timeline on screen while the next one loads.
    if (linear && cause === "stay") {
      const user = await context.queryClient.ensureQueryData(
        users.get.queryOptions({ userId }),
      )
      return { user }
    }
    try {
      const [user] = await Promise.all([
        context.queryClient.ensureQueryData(users.get.queryOptions({ userId })),
        linear
          ? context.queryClient.ensureInfiniteQueryData(
              users.activity.infiniteQueryOptions({
                userId,
                types: activityTypesFromFilters(deps.filters),
              }),
            )
          : context.queryClient.ensureInfiniteQueryData(
              users.activity.infiniteQueryOptions({ userId }),
            ),
        linear
          ? context.queryClient.ensureQueryData(
              users.activityCounts.queryOptions({ userId }),
            )
          : undefined,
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
      title: `${user.name} activity`,
      description: `recent activity from ${user.name} on une.haus`,
      path: `/users/${user.id}/activity`,
    })
  },
})

function RouteComponent() {
  const { userId } = Route.useParams()
  const linear = useLab("linear-filters")
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  return (
    <>
      <PageHeader maxWidth="max-w-3xl">
        <PageHeader.Breadcrumbs>
          <PageHeader.Crumb to="/users">users</PageHeader.Crumb>
          <PageHeader.Crumb to={`/users/${userId}`}>{userId}</PageHeader.Crumb>
          <PageHeader.Crumb>activity</PageHeader.Crumb>
        </PageHeader.Breadcrumbs>
      </PageHeader>
      <div className="h-full overflow-y-auto">
        <div className="mx-auto w-full max-w-2xl px-4 py-6">
          {linear ? (
            <ActivityListView
              userId={userId}
              search={search}
              onSearchChange={(next) =>
                navigate({
                  search: (prev) => ({ ...prev, ...next }),
                  replace: true,
                })
              }
            />
          ) : (
            <ActivityFeed userId={userId} />
          )}
        </div>
      </div>
    </>
  )
}
