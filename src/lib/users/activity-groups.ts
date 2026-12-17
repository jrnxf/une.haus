import type { ActivityItem } from "~/lib/users/fns"

export type ActivityGroup = {
  key: string
  items: ActivityItem[]
}

const SAME_DAY_SET_AND_SUBMISSION_TYPES: ReadonlySet<ActivityItem["type"]> =
  new Set(["riuSet", "riuSubmission", "biuSet", "trickSubmission", "siuSet"])

function getLocalDayKey(dateValue: Date): string {
  const year = dateValue.getFullYear()
  const month = String(dateValue.getMonth() + 1).padStart(2, "0")
  const day = String(dateValue.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function getGroupKey(item: ActivityItem): string {
  if (SAME_DAY_SET_AND_SUBMISSION_TYPES.has(item.type)) {
    return `${item.type}-day-${getLocalDayKey(new Date(item.createdAt))}`
  }

  switch (item.type) {
    case "comment": {
      return `comment-${item.parentType}-${item.parentId}`
    }
    case "trickSuggestion": {
      return `trickSuggestion-${item.trickId}`
    }
    case "trickVideo": {
      return `trickVideo-${item.trickId}`
    }
    case "utvVideoSuggestion": {
      return `utvVideoSuggestion-${item.videoId}`
    }
    default: {
      return `${item.type}-${item.id}`
    }
  }
}

/** Verb and subject for a group of same-type items, like "uploaded" + "3 riu sets" */
export function getGroupedSummary(
  items: ActivityItem[],
): { verb: string; subject: string } | undefined {
  if (items.length < 2) {
    return undefined
  }

  const firstType = items[0]?.type
  if (!firstType || !items.every((item) => item.type === firstType)) {
    return undefined
  }

  const count = items.length

  switch (firstType) {
    case "riuSet":
      return { verb: "uploaded", subject: `${count} riu sets` }
    case "riuSubmission":
      return { verb: "submitted", subject: `${count} riu submissions` }
    case "biuSet":
      return { verb: "added", subject: `${count} biu sets` }
    case "siuSet":
      return { verb: "added", subject: `${count} siu sets` }
    case "trickSubmission":
      return { verb: "submitted", subject: `${count} trick submissions` }
    default:
      return undefined
  }
}

export function getGroupedSubItemText(
  item: ActivityItem,
  display: {
    label: string
    description?: string
  },
): {
  label: string
  description?: string
} {
  switch (item.type) {
    case "riuSet":
      return {
        label: item.name?.trim() || display.label,
        description: display.description,
      }
    case "riuSubmission":
      return {
        label: item.parentTitle?.trim() || display.label,
        description: display.description,
      }
    default:
      return display
  }
}

export function groupConsecutiveItems(items: ActivityItem[]): ActivityGroup[] {
  const groups: ActivityGroup[] = []
  for (const item of items) {
    const key = getGroupKey(item)
    const last = groups.at(-1)
    if (last && last.key === key) {
      last.items.push(item)
    } else {
      groups.push({ key, items: [item] })
    }
  }
  return groups
}
