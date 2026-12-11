import { z } from "zod"

import { USER_DISCIPLINES } from "~/db/schema"
import { commaArrayOf } from "~/lib/schema-utils"

export const listUsersSchema = z.object({
  cursor: z.number().nullish(),
  disciplines: commaArrayOf(USER_DISCIPLINES),
  name: z.string().optional(),

  // it thinks this is a promise .catch lol
  id: z.number().optional().catch(undefined),
})

export const getUserSchema = z.object({
  userId: z.coerce.number(),
})

export const getUserFollowsSchema = z.object({
  userId: z.coerce.number(),
})

export const followUserSchema = z.object({
  userId: z.coerce.number(),
})

export const unfollowUserSchema = z.object({
  userId: z.coerce.number(),
})

/** Accepts URLs with or without protocol, prepends https:// if missing */
const socialUrl = z
  .string()
  .trim()
  .transform((val, ctx) => {
    if (val === "") return val
    const url = /^https?:\/\//.test(val) ? val : `https://${val}`
    if (!URL.parse(url)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Invalid URL",
      })
      return z.NEVER
    }
    return url
  })
  .optional()
  .nullable()

export const userLocationSchema = z.object({
  countryCode: z.string().min(1),
  countryName: z.string().min(1),
  label: z.string().min(1),
  lat: z.number(),
  lng: z.number(),
})

export const userSocialsSchema = z.object({
  facebook: socialUrl,
  tiktok: socialUrl,
  twitter: socialUrl,
  youtube: socialUrl,
  instagram: socialUrl,
  spotify: socialUrl,
})

export const updateUserSchema = z.object({
  avatarId: z.string().nullable(),
  bio: z.string().trim().nullable(),
  email: z.string().trim().email(),
  location: userLocationSchema.optional().nullable(),
  name: z.string().trim().min(1, { message: "Required" }),
  disciplines: z.array(z.enum(USER_DISCIPLINES)).optional().nullable(),
  socials: userSocialsSchema.optional().nullable(),
})

export type UpdateUserArgs = z.infer<typeof updateUserSchema>

export const ACTIVITY_TYPES = [
  "post",
  "comment",
  "riuSet",
  "riuSubmission",
  "biuSet",
  "trickSubmission",
  "trickSuggestion",
  "trickVideo",
  "utvVideoSuggestion",
  "siuSet",
] as const

export type ActivityTypeFilter = (typeof ACTIVITY_TYPES)[number]

export const getUserActivitySchema = z.object({
  userId: z.coerce.number(),
  cursor: z.string().nullish(),
  limit: z.number().min(1).max(100).default(50),
  /** If true, fetch all activity (ignoring one-year limit) */
  all: z.boolean().optional(),
  /** Filter to a specific activity type */
  type: z.enum(ACTIVITY_TYPES).optional(),
  /** Filter to several activity types. It wins over `type`. */
  types: z.array(z.enum(ACTIVITY_TYPES)).optional(),
})

export const USER_VIDEO_TYPES = [
  "post",
  "riuSet",
  "riuSubmission",
  "biuSet",
  "siuSet",
  "trickVideo",
] as const

/** Search-param filters for the user videos page (userId comes from the path) */
export const userVideosFiltersSchema = z.object({
  q: z.string().optional(),
  types: commaArrayOf(USER_VIDEO_TYPES),
})

export const getUserVideosSchema = userVideosFiltersSchema.extend({
  userId: z.coerce.number(),
  cursor: z.string().nullish(),
  limit: z.number().min(1).max(50).default(12),
})

export const allUserVideosSchema = z.object({
  userId: z.coerce.number(),
})

export const setShopNotifySchema = z.object({
  notify: z.boolean(),
})
