// Value lists for enum columns. They live apart from schema.ts so client
// code can import them without pulling drizzle-orm and every table into
// the browser bundle. schema.ts imports them for its columns. Import them
// from here, not from schema.ts.

export const TRICK_SUBMISSION_STATUSES = [
  "pending",
  "approved",
  "rejected",
] as const

export const SIU_STATUSES = ["active", "archived"] as const

export const USER_TYPES = ["user", "admin", "test"] as const

export const USER_DISCIPLINES = [
  "street",
  "flatland",
  "trials",
  "freestyle",
  "mountain",
  "distance",
  "other",
] as const

export type UserDiscipline = (typeof USER_DISCIPLINES)[number]

export const POST_TAGS = [
  "flatland",
  "street",
  "trials",
  "freestyle",
  "mountain",
  "distance",
  "random",
  "memes",
  "buy",
  "sell",
  "nbds",
  "til",
  "bails",
] as const

export type PostTag = (typeof POST_TAGS)[number]

// Notification enums
export const NOTIFICATION_TYPES = [
  "like",
  "message_like",
  "comment",
  "follow",
  "new_content",
  "archive_request",
  "chain_archived",
  "review",
  "flag",
  "mention",
  "game_activity",
] as const

export type NotificationType = (typeof NOTIFICATION_TYPES)[number]

export const NOTIFICATION_ENTITY_TYPES = [
  "chat",
  "post",
  "riuSet",
  "riuSubmission",
  "biuSet",
  "siuSet",
  "siu",
  "utvVideo",
  "utvVideoSuggestion",
  "user",
  "trickSubmission",
  "trickSuggestion",
  "trickVideo",
  "glossaryProposal",
] as const

export type NotificationEntityType = (typeof NOTIFICATION_ENTITY_TYPES)[number]

const EMAIL_DIGEST_FREQUENCIES = ["off", "weekly", "monthly"] as const
export type EmailDigestFrequency = (typeof EMAIL_DIGEST_FREQUENCIES)[number]

const EMAIL_REMINDER_TYPES = ["digest", "game_start"] as const
export type EmailReminderType = (typeof EMAIL_REMINDER_TYPES)[number]

export const FLAG_ENTITY_TYPES = [
  "post",
  "biuSet",
  "siuSet",
  "riuSet",
  "riuSubmission",
  "postMessage",
  "biuSetMessage",
  "siuSetMessage",
  "riuSetMessage",
  "riuSubmissionMessage",
  "utvVideoMessage",
  "chatMessage",
] as const

export type FlagEntityType = (typeof FLAG_ENTITY_TYPES)[number]

export const TRICK_RELATIONSHIP_TYPES = [
  "prerequisite",
  "optional_prerequisite",
  "related",
] as const

export const TRICK_VIDEO_STATUSES = ["active", "pending", "rejected"] as const

export const GLOSSARY_PROPOSAL_ACTIONS = ["create", "edit"] as const
export const GLOSSARY_PROPOSAL_TYPES = ["element", "modifier"] as const

export const TOURNEY_PHASES = [
  "setup",
  "prelims",
  "ranking",
  "bracket",
  "complete",
] as const
