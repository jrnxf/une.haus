// The linear-style list view of /notifications (a labs feature, see
// /settings).

import { NOTIFICATION_TYPES, type NotificationType } from "~/db/enums"
import { formatEntityType } from "~/lib/notifications/utils"

import type { ListConfig } from "~/lib/list-view/engine"
import type { listGroupedNotificationsServerFn } from "~/lib/notifications/fns"
import type { ServerFnReturn } from "~/lib/types"

export type NotificationRow = ServerFnReturn<
  typeof listGroupedNotificationsServerFn
>[number]

const TYPE_LABELS: Record<NotificationType, string> = {
  like: "likes",
  message_like: "comment likes",
  comment: "comments",
  follow: "follows",
  new_content: "new posts",
  archive_request: "archive votes",
  chain_archived: "archived chains",
  review: "reviews",
  flag: "flags",
  mention: "mentions",
  game_activity: "game activity",
}

const typeLabel = (type: string) =>
  type in TYPE_LABELS ? TYPE_LABELS[type as NotificationType] : type

// The day of a date in a time zone, as yyyy-mm-dd.
function dayKey(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(date)
}

// "today", "yesterday", "this week" or "earlier", in the visitor's time
// zone.
function dayGroup(date: Date, now: Date, timeZone: string) {
  const days = Math.round(
    (Date.parse(dayKey(now, timeZone)) - Date.parse(dayKey(date, timeZone))) /
      86_400_000,
  )
  if (days <= 0) return "today"
  if (days === 1) return "yesterday"
  if (days < 7) return "this week"
  return "earlier"
}

export function notificationsListConfig({
  now,
  timeZone,
}: {
  now: Date
  timeZone: string
}): ListConfig<NotificationRow> {
  return {
    noun: "notifications",
    views: [
      {
        id: "unread",
        name: "unread",
        test: (n) => !n.isRead,
        empty: "you're all caught up",
      },
      {
        id: "all",
        name: "all",
        test: () => true,
        empty: "no notifications yet",
      },
    ],
    fields: [
      {
        key: "type",
        name: "type",
        kind: "enum",
        plural: "types",
        values: NOTIFICATION_TYPES,
        get: (n) => n.type,
        label: typeLabel,
      },
      {
        key: "from",
        name: "from",
        kind: "set",
        plural: "riders",
        get: (n) => n.actors.map((a) => a.name),
      },
      {
        key: "about",
        name: "about",
        kind: "enum",
        plural: "kinds",
        get: (n) => n.entityType,
        label: (t) =>
          formatEntityType(t as NotificationRow["entityType"]).toLowerCase(),
      },
    ],
    groups: [
      {
        id: "day",
        name: "day",
        keys: (n) => [dayGroup(new Date(n.latestAt), now, timeZone)],
      },
      {
        id: "type",
        name: "type",
        keys: (n) => [n.type],
        label: typeLabel,
        sort: (a, b, sizes) => (sizes.get(b) ?? 0) - (sizes.get(a) ?? 0),
      },
    ],
    defaultGroup: "day",
    orders: [
      {
        id: "new",
        name: "newest first",
        compare: (a, b) =>
          new Date(b.latestAt).getTime() - new Date(a.latestAt).getTime(),
      },
      {
        id: "old",
        name: "oldest first",
        compare: (a, b) =>
          new Date(a.latestAt).getTime() - new Date(b.latestAt).getTime(),
      },
    ],
    toggles: [{ id: "preview", name: "preview text" }],
  }
}
