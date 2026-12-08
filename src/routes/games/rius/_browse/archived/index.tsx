import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, Link, redirect } from "@tanstack/react-router"
import { GhostIcon } from "lucide-react"
import pluralize from "pluralize"

import { RoundArchiveList } from "~/components/games/round-archive-list"
import { ListRow } from "~/components/list-view/list-view"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "~/components/ui/empty"
import { games } from "~/lib/games"
import { useLab } from "~/lib/labs/hooks"

export const Route = createFileRoute("/games/rius/_browse/archived/")({
  loader: async ({ context }) => {
    // The linear-style view (labs) lists the archive here instead of
    // jumping to the latest round.
    if (context.session.labs.includes("linear-filters")) {
      await context.queryClient.ensureQueryData(
        games.rius.archived.summaries.queryOptions(),
      )
      return
    }

    const archivedRius = await context.queryClient.ensureQueryData(
      games.rius.archived.list.queryOptions(),
    )

    if (archivedRius.length === 0) {
      return
    }

    throw redirect({
      to: "/games/rius/archived/$riuId",
      params: { riuId: archivedRius[0].id.toString() },
      replace: true,
    })
  },
  component: RouteComponent,
})

function RouteComponent() {
  const linear = useLab("linear-filters")
  return linear ? <ArchiveList /> : <EmptyArchive />
}

const roundDate = (round: { createdAt: Date }) => new Date(round.createdAt)

function ArchiveList() {
  const { data } = useSuspenseQuery(
    games.rius.archived.summaries.queryOptions(),
  )

  return (
    <RoundArchiveList
      rounds={data}
      date={roundDate}
      renderRow={(round) => (
        <ListRow
          render={
            <Link
              to="/games/rius/archived/$riuId"
              params={{ riuId: round.id.toString() }}
            />
          }
        >
          <span className="w-20 shrink-0 font-medium">round {round.id}</span>
          <span className="text-muted-foreground min-w-0 flex-1 truncate tabular-nums">
            {roundDate(round).toISOString().slice(0, 10)}
          </span>
          <span className="text-muted-foreground shrink-0 whitespace-nowrap tabular-nums">
            {round.setsCount} {pluralize("set", round.setsCount)} ·{" "}
            {round.ridersCount} {pluralize("rider", round.ridersCount)}
          </span>
          <span className="text-muted-foreground hidden w-40 shrink-0 truncate text-right sm:block">
            {round.winner ? `won by ${round.winner.name}` : null}
          </span>
        </ListRow>
      )}
    />
  )
}

function EmptyArchive() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <GhostIcon />
        </EmptyMedia>
        <EmptyTitle>no archived rounds</EmptyTitle>
        <EmptyDescription>completed rounds will show up here</EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}
