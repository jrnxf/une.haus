import {
  ArrowLeftRightIcon,
  EditIcon,
  FileTextIcon,
  MergeIcon,
  MessageCircleIcon,
  StickyNoteIcon,
  VideoIcon,
} from "lucide-react"

import { StackItUpIcon } from "~/components/icons/stack-it-up-icon"

import type { ActivityItem } from "~/lib/users"

function getDescriptionPreview(content?: string | null): string | undefined {
  const trimmed = content?.trim()
  if (!trimmed) {
    return undefined
  }
  return trimmed.slice(0, 100)
}

/** Splits a label into a muted verb and a bright subject, and keeps the joined label */
function describe(verb: string, subject: string) {
  return { verb, subject, label: subject ? `${verb} ${subject}` : verb }
}

export function getActivityDisplay(item: ActivityItem): {
  icon: React.ReactNode
  label: string
  verb: string
  subject: string
  description?: string
  url: string
} {
  switch (item.type) {
    case "post": {
      return {
        icon: <StickyNoteIcon className="size-2.5" />,
        ...describe("posted", item.title ?? "untitled"),
        description: getDescriptionPreview(item.content),
        url: `/posts/${item.id}`,
      }
    }
    case "comment": {
      return {
        icon: <MessageCircleIcon className="size-2.5" />,
        ...describe("commented on", item.parentTitle ?? "a post"),
        description: getDescriptionPreview(item.content),
        url: getParentUrl(item),
      }
    }
    case "riuSet": {
      return {
        icon: <MergeIcon className="size-2.5" />,
        ...describe("uploaded riu set", item.name ?? "untitled"),
        description: getDescriptionPreview(item.content),
        url: `/games/rius/sets/${item.id}`,
      }
    }
    case "riuSubmission": {
      return {
        icon: <MergeIcon className="size-2.5" />,
        ...describe("submitted to riu set", item.parentTitle ?? "a set"),
        description: getDescriptionPreview(item.content),
        url: `/games/rius/submissions/${item.id}`,
      }
    }
    case "biuSet": {
      return {
        icon: <ArrowLeftRightIcon className="size-2.5" />,
        ...describe("added to biu round", item.name ?? ""),
        url: `/games/bius/${item.biuId}`,
      }
    }
    case "trickSubmission": {
      return {
        icon: <FileTextIcon className="size-2.5" />,
        ...describe("submitted trick", item.name ?? "untitled"),
        url: "/tricks",
      }
    }
    case "trickSuggestion": {
      return {
        icon: <EditIcon className="size-2.5" />,
        ...describe("suggested edit to", item.trickName ?? "a trick"),
        url: item.trickId ? `/tricks/${item.trickId}` : "/tricks",
      }
    }
    case "trickVideo": {
      return {
        icon: <VideoIcon className="size-2.5" />,
        ...describe("submitted video for", item.trickName ?? "a trick"),
        url: item.trickId ? `/tricks/${item.trickId}` : "/tricks",
      }
    }
    case "utvVideoSuggestion": {
      return {
        icon: <EditIcon className="size-2.5" />,
        ...describe("suggested edit to", item.videoTitle ?? "a video"),
        url: item.videoId ? `/vault/${item.videoId}` : "/vault",
      }
    }
    case "siuSet": {
      return {
        icon: <StackItUpIcon className="size-2.5" />,
        ...describe("added to siu round", item.name ?? ""),
        url: `/games/sius/${item.siuId}`,
      }
    }
    default: {
      return {
        icon: <StickyNoteIcon className="size-2.5" />,
        ...describe("activity", ""),
        url: "/",
      }
    }
  }
}

function getParentUrl(item: ActivityItem): string {
  switch (item.parentType) {
    case "post": {
      return `/posts/${item.parentId}`
    }
    case "riuSet": {
      return `/games/rius/sets/${item.parentId}`
    }
    case "riuSubmission": {
      return `/games/rius/submissions/${item.parentId}`
    }
    case "biuSet": {
      return `/games/bius/sets/${item.parentId}`
    }
    default: {
      return "/"
    }
  }
}
