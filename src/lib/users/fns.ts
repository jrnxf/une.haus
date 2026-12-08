import { createServerFn, createServerOnlyFn } from "@tanstack/react-start"
import { zodValidator } from "@tanstack/zod-adapter"

import {
  adminOnlyMiddleware,
  authMiddleware,
  authOptionalMiddleware,
} from "~/lib/middleware"
import { useServerSession } from "~/lib/session/hooks"
import {
  allUserVideosSchema,
  followUserSchema,
  getUserActivitySchema,
  getUserFollowsSchema,
  getUserSchema,
  getUserVideosSchema,
  listUsersSchema,
  type USER_VIDEO_TYPES,
  setShopNotifySchema,
  unfollowUserSchema,
  updateUserSchema,
} from "~/lib/users/schemas"

const loadUserOps = createServerOnlyFn(() => import("~/lib/users/ops.server"))

export const allUsersServerFn = createServerFn({
  method: "GET",
}).handler(async () => {
  const { allUsers } = await loadUserOps()
  return allUsers()
})

export const directoryUsersServerFn = createServerFn({
  method: "GET",
}).handler(async () => {
  const { directoryUsers } = await loadUserOps()
  return directoryUsers()
})

export const usersWithLocationsServerFn = createServerFn({
  method: "GET",
}).handler(async () => {
  const { usersWithLocations } = await loadUserOps()
  return usersWithLocations()
})

export const listUsersServerFn = createServerFn({
  method: "GET",
})
  .inputValidator(zodValidator(listUsersSchema))
  .handler(async (ctx) => {
    const { listUsers } = await loadUserOps()
    return listUsers(ctx)
  })

export const getUserWithFollowsServerFn = createServerFn({
  method: "GET",
})
  .middleware([authOptionalMiddleware])
  .inputValidator(zodValidator(getUserSchema))
  .handler(async ({ data, context }) => {
    const { getUser, getUserFollows, getUserStats, getUserVideosCount } =
      await loadUserOps()
    const [{ email, ...user }, follows, stats, videosCount] = await Promise.all(
      [
        getUser(data.userId),
        getUserFollows(data.userId),
        getUserStats(data.userId),
        getUserVideosCount(data.userId),
      ],
    )

    return {
      ...user,
      // Email is private. Only the profile owner gets it back, for the edit
      // form. Everyone else gets null.
      email: context.user?.id === data.userId ? email : null,
      ...follows,
      stats,
      videosCount,
    }
  })

export const updateUserServerFn = createServerFn({
  method: "POST",
})
  .middleware([authMiddleware])
  .inputValidator(zodValidator(updateUserSchema))
  .handler(async ({ data, context }) => {
    const session = await useServerSession()
    const { updateUser } = await loadUserOps()

    await updateUser({
      context,
      data,
      updateSession: (payload) => session.update(payload),
    })
  })

export const getUserFollowsServerFn = createServerFn({
  method: "GET",
})
  .inputValidator(zodValidator(getUserFollowsSchema))
  .handler(async ({ data: input }) => {
    const { getUserFollows } = await loadUserOps()
    return getUserFollows(input.userId)
  })

export const followUserServerFn = createServerFn({
  method: "POST",
})
  .middleware([authMiddleware])
  .inputValidator(zodValidator(followUserSchema))
  .handler(async (ctx) => {
    const { followUser } = await loadUserOps()
    return followUser(ctx)
  })

export const unfollowUserServerFn = createServerFn({
  method: "POST",
})
  .middleware([authMiddleware])
  .inputValidator(zodValidator(unfollowUserSchema))
  .handler(async (ctx) => {
    const { unfollowUser } = await loadUserOps()
    return unfollowUser(ctx)
  })

export type ActivityType =
  | "post"
  | "comment"
  | "riuSet"
  | "riuSubmission"
  | "biuSet"
  | "trickSubmission"
  | "trickSuggestion"
  | "trickVideo"
  | "utvVideo"
  | "utvVideoSuggestion"
  | "siuSet"

export type ActivityItem = {
  type: ActivityType
  id: number
  createdAt: Date
  // Post fields
  title?: string | null
  content?: string | null
  imageId?: string | null
  // Comment fields
  parentType?: "post" | "riuSet" | "riuSubmission" | "biuSet"
  parentId?: number | null
  parentTitle?: string | null
  // Game fields
  name?: string | null
  riuId?: number | null
  riuSetId?: number | null
  biuId?: number | null
  siuId?: number | null
  muxAssetId?: string | null
  // Trick fields
  trickId?: number | null
  trickName?: string | null
  // UTV Video fields
  videoId?: number | null
  videoTitle?: string | null
}

export const getUserActivityServerFn = createServerFn({
  method: "GET",
})
  .inputValidator(zodValidator(getUserActivitySchema))
  .handler(async (ctx) => {
    const { getUserActivity } = await loadUserOps()
    return getUserActivity(ctx)
  })

export const getUserActivityCountsServerFn = createServerFn({
  method: "GET",
})
  .inputValidator(zodValidator(getUserSchema))
  .handler(async ({ data }) => {
    const { getUserActivityCounts } = await loadUserOps()
    return getUserActivityCounts(data.userId)
  })

export type UserVideoType = (typeof USER_VIDEO_TYPES)[number]

export type UserVideoItem = {
  type: UserVideoType
  id: number
  createdAt: Date
  playbackId: string
  /** Post title, set name, or trick name — whatever names the source entity */
  title: string | null
  /** Only set for trickVideo items, which link to the trick page */
  trickId?: number
}

export const getUserVideosServerFn = createServerFn({
  method: "GET",
})
  .inputValidator(zodValidator(getUserVideosSchema))
  .handler(async (ctx) => {
    const { getUserVideos } = await loadUserOps()
    return getUserVideos(ctx)
  })

export const allUserVideosServerFn = createServerFn({
  method: "GET",
})
  .inputValidator(zodValidator(allUserVideosSchema))
  .handler(async (ctx) => {
    const { allUserVideos } = await loadUserOps()
    return allUserVideos(ctx)
  })

export const setShopNotifyServerFn = createServerFn({
  method: "POST",
})
  .middleware([authMiddleware])
  .inputValidator(zodValidator(setShopNotifySchema))
  .handler(async (ctx) => {
    const { setShopNotify } = await loadUserOps()
    return setShopNotify(ctx)
  })

export const getShopWaitlistCountServerFn = createServerFn({
  method: "GET",
})
  .middleware([authOptionalMiddleware])
  .handler(async (ctx) => {
    const { getShopWaitlistCount } = await loadUserOps()
    return getShopWaitlistCount(ctx)
  })

export const getShopWaitlistUsersServerFn = createServerFn({
  method: "GET",
})
  .middleware([adminOnlyMiddleware])
  .handler(async () => {
    const { getShopWaitlistUsers } = await loadUserOps()
    return getShopWaitlistUsers()
  })
