// The linear-style list view of the admin review queue (a labs feature, see
// /settings).

import {
  REVIEW_KIND_FILTER_LABELS,
  REVIEW_KINDS,
  type ReviewKind,
} from "~/lib/admin/review"

import type { ReactNode } from "react"

import type { ListConfig } from "~/lib/list-view/engine"

export type QueueEntry = {
  kind: ReviewKind
  id: number
  createdAt: Date
  from: string
  title: string
  // One line on what the item asks for, such as "changes year landed".
  note: string
  // The review card with the actions, shown under the row on demand.
  card: ReactNode
}

const HOUR = 3_600_000
const DAY = 24 * HOUR

// How long an item has waited, in short form: "40m", "5h", "3d", "2w".
export function waited(date: Date, now: Date) {
  const ms = Math.max(0, now.getTime() - date.getTime())
  if (ms < HOUR) return `${Math.max(1, Math.floor(ms / 60_000))}m`
  if (ms < DAY) return `${Math.floor(ms / HOUR)}h`
  if (ms < 14 * DAY) return `${Math.floor(ms / DAY)}d`
  return `${Math.floor(ms / (7 * DAY))}w`
}

const AGES = ["3+ days", "1–2 days", "today"]

function ageGroup(date: Date, now: Date) {
  const days = Math.floor((now.getTime() - date.getTime()) / DAY)
  if (days < 1) return "today"
  if (days < 3) return "1–2 days"
  return "3+ days"
}

const kindLabel = (kind: string) =>
  REVIEW_KIND_FILTER_LABELS[kind as ReviewKind] ?? kind

const byTime = (a: QueueEntry, b: QueueEntry) =>
  a.createdAt.getTime() - b.createdAt.getTime()

export function queueListConfig({
  now,
}: {
  now: Date
}): ListConfig<QueueEntry> {
  return {
    noun: "items",
    views: [
      {
        id: "all",
        name: "all",
        test: () => true,
        empty: "all clear: nothing to review",
      },
      ...REVIEW_KINDS.map((kind) => ({
        id: kind,
        name: kindLabel(kind),
        test: (item: QueueEntry) => item.kind === kind,
        empty: `no ${kindLabel(kind)} to review`,
      })),
    ],
    viewCounts: true,
    fields: [
      {
        key: "kind",
        name: "kind",
        kind: "enum",
        plural: "kinds",
        values: REVIEW_KINDS,
        get: (item) => item.kind,
        label: kindLabel,
      },
      {
        key: "from",
        name: "from",
        kind: "enum",
        plural: "riders",
        get: (item) => item.from,
      },
    ],
    groups: [
      {
        id: "kind",
        name: "kind",
        keys: (item) => [item.kind],
        label: kindLabel,
        sort: (a, b) =>
          REVIEW_KINDS.indexOf(a as ReviewKind) -
          REVIEW_KINDS.indexOf(b as ReviewKind),
      },
      {
        id: "age",
        name: "age",
        keys: (item) => [ageGroup(item.createdAt, now)],
        sort: (a, b) => AGES.indexOf(a) - AGES.indexOf(b),
      },
    ],
    defaultGroup: "kind",
    orders: [
      { id: "old", name: "oldest first", compare: byTime },
      { id: "new", name: "newest first", compare: (a, b) => byTime(b, a) },
    ],
    toggles: [
      { id: "details", name: "details" },
      { id: "age", name: "waiting time" },
    ],
    groupExtra: (items, { shows }) => {
      if (!shows("age") || items.length === 0) return null
      const oldest = items.reduce((m, item) =>
        item.createdAt < m.createdAt ? item : m,
      )
      return `oldest ${waited(oldest.createdAt, now)}`
    },
  }
}
