// The linear-style list view of a rider's videos (a labs feature, see
// /settings). It follows the vault: a flat poster grid, or a list.

import { type ListConfig, NO_GROUPING } from "~/lib/list-view/engine"
import { monthOf } from "~/lib/list-view/month"
import { USER_VIDEO_TYPES } from "~/lib/users/schemas"

import type { UserVideoItem } from "~/lib/users"

export const USER_VIDEO_TYPE_LABELS = {
  post: "post",
  riuSet: "riu set",
  riuSubmission: "riu submission",
  biuSet: "biu set",
  siuSet: "siu set",
  trickVideo: "trick video",
} satisfies Record<(typeof USER_VIDEO_TYPES)[number], string>

const typeLabel = (type: string) =>
  USER_VIDEO_TYPE_LABELS[type as UserVideoItem["type"]] ?? type

const newest = (a: UserVideoItem, b: UserVideoItem) =>
  b.createdAt.getTime() - a.createdAt.getTime()

export const userVideosListConfig: ListConfig<UserVideoItem> = {
  noun: "videos",
  views: [
    {
      id: "all",
      name: "all videos",
      test: () => true,
      empty: "this rider has not uploaded any videos yet",
    },
  ],
  fields: [
    {
      key: "title",
      name: "title",
      kind: "text",
      get: (v) => v.title ?? "",
    },
    {
      key: "type",
      name: "type",
      kind: "enum",
      plural: "types",
      values: USER_VIDEO_TYPES,
      label: typeLabel,
      get: (v) => v.type,
    },
  ],
  groups: [
    {
      id: "type",
      name: "type",
      keys: (v) => [v.type],
      label: typeLabel,
      sort: (a, b, sizes) => (sizes.get(b) ?? 0) - (sizes.get(a) ?? 0),
    },
    {
      id: "month",
      name: "month",
      keys: (v) => [monthOf(v.createdAt)],
    },
  ],
  defaultGroup: NO_GROUPING,
  orders: [
    { id: "new", name: "newest first", compare: newest },
    { id: "old", name: "oldest first", compare: (a, b) => newest(b, a) },
    {
      id: "az",
      name: "title a–z",
      compare: (a, b) => (a.title ?? "").localeCompare(b.title ?? ""),
    },
  ],
  toggles: [
    { id: "type", name: "type", layout: "list" },
    { id: "time", name: "time", layout: "list" },
  ],
  layouts: ["grid", "list"],
  cap: 30,
}
