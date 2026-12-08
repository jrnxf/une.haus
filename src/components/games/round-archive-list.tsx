import { type ReactNode, useMemo } from "react"

import { ListBody } from "~/components/list-view/list-view"
import { useListView } from "~/hooks/use-list-view"
import { type ListConfig, type ListViewSearch } from "~/lib/list-view/engine"

type Round = { id: number }

// The archive keeps no filters or views, so nothing goes into the URL.
const NO_SEARCH: ListViewSearch = {}
const ignore = () => {}

// The archived rounds of a game (the archived tab of the linear-style games
// view, a labs feature): newest first, grouped by year, with folding group
// headers and counts.
export function RoundArchiveList<T extends Round>({
  rounds,
  date,
  renderRow,
}: {
  rounds: T[]
  // The date that sets the year group of a round.
  date: (round: T) => Date
  renderRow: (round: T) => ReactNode
}) {
  const config = useMemo<ListConfig<T>>(
    () => ({
      noun: "rounds",
      views: [
        {
          id: "archived",
          name: "archived",
          test: () => true,
          empty: "no archived rounds",
        },
      ],
      fields: [],
      groups: [
        {
          id: "year",
          name: "year",
          // UTC, so the server and the browser agree on the year.
          keys: (round) => [String(date(round).getUTCFullYear())],
          sort: (a, b) => b.localeCompare(a),
        },
      ],
      defaultGroup: "year",
      orders: [
        { id: "newest", name: "newest", compare: (a, b) => b.id - a.id },
      ],
      toggles: [],
    }),
    [date],
  )

  const api = useListView({
    config,
    items: rounds,
    search: NO_SEARCH,
    onSearchChange: ignore,
  })

  return <ListBody api={api} itemKey={(r) => r.id} renderRow={renderRow} />
}
