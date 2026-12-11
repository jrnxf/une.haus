// The linear-style list view of /posts (a labs feature, see /settings).

import { POST_TAGS } from "~/db/enums"
import { monthOf } from "~/lib/list-view/month"

import type { ListConfig } from "~/lib/list-view/engine"
import type { allPostsServerFn } from "~/lib/posts/fns"

type PostRow = Awaited<ReturnType<typeof allPostsServerFn>>[number]

const NO_TAGS = "no tags"
const NO_MEDIA = "none"

const newest = (a: PostRow, b: PostRow) =>
  b.createdAt.getTime() - a.createdAt.getTime()

const isMarket = (p: PostRow) =>
  p.tags.includes("buy") || p.tags.includes("sell")

const bySize = (a: string, b: string, sizes: ReadonlyMap<string, number>) => {
  if (a === NO_TAGS) return 1
  if (b === NO_TAGS) return -1
  return (sizes.get(b) ?? 0) - (sizes.get(a) ?? 0) || a.localeCompare(b)
}

export function postsListConfig({
  userId,
}: {
  // The visitor's user id, or null when signed out.
  userId: number | null
}): ListConfig<PostRow> {
  return {
    noun: "posts",
    views: [
      {
        id: "all",
        name: "all posts",
        test: () => true,
        empty: "no posts yet",
      },
      {
        id: "media",
        name: "media",
        test: (p) => p.media !== null,
        empty: "no posts with media yet",
      },
      {
        id: "market",
        name: "market",
        test: isMarket,
        empty: "no buy or sell posts right now",
      },
      ...(userId === null
        ? []
        : [
            {
              id: "mine",
              name: "mine",
              test: (p: PostRow) => p.user.id === userId,
              empty: "you have not posted yet",
            },
          ]),
    ],
    fields: [
      {
        key: "text",
        name: "text",
        kind: "text",
        get: (p) => [p.title, p.content],
      },
      {
        key: "tags",
        name: "tags",
        kind: "set",
        plural: "tags",
        values: POST_TAGS,
        get: (p) => p.tags,
      },
      {
        key: "author",
        name: "author",
        kind: "enum",
        plural: "riders",
        get: (p) => p.user.name,
      },
      {
        key: "media",
        name: "media",
        kind: "enum",
        values: ["video", "youtube", "image", NO_MEDIA],
        get: (p) => p.media ?? NO_MEDIA,
      },
    ],
    groups: [
      {
        id: "month",
        name: "month",
        keys: (p) => [monthOf(p.createdAt)],
      },
      {
        id: "tag",
        name: "tag",
        keys: (p) => (p.tags.length > 0 ? p.tags : [NO_TAGS]),
        sort: bySize,
      },
      {
        id: "author",
        name: "author",
        keys: (p) => [p.user.name],
        sort: bySize,
      },
    ],
    defaultGroup: "month",
    orders: [
      { id: "new", name: "newest first", compare: newest },
      {
        id: "old",
        name: "oldest first",
        compare: (a, b) => newest(b, a),
      },
      {
        id: "likes",
        name: "most liked",
        compare: (a, b) => b.likes - a.likes || newest(a, b),
      },
      {
        id: "messages",
        name: "most discussed",
        compare: (a, b) => b.messages - a.messages || newest(a, b),
      },
    ],
    toggles: [
      { id: "excerpt", name: "excerpt" },
      { id: "tags", name: "tags" },
      { id: "author", name: "author and time" },
      { id: "stats", name: "likes and messages" },
    ],
  }
}
