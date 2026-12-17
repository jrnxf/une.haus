import type { UserVideoItem } from "~/lib/users/fns"

/** Label and destination for the entity a user video belongs to */
export function getVideoSource(item: UserVideoItem): {
  /** What kind of entity the video belongs to, like "riu set" */
  kind: string
  /** The entity's name, like "180 flip" */
  title: string
  label: string
  url: string
} {
  switch (item.type) {
    case "post": {
      return source("post", item.title ?? "untitled", `/posts/${item.id}`)
    }
    case "riuSet": {
      return source(
        "riu set",
        item.title ?? "untitled",
        `/games/rius/sets/${item.id}`,
      )
    }
    case "riuSubmission": {
      return source(
        "riu submission",
        item.title ?? "a set",
        `/games/rius/submissions/${item.id}`,
      )
    }
    case "biuSet": {
      return source(
        "biu set",
        item.title ?? "untitled",
        `/games/bius/sets/${item.id}`,
      )
    }
    case "siuSet": {
      return source(
        "siu set",
        item.title ?? "untitled",
        `/games/sius/sets/${item.id}`,
      )
    }
    case "trickVideo": {
      return source(
        "trick",
        item.title ?? "a trick",
        item.trickId ? `/tricks/${item.trickId}` : "/tricks",
      )
    }
  }
}

function source(kind: string, title: string, url: string) {
  return { kind, title, label: `${kind}: ${title}`, url }
}
