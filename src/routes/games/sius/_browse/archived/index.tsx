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

export const Route = createFileRoute("/games/sius/_browse/archived/")({
  loader: async ({ context }) => {
    const archivedRounds = await context.queryClient.ensureQueryData(
      games.sius.rounds.archived.list.queryOptions(),
    )

    // The linear-style view (labs) lists the archive here instead of
    // jumping to the latest round.
    if (
      archivedRounds.length === 0 ||
      context.session.labs.includes("linear-filters")
    ) {
      return
    }

    throw redirect({
      to: "/games/sius/archived/$roundId",
      params: { roundId: archivedRounds[0].id.toString() },
      replace: true,
    })
  },
  component: RouteComponent,
})

function RouteComponent() {
  const linear = useLab("linear-filters")
  return linear ? <ArchiveList /> : <EmptyArchive />
}

// A round ends when it is archived. Rounds archived before the end date
// existed fall back to their start.
const roundDate = (round: { createdAt: Date; endedAt: Date | null }) =>
  new Date(round.endedAt ?? round.createdAt)

function ArchiveList() {
  const { data } = useSuspenseQuery(
    games.sius.rounds.archived.list.queryOptions(),
  )

  return (
    <RoundArchiveList
      rounds={data}
      date={roundDate}
      renderRow={(round) => (
        <ListRow
          render={
            <Link
              to="/games/sius/archived/$roundId"
              params={{ roundId: round.id.toString() }}
            />
          }
        >
          <span className="w-20 shrink-0 font-medium">round {round.id}</span>
          <span className="text-muted-foreground min-w-0 flex-1 truncate tabular-nums">
            {round.endedAt
              ? `ended ${roundDate(round).toISOString().slice(0, 10)}`
              : null}
          </span>
          <span className="text-muted-foreground shrink-0 whitespace-nowrap tabular-nums">
            {round.setsCount} {pluralize("set", round.setsCount)}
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
