// The linear-style list view of /vault (a labs feature, see /settings).

import { USER_DISCIPLINES } from "~/db/enums"
import { type ListConfig, NO_GROUPING } from "~/lib/list-view/engine"

import type { allUtvVideosServerFn } from "~/lib/utv/fns"

export type VaultVideo = Awaited<
  ReturnType<typeof allUtvVideosServerFn>
>[number]

const NO_DISCIPLINE = "no discipline"
const RIDER_COUNTS = ["solo", "group", "no riders"]

function riderCount(video: VaultVideo) {
  if (video.riders.length === 0) return "no riders"
  return video.riders.length === 1 ? "solo" : "group"
}

const newestAdded = (a: VaultVideo, b: VaultVideo) => b.id - a.id

export function vaultListConfig({
  riderName,
}: {
  // The visitor's name, or null when signed out. Vault riders are names.
  riderName: string | null
}): ListConfig<VaultVideo> {
  return {
    noun: "videos",
    views: [
      {
        id: "all",
        name: "all videos",
        test: () => true,
        empty: "no videos yet",
      },
      {
        // A curation view: the videos that need a vault suggestion.
        id: "untagged",
        name: "untagged",
        test: (v) => !v.disciplines?.length || v.riders.length === 0,
        empty: "every video has disciplines and riders",
      },
      ...(riderName === null
        ? []
        : [
            {
              id: "mine",
              name: "with me",
              test: (v: VaultVideo) => v.riders.includes(riderName),
              empty: "no vault videos with you yet",
            },
          ]),
    ],
    fields: [
      {
        key: "title",
        name: "title",
        kind: "text",
        get: (v) => v.title,
      },
      {
        key: "disciplines",
        name: "disciplines",
        kind: "set",
        plural: "disciplines",
        values: USER_DISCIPLINES,
        get: (v) => v.disciplines ?? [],
      },
      {
        key: "riders",
        name: "riders",
        kind: "set",
        plural: "riders",
        get: (v) => v.riders,
      },
    ],
    groups: [
      {
        id: "discipline",
        name: "discipline",
        keys: (v) => (v.disciplines?.length ? v.disciplines : [NO_DISCIPLINE]),
        sort: (a, b, sizes) => {
          if (a === NO_DISCIPLINE) return 1
          if (b === NO_DISCIPLINE) return -1
          return (sizes.get(b) ?? 0) - (sizes.get(a) ?? 0)
        },
      },
      {
        id: "riders",
        name: "rider count",
        keys: (v) => [riderCount(v)],
        sort: (a, b) => RIDER_COUNTS.indexOf(a) - RIDER_COUNTS.indexOf(b),
      },
    ],
    // A video with three disciplines would show three times in a grouped
    // grid, so the grid starts flat.
    defaultGroup: NO_GROUPING,
    orders: [
      {
        id: "likes",
        name: "most liked",
        compare: (a, b) => b.likesCount - a.likesCount || newestAdded(a, b),
      },
      {
        id: "messages",
        name: "most discussed",
        compare: (a, b) =>
          b.messagesCount - a.messagesCount || b.likesCount - a.likesCount,
      },
      { id: "new", name: "newest added", compare: newestAdded },
      {
        id: "az",
        name: "title a–z",
        compare: (a, b) => a.title.localeCompare(b.title),
      },
    ],
    toggles: [
      { id: "riders", name: "riders" },
      { id: "stats", name: "likes and messages" },
      { id: "disciplines", name: "disciplines", layout: "list" },
    ],
    layouts: ["grid", "list"],
    cap: 30,
  }
}
