// The linear-style activity view on a rider's activity page (a labs
// feature): one type filter and a timeline grouped by month.

import { type ListConfig, type ListFilter } from "~/lib/list-view/engine"
import { type ActivityItem } from "~/lib/users/fns"
import { ACTIVITY_TYPES, type ActivityTypeFilter } from "~/lib/users/schemas"

export const ACTIVITY_TYPE_LABELS: Record<ActivityTypeFilter, string> = {
  post: "posts",
  comment: "comments",
  riuSet: "riu sets",
  riuSubmission: "riu submissions",
  biuSet: "bius sets",
  trickSubmission: "trick submissions",
  trickSuggestion: "trick suggestions",
  trickVideo: "trick videos",
  utvVideoSuggestion: "vault suggestions",
  siuSet: "siu sets",
}

// UTC, so the server and the browser put an item in the same month.
const monthFormat = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})

const monthKey = (item: ActivityItem) =>
  new Date(item.createdAt).toISOString().slice(0, 7)

export function activityListConfig(
  counts: Record<ActivityTypeFilter, number>,
): ListConfig<ActivityItem> {
  return {
    noun: "activity",
    views: [
      {
        id: "all",
        name: "all",
        test: () => true,
        empty: "no activity yet",
      },
    ],
    fields: [
      {
        key: "type",
        name: "type",
        kind: "enum",
        get: (item) => item.type,
        values: ACTIVITY_TYPES,
        label: (value) =>
          ACTIVITY_TYPE_LABELS[value as ActivityTypeFilter] ?? value,
        plural: "types",
        counts: new Map(Object.entries(counts)),
      },
    ],
    groups: [
      {
        id: "month",
        name: "month",
        keys: (item) => [monthKey(item)],
        label: (key) =>
          monthFormat.format(new Date(`${key}-01T00:00:00Z`)).toLowerCase(),
      },
    ],
    defaultGroup: "month",
    orders: [
      {
        id: "newest",
        name: "newest",
        compare: (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      },
    ],
    toggles: [],
  }
}

// The types the server loads for the type filter, or undefined for all.
export function activityTypesFromFilters(
  filters: readonly ListFilter[] | undefined,
): ActivityTypeFilter[] | undefined {
  const filter = filters?.find((f) => f.field === "type")
  const values = ACTIVITY_TYPES.filter((t) => filter?.values.includes(t))
  if (!filter || values.length === 0) return undefined
  return filter.op === "not"
    ? ACTIVITY_TYPES.filter((t) => !values.includes(t))
    : values
}
