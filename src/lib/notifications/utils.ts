import pluralize from "pluralize"

import { type NotificationEntityType, type NotificationType } from "~/db/enums"
import { type NotificationData } from "~/db/schema"

/**
 * Get the URL to navigate to when clicking a notification
 */
export function getNotificationUrl(
  entityType: NotificationEntityType,
  entityId: number,
  data?: NotificationData | null,
): string {
  let url: string
  switch (entityType) {
    case "chat": {
      url = data?.messageId
        ? `/chat?focus=${data.messageId}#message-${data.messageId}`
        : "/chat"
      break
    }
    case "post": {
      url = `/posts/${entityId}`
      break
    }
    case "riuSet": {
      url = `/games/rius/sets/${entityId}`
      break
    }
    case "riuSubmission": {
      url = `/games/rius/submissions/${entityId}`
      break
    }
    case "biuSet": {
      url = `/games/bius/sets/${entityId}`
      break
    }
    case "siuSet": {
      url = `/games/sius/sets/${entityId}`
      break
    }
    case "siu": {
      url = "/games/sius"
      break
    }
    case "utvVideo": {
      url = `/vault/${entityId}`
      break
    }
    case "user": {
      url = `/users/${entityId}`
      break
    }
    case "trickSubmission":
    case "trickSuggestion":
    case "trickVideo": {
      url = data?.trickId ? `/tricks/${data.trickId}` : "/tricks"
      break
    }
    case "glossaryProposal": {
      url = "/tricks/glossary"
      break
    }
    case "utvVideoSuggestion": {
      url = "/vault"
      break
    }
    default: {
      return assertNever(entityType)
    }
  }

  if (data?.messageId && entityType !== "chat") {
    url += `#message-${data.messageId}`
  }

  return url
}

/**
 * Get a human-readable message for a notification
 */
export function getNotificationMessage(
  type: NotificationType,
  entityType: NotificationEntityType,
  count: number,
  actorNames: string[],
  entityTitle?: string,
): string {
  const actorText = formatActors(actorNames, count)

  switch (type) {
    case "like": {
      return `${actorText} liked your ${formatEntityType(entityType)}${entityTitle ? `: "${entityTitle}"` : ""}`
    }
    case "message_like": {
      return `${actorText} liked your comment on ${formatEntityType(entityType)}`
    }
    case "comment": {
      return `${actorText} commented on your ${formatEntityType(entityType)}${entityTitle ? `: "${entityTitle}"` : ""}`
    }
    case "follow": {
      return `${actorText} started following you`
    }
    case "new_content": {
      return `${actorText} ${count > 1 ? "created new content" : `posted ${formatEntityType(entityType)}`}${entityTitle ? `: "${entityTitle}"` : ""}`
    }
    case "review": {
      // entityTitle contains "approved" or "rejected"
      return `${actorText} ${entityTitle} your ${formatEntityType(entityType)}`
    }
    case "flag": {
      return `${actorText} flagged ${formatEntityType(entityType)}${entityTitle ? `: "${entityTitle}"` : ""}`
    }
    case "mention": {
      return `${actorText} mentioned you in a ${formatEntityType(entityType)}${entityTitle ? `: "${entityTitle}"` : ""}`
    }
    case "game_activity": {
      const action =
        entityType === "riuSubmission"
          ? "submitted to your set"
          : "built on your set"
      return `${actorText} ${action}${entityTitle ? `: "${entityTitle}"` : ""}`
    }
    default: {
      return "You have a new notification"
    }
  }
}

/**
 * Get just the action text for a notification (without actor names)
 */
export function getNotificationAction(
  type: NotificationType,
  entityType: NotificationEntityType,
  entityTitle?: string,
): string {
  switch (type) {
    case "like": {
      return `liked your ${formatEntityType(entityType)}${entityTitle ? ` "${entityTitle}"` : ""}`
    }
    case "message_like": {
      return `liked your comment on ${formatEntityType(entityType)}`
    }
    case "comment": {
      return `commented on your ${formatEntityType(entityType)}${entityTitle ? ` "${entityTitle}"` : ""}`
    }
    case "follow": {
      return "started following you"
    }
    case "new_content": {
      return `posted ${formatEntityType(entityType)}${entityTitle ? ` "${entityTitle}"` : ""}`
    }
    case "review": {
      // entityTitle contains "approved" or "rejected"
      return `${entityTitle} your ${formatEntityType(entityType)}`
    }
    case "flag": {
      return `flagged ${formatEntityType(entityType)}${entityTitle ? ` "${entityTitle}"` : ""}`
    }
    case "mention": {
      return `mentioned you in a ${formatEntityType(entityType)}${entityTitle ? ` "${entityTitle}"` : ""}`
    }
    case "game_activity": {
      const action =
        entityType === "riuSubmission"
          ? "submitted to your set"
          : "built on your set"
      return `${action}${entityTitle ? ` "${entityTitle}"` : ""}`
    }
    default: {
      return "sent you a notification"
    }
  }
}

function formatActors(names: string[], totalCount: number): string {
  if (names.length === 0) return "Someone"
  if (names.length === 1) {
    if (totalCount > 1) {
      return `${names[0]} and ${totalCount - 1} ${pluralize("other", totalCount - 1)}`
    }
    return names[0]
  }
  if (names.length === 2) {
    if (totalCount > 2) {
      return `${names[0]}, ${names[1]} and ${totalCount - 2} ${pluralize("other", totalCount - 2)}`
    }
    return `${names[0]} and ${names[1]}`
  }
  // 3+ names
  if (totalCount > names.length) {
    return `${names[0]}, ${names[1]} and ${totalCount - 2} others`
  }
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
}

const entityTypeLabels = {
  chat: "chat",
  post: "post",
  riuSet: "RIU set",
  riuSubmission: "RIU submission",
  biuSet: "BIU set",
  siuSet: "SIU set",
  siu: "SIU round",
  utvVideo: "video",
  utvVideoSuggestion: "video suggestion",
  user: "profile",
  trickSubmission: "trick submission",
  trickSuggestion: "trick suggestion",
  trickVideo: "trick video",
  glossaryProposal: "glossary proposal",
} satisfies Record<NotificationEntityType, string>

export function formatEntityType(entityType: NotificationEntityType): string {
  return entityTypeLabels[entityType]
}

function assertNever(value: never): never {
  throw new Error(`unhandled notification entity type: ${String(value)}`)
}
