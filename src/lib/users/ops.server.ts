import "@tanstack/react-start/server-only"
import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  like,
  isNotNull,
  isNull,
  lt,
  ne,
  sql,
} from "drizzle-orm"

import { db } from "~/db"
import {
  biuSetLikes,
  biuSets,
  muxVideos,
  postLikes,
  postMessages,
  posts,
  rius,
  riuSetLikes,
  riuSets,
  riuSubmissionLikes,
  riuSubmissions,
  siuSetLikes,
  siuSets,
  trickSubmissions,
  trickSuggestions,
  trickVideos,
  tricks,
  userFollows,
  userLocations,
  userSocials,
  users,
  utvVideoSuggestions,
  utvVideos,
} from "~/db/schema"
import { PAGE_SIZE } from "~/lib/constants"
import { background } from "~/lib/execution-context"
import { assertFound } from "~/lib/invariant"
import { createNotification } from "~/lib/notifications/helpers.server"
import {
  type ActivityItem,
  type ActivityType,
  type UserVideoItem,
  type UserVideoType,
} from "~/lib/users/fns"
import {
  type ActivityTypeFilter,
  type UpdateUserArgs,
} from "~/lib/users/schemas"

type AuthenticatedContext = {
  user: {
    avatarId: string | null
    id: number
    name: string
  }
}

export async function allUsers() {
  return db
    .select({
      avatarId: users.avatarId,
      id: users.id,
      name: users.name,
    })
    .from(users)
    .orderBy(asc(users.id))
}

// Every rider with the public fields the linear-style list view of /users
// filters and groups by. No private data such as emails.
export async function directoryUsers() {
  return db
    .select({
      avatarId: users.avatarId,
      createdAt: users.createdAt,
      disciplines: users.disciplines,
      id: users.id,
      name: users.name,
      location: {
        countryCode: userLocations.countryCode,
        countryName: userLocations.countryName,
        label: userLocations.label,
      },
    })
    .from(users)
    .leftJoin(userLocations, eq(userLocations.userId, users.id))
    .orderBy(asc(users.id))
}

export async function usersWithLocations() {
  return db
    .select({
      avatarId: users.avatarId,
      id: users.id,
      name: users.name,
      location: {
        lat: userLocations.lat,
        lng: userLocations.lng,
        label: userLocations.label,
        countryCode: userLocations.countryCode,
      },
    })
    .from(users)
    .innerJoin(userLocations, eq(userLocations.userId, users.id))
    .orderBy(asc(users.id))
}

export async function listUsers({
  data: input,
}: {
  data: {
    cursor?: null | number
    disciplines?: string[]
    id?: number
    name?: string
  }
}) {
  return db
    .select({
      avatarId: users.avatarId,
      bio: users.bio,
      disciplines: users.disciplines,
      id: users.id,
      location: {
        countryCode: userLocations.countryCode,
        label: userLocations.label,
        lat: userLocations.lat,
        lng: userLocations.lng,
      },
      name: users.name,
      socials: {
        facebook: userSocials.facebook,
        instagram: userSocials.instagram,
        spotify: userSocials.spotify,
        tiktok: userSocials.tiktok,
        twitter: userSocials.twitter,
        youtube: userSocials.youtube,
      },
    })
    .from(users)
    .leftJoin(userLocations, eq(userLocations.userId, users.id))
    .leftJoin(userSocials, eq(userSocials.userId, users.id))
    .where(
      and(
        input.name ? like(users.name, `%${input.name}%`) : undefined,
        input.id ? eq(users.id, input.id) : undefined,
        input.disciplines && input.disciplines.length > 0
          ? // Contains-all: no required discipline may be missing from the
            // user's list. json_each over a NULL column yields no rows, so
            // users without disciplines are excluded.
            sql`NOT EXISTS (
              SELECT 1 FROM json_each(${JSON.stringify(input.disciplines)}) AS req
              WHERE req.value NOT IN (SELECT value FROM json_each(${users.disciplines}))
            ) AND ${users.disciplines} IS NOT NULL`
          : undefined,
        input.cursor ? gt(users.id, input.cursor) : undefined,
      ),
    )
    .orderBy(asc(users.id))
    .limit(PAGE_SIZE)
}

export async function updateUser({
  data,
  context,
  updateSession,
}: {
  context: AuthenticatedContext
  data: UpdateUserArgs
  updateSession: (payload: {
    user: {
      avatarId: string | null
      email: string
      id: number
      name: string
    }
  }) => Promise<unknown>
}) {
  const { location, socials, ...updateData } = data

  const userId = context.user.id

  const promises: Promise<unknown>[] = [
    db.update(users).set(updateData).where(eq(users.id, userId)),
    updateSession({
      user: {
        avatarId: updateData.avatarId,
        email: updateData.email,
        id: context.user.id,
        name: updateData.name,
      },
    }),
  ]

  if (location === null) {
    promises.push(
      db
        .delete(userLocations)
        .where(eq(userLocations.userId, userId))
        .returning(),
    )
  } else if (location !== undefined) {
    promises.push(
      db
        .insert(userLocations)
        .values({ ...location, userId })
        .onConflictDoUpdate({
          target: userLocations.userId,
          set: location,
        }),
    )
  }

  if (socials === null) {
    promises.push(db.delete(userSocials).where(eq(userSocials.userId, userId)))
  } else if (socials !== undefined) {
    promises.push(
      db
        .insert(userSocials)
        .values({ ...socials, userId })
        .onConflictDoUpdate({ target: userSocials.userId, set: socials }),
    )
  }

  await Promise.all(promises)
}

export async function followUser({
  data: input,
  context,
}: {
  context: AuthenticatedContext
  data: {
    userId: number
  }
}) {
  await db
    .insert(userFollows)
    .values({
      followedByUserId: context.user.id,
      followedUserId: input.userId,
    })
    .onConflictDoNothing()

  // Notify the followed user
  background(
    createNotification({
      userId: input.userId,
      actorId: context.user.id,
      type: "follow",
      entityType: "user",
      entityId: context.user.id, // The actor is the entity (link to their profile)
      data: {
        actorName: context.user.name,
        actorAvatarId: context.user.avatarId,
      },
    }),
    "users.notify",
  )
}

export async function unfollowUser({
  data: input,
  context,
}: {
  context: AuthenticatedContext
  data: {
    userId: number
  }
}) {
  await db
    .delete(userFollows)
    .where(
      and(
        eq(userFollows.followedByUserId, context.user.id),
        eq(userFollows.followedUserId, input.userId),
      ),
    )
}

const getTime = (d: Date) => d.getTime()

export async function getUser(userId: number) {
  const [user] = await db
    .select({
      arcadeHighScore: users.arcadeHighScore,
      avatarId: users.avatarId,
      bio: users.bio,
      createdAt: users.createdAt,
      disciplines: users.disciplines,
      email: users.email,
      id: users.id,
      location: {
        countryName: userLocations.countryName,
        countryCode: userLocations.countryCode,
        label: userLocations.label,
        lat: userLocations.lat,
        lng: userLocations.lng,
      },
      name: users.name,
      socials: {
        facebook: userSocials.facebook,
        instagram: userSocials.instagram,
        spotify: userSocials.spotify,
        tiktok: userSocials.tiktok,
        twitter: userSocials.twitter,
        youtube: userSocials.youtube,
      },
    })
    .from(users)
    .where(eq(users.id, userId))
    .leftJoin(userLocations, eq(userLocations.userId, users.id))
    .leftJoin(userSocials, eq(userSocials.userId, users.id))
    .limit(1)

  assertFound(user)

  return user
}

export async function getUserFollows(userId: number) {
  const [followedUsersResult, followedByUsersResult] = await Promise.allSettled(
    [
      db
        .select({
          avatarId: users.avatarId,
          id: users.id,
          name: users.name,
          location: {
            lat: userLocations.lat,
            lng: userLocations.lng,
          },
        })
        .from(userFollows)
        .innerJoin(users, eq(userFollows.followedUserId, users.id))
        .leftJoin(userLocations, eq(userLocations.userId, users.id))
        .where(eq(userFollows.followedByUserId, userId))
        .orderBy(asc(users.id)),
      db
        .select({
          avatarId: users.avatarId,
          id: users.id,
          name: users.name,
          location: {
            lat: userLocations.lat,
            lng: userLocations.lng,
          },
        })
        .from(userFollows)
        .innerJoin(users, eq(userFollows.followedByUserId, users.id))
        .leftJoin(userLocations, eq(userLocations.userId, users.id))
        .where(eq(userFollows.followedUserId, userId))
        .orderBy(asc(users.id)),
    ],
  )

  const followedUsers =
    followedUsersResult.status === "fulfilled" ? followedUsersResult.value : []
  const followedByUsers =
    followedByUsersResult.status === "fulfilled"
      ? followedByUsersResult.value
      : []

  return {
    followers: {
      count: followedByUsers.length,
      users: followedByUsers,
    },
    following: {
      count: followedUsers.length,
      users: followedUsers,
    },
  }
}

export async function getUserActivity({
  data,
}: {
  data: {
    cursor?: string | null
    limit?: number
    type?: ActivityType
    // Several types at once. It wins over `type`.
    types?: ActivityType[]
    userId: number
  }
}) {
  const { userId, cursor, limit = 50, type: typeFilter, types } = data

  // Parse cursor timestamp for pagination
  // Cursor format: "timestamp|type|id" (using | since ISO timestamps contain colons)
  let cursorDate: Date | null = null
  if (cursor) {
    const [timestamp] = cursor.split("|")
    cursorDate = new Date(timestamp)
  }

  // Helper to check if we should fetch a specific type
  const shouldFetch = (type: ActivityType) =>
    types ? types.includes(type) : !typeFilter || typeFilter === type

  // Fetch activity from each source in parallel using drizzle query builder
  // When a type filter is set, only fetch that specific source
  const [
    postsData,
    commentsData,
    riuSetsData,
    riuSubsData,
    biuSetsData,
    trickSubmissionsData,
    trickSuggestionsData,
    trickVideosData,
    utvVideoSuggestionsData,
    siuSetsData,
  ] = await Promise.all([
    // Posts
    shouldFetch("post")
      ? db
          .select({
            id: posts.id,
            createdAt: posts.createdAt,
            title: posts.title,
            content: posts.content,
          })
          .from(posts)
          .where(
            cursorDate
              ? and(eq(posts.userId, userId), lt(posts.createdAt, cursorDate))
              : eq(posts.userId, userId),
          )
          .orderBy(desc(posts.createdAt))
          .limit(limit + 1)
      : Promise.resolve([]),

    // Post comments with parent info
    shouldFetch("comment")
      ? db
          .select({
            id: postMessages.id,
            createdAt: postMessages.createdAt,
            content: postMessages.content,
            parentId: postMessages.postId,
            parentTitle: posts.title,
          })
          .from(postMessages)
          .innerJoin(posts, eq(postMessages.postId, posts.id))
          .where(
            cursorDate
              ? and(
                  eq(postMessages.userId, userId),
                  lt(postMessages.createdAt, cursorDate),
                )
              : eq(postMessages.userId, userId),
          )
          .orderBy(desc(postMessages.createdAt))
          .limit(limit + 1)
      : Promise.resolve([]),

    // RIU Sets
    shouldFetch("riuSet")
      ? db
          .select({
            id: riuSets.id,
            createdAt: riuSets.createdAt,
            name: riuSets.name,
            content: riuSets.instructions,
            riuId: riuSets.riuId,
          })
          .from(riuSets)
          .innerJoin(rius, eq(rius.id, riuSets.riuId))
          .where(
            cursorDate
              ? and(
                  eq(riuSets.userId, userId),
                  ne(rius.status, "upcoming"),
                  lt(riuSets.createdAt, cursorDate),
                )
              : and(eq(riuSets.userId, userId), ne(rius.status, "upcoming")),
          )
          .orderBy(desc(riuSets.createdAt))
          .limit(limit + 1)
      : Promise.resolve([]),

    // RIU Submissions with set name
    shouldFetch("riuSubmission")
      ? db
          .select({
            id: riuSubmissions.id,
            createdAt: riuSubmissions.createdAt,
            riuSetId: riuSubmissions.riuSetId,
            parentTitle: riuSets.name,
            content: riuSets.instructions,
          })
          .from(riuSubmissions)
          .innerJoin(riuSets, eq(riuSubmissions.riuSetId, riuSets.id))
          .where(
            cursorDate
              ? and(
                  eq(riuSubmissions.userId, userId),
                  lt(riuSubmissions.createdAt, cursorDate),
                )
              : eq(riuSubmissions.userId, userId),
          )
          .orderBy(desc(riuSubmissions.createdAt))
          .limit(limit + 1)
      : Promise.resolve([]),

    // BIU Sets
    shouldFetch("biuSet")
      ? db
          .select({
            id: biuSets.id,
            createdAt: biuSets.createdAt,
            biuId: biuSets.biuId,
            name: biuSets.name,
          })
          .from(biuSets)
          .where(
            and(
              eq(biuSets.userId, userId),
              isNull(biuSets.deletedAt),
              cursorDate ? lt(biuSets.createdAt, cursorDate) : undefined,
            ),
          )
          .orderBy(desc(biuSets.createdAt))
          .limit(limit + 1)
      : Promise.resolve([]),

    // Trick Submissions
    shouldFetch("trickSubmission")
      ? db
          .select({
            id: trickSubmissions.id,
            createdAt: trickSubmissions.createdAt,
            name: trickSubmissions.name,
          })
          .from(trickSubmissions)
          .where(
            cursorDate
              ? and(
                  eq(trickSubmissions.submittedByUserId, userId),
                  lt(trickSubmissions.createdAt, cursorDate),
                )
              : eq(trickSubmissions.submittedByUserId, userId),
          )
          .orderBy(desc(trickSubmissions.createdAt))
          .limit(limit + 1)
      : Promise.resolve([]),

    // Trick Suggestions with trick info
    shouldFetch("trickSuggestion")
      ? db
          .select({
            id: trickSuggestions.id,
            createdAt: trickSuggestions.createdAt,
            trickId: trickSuggestions.trickId,
            trickName: tricks.name,
          })
          .from(trickSuggestions)
          .innerJoin(tricks, eq(trickSuggestions.trickId, tricks.id))
          .where(
            cursorDate
              ? and(
                  eq(trickSuggestions.submittedByUserId, userId),
                  lt(trickSuggestions.createdAt, cursorDate),
                )
              : eq(trickSuggestions.submittedByUserId, userId),
          )
          .orderBy(desc(trickSuggestions.createdAt))
          .limit(limit + 1)
      : Promise.resolve([]),

    // Trick Videos with trick info
    shouldFetch("trickVideo")
      ? db
          .select({
            id: trickVideos.id,
            createdAt: trickVideos.createdAt,
            trickId: trickVideos.trickId,
            trickName: tricks.name,
          })
          .from(trickVideos)
          .innerJoin(tricks, eq(trickVideos.trickId, tricks.id))
          .where(
            cursorDate
              ? and(
                  eq(trickVideos.submittedByUserId, userId),
                  lt(trickVideos.createdAt, cursorDate),
                )
              : eq(trickVideos.submittedByUserId, userId),
          )
          .orderBy(desc(trickVideos.createdAt))
          .limit(limit + 1)
      : Promise.resolve([]),

    // UTV Video Suggestions
    shouldFetch("utvVideoSuggestion")
      ? db
          .select({
            id: utvVideoSuggestions.id,
            createdAt: utvVideoSuggestions.createdAt,
            videoId: utvVideoSuggestions.utvVideoId,
            videoTitle: utvVideos.title,
          })
          .from(utvVideoSuggestions)
          .innerJoin(
            utvVideos,
            eq(utvVideoSuggestions.utvVideoId, utvVideos.id),
          )
          .where(
            cursorDate
              ? and(
                  eq(utvVideoSuggestions.submittedByUserId, userId),
                  lt(utvVideoSuggestions.createdAt, cursorDate),
                )
              : eq(utvVideoSuggestions.submittedByUserId, userId),
          )
          .orderBy(desc(utvVideoSuggestions.createdAt))
          .limit(limit + 1)
      : Promise.resolve([]),

    // SIU Sets
    shouldFetch("siuSet")
      ? db
          .select({
            id: siuSets.id,
            createdAt: siuSets.createdAt,
            siuId: siuSets.siuId,
            name: siuSets.name,
          })
          .from(siuSets)
          .where(
            and(
              eq(siuSets.userId, userId),
              isNull(siuSets.deletedAt),
              cursorDate ? lt(siuSets.createdAt, cursorDate) : undefined,
            ),
          )
          .orderBy(desc(siuSets.createdAt))
          .limit(limit + 1)
      : Promise.resolve([]),
  ])

  // Combine all items with timestamp for sorting
  const allItems: (ActivityItem & { sortTs: number })[] = [
    ...postsData.map((row) => ({
      type: "post" as const,
      id: row.id,
      createdAt: row.createdAt,
      title: row.title,
      content: row.content,
      sortTs: getTime(row.createdAt),
    })),
    ...commentsData.map((row) => ({
      type: "comment" as const,
      id: row.id,
      createdAt: row.createdAt,
      content: row.content,
      parentType: "post" as const,
      parentId: row.parentId,
      parentTitle: row.parentTitle,
      sortTs: getTime(row.createdAt),
    })),
    ...riuSetsData.map((row) => ({
      type: "riuSet" as const,
      id: row.id,
      createdAt: row.createdAt,
      name: row.name,
      content: row.content,
      riuId: row.riuId,
      sortTs: getTime(row.createdAt),
    })),
    ...riuSubsData.map((row) => ({
      type: "riuSubmission" as const,
      id: row.id,
      createdAt: row.createdAt,
      riuSetId: row.riuSetId,
      parentTitle: row.parentTitle,
      content: row.content,
      sortTs: getTime(row.createdAt),
    })),
    ...biuSetsData.map((row) => ({
      type: "biuSet" as const,
      id: row.id,
      createdAt: row.createdAt,
      biuId: row.biuId,
      name: row.name,
      sortTs: getTime(row.createdAt),
    })),
    ...trickSubmissionsData.map((row) => ({
      type: "trickSubmission" as const,
      id: row.id,
      createdAt: row.createdAt,
      name: row.name,
      sortTs: getTime(row.createdAt),
    })),
    ...trickSuggestionsData.map((row) => ({
      type: "trickSuggestion" as const,
      id: row.id,
      createdAt: row.createdAt,
      trickId: row.trickId,
      trickName: row.trickName,
      sortTs: getTime(row.createdAt),
    })),
    ...trickVideosData.map((row) => ({
      type: "trickVideo" as const,
      id: row.id,
      createdAt: row.createdAt,
      trickId: row.trickId,
      trickName: row.trickName,
      sortTs: getTime(row.createdAt),
    })),
    ...utvVideoSuggestionsData.map((row) => ({
      type: "utvVideoSuggestion" as const,
      id: row.id,
      createdAt: row.createdAt,
      videoId: row.videoId,
      videoTitle: row.videoTitle,
      sortTs: getTime(row.createdAt),
    })),
    ...siuSetsData.map((row) => ({
      type: "siuSet" as const,
      id: row.id,
      createdAt: row.createdAt,
      siuId: row.siuId,
      name: row.name,
      sortTs: getTime(row.createdAt),
    })),
  ]

  // Sort by timestamp descending (newest first)
  allItems.sort((a, b) => b.sortTs - a.sortTs)

  // Remove the sortTs field before returning
  const sortedItems = allItems.map(({ sortTs, ...item }) => item)

  const hasMore = sortedItems.length > limit
  const items = sortedItems.slice(0, limit)

  // Create cursor for next page (using | separator since ISO timestamps contain colons)
  let nextCursor: string | undefined
  if (hasMore && items.length > 0) {
    const lastItem = items.at(-1)
    if (lastItem) {
      nextCursor = `${new Date(lastItem.createdAt).toISOString()}|${lastItem.type}|${lastItem.id}`
    }
  }

  return { items, nextCursor }
}

// How many items of each type a rider's activity holds, for the counts in
// the type filter of the linear-style activity view (labs). The conditions
// match getUserActivity, in one round trip.
export async function getUserActivityCounts(
  userId: number,
): Promise<Record<ActivityTypeFilter, number>> {
  const [row] = (await db.all(sql`
    SELECT
      (SELECT COUNT(*) FROM ${posts} WHERE ${posts.userId} = ${userId}) AS post,
      (SELECT COUNT(*) FROM ${postMessages}
        INNER JOIN ${posts} ON ${posts.id} = ${postMessages.postId}
        WHERE ${postMessages.userId} = ${userId}) AS comment,
      (SELECT COUNT(*) FROM ${riuSets}
        INNER JOIN ${rius} ON ${rius.id} = ${riuSets.riuId}
        WHERE ${riuSets.userId} = ${userId}
          AND ${rius.status} <> 'upcoming') AS riuSet,
      (SELECT COUNT(*) FROM ${riuSubmissions}
        INNER JOIN ${riuSets} ON ${riuSets.id} = ${riuSubmissions.riuSetId}
        WHERE ${riuSubmissions.userId} = ${userId}) AS riuSubmission,
      (SELECT COUNT(*) FROM ${biuSets}
        WHERE ${biuSets.userId} = ${userId}
          AND ${biuSets.deletedAt} IS NULL) AS biuSet,
      (SELECT COUNT(*) FROM ${trickSubmissions}
        WHERE ${trickSubmissions.submittedByUserId} = ${userId}) AS trickSubmission,
      (SELECT COUNT(*) FROM ${trickSuggestions}
        INNER JOIN ${tricks} ON ${tricks.id} = ${trickSuggestions.trickId}
        WHERE ${trickSuggestions.submittedByUserId} = ${userId}) AS trickSuggestion,
      (SELECT COUNT(*) FROM ${trickVideos}
        INNER JOIN ${tricks} ON ${tricks.id} = ${trickVideos.trickId}
        WHERE ${trickVideos.submittedByUserId} = ${userId}) AS trickVideo,
      (SELECT COUNT(*) FROM ${utvVideoSuggestions}
        INNER JOIN ${utvVideos} ON ${utvVideos.id} = ${utvVideoSuggestions.utvVideoId}
        WHERE ${utvVideoSuggestions.submittedByUserId} = ${userId}) AS utvVideoSuggestion,
      (SELECT COUNT(*) FROM ${siuSets}
        WHERE ${siuSets.userId} = ${userId}
          AND ${siuSets.deletedAt} IS NULL) AS siuSet
  `)) as Record<ActivityTypeFilter, number>[]

  return {
    post: Number(row?.post ?? 0),
    comment: Number(row?.comment ?? 0),
    riuSet: Number(row?.riuSet ?? 0),
    riuSubmission: Number(row?.riuSubmission ?? 0),
    biuSet: Number(row?.biuSet ?? 0),
    trickSubmission: Number(row?.trickSubmission ?? 0),
    trickSuggestion: Number(row?.trickSuggestion ?? 0),
    trickVideo: Number(row?.trickVideo ?? 0),
    utvVideoSuggestion: Number(row?.utvVideoSuggestion ?? 0),
    siuSet: Number(row?.siuSet ?? 0),
  }
}

/**
 * Profile stat counts. Sets span all three games (soft-deleted excluded),
 * tricks count approved trickipedia contributions (submissions + videos), and
 * likes received span every likeable entity the user owns — message likes are
 * deliberately excluded as low-signal.
 */
export async function getUserStats(userId: number) {
  const [
    [postsCount],
    [riuSetsCount],
    [biuSetsCount],
    [siuSetsCount],
    [riuSubmissionsCount],
    [trickSubmissionsCount],
    [trickVideosCount],
    [postLikesCount],
    [riuSetLikesCount],
    [riuSubmissionLikesCount],
    [biuSetLikesCount],
    [siuSetLikesCount],
  ] = await Promise.all([
    db.select({ value: count() }).from(posts).where(eq(posts.userId, userId)),
    db
      .select({ value: count() })
      .from(riuSets)
      .where(eq(riuSets.userId, userId)),
    db
      .select({ value: count() })
      .from(biuSets)
      .where(and(eq(biuSets.userId, userId), isNull(biuSets.deletedAt))),
    db
      .select({ value: count() })
      .from(siuSets)
      .where(and(eq(siuSets.userId, userId), isNull(siuSets.deletedAt))),
    db
      .select({ value: count() })
      .from(riuSubmissions)
      .where(eq(riuSubmissions.userId, userId)),
    db
      .select({ value: count() })
      .from(trickSubmissions)
      .where(
        and(
          eq(trickSubmissions.submittedByUserId, userId),
          eq(trickSubmissions.status, "approved"),
        ),
      ),
    db
      .select({ value: count() })
      .from(trickVideos)
      .where(
        and(
          eq(trickVideos.submittedByUserId, userId),
          eq(trickVideos.status, "active"),
        ),
      ),
    db
      .select({ value: count() })
      .from(postLikes)
      .innerJoin(posts, eq(postLikes.postId, posts.id))
      .where(eq(posts.userId, userId)),
    db
      .select({ value: count() })
      .from(riuSetLikes)
      .innerJoin(riuSets, eq(riuSetLikes.riuSetId, riuSets.id))
      .where(eq(riuSets.userId, userId)),
    db
      .select({ value: count() })
      .from(riuSubmissionLikes)
      .innerJoin(
        riuSubmissions,
        eq(riuSubmissionLikes.riuSubmissionId, riuSubmissions.id),
      )
      .where(eq(riuSubmissions.userId, userId)),
    db
      .select({ value: count() })
      .from(biuSetLikes)
      .innerJoin(biuSets, eq(biuSetLikes.biuSetId, biuSets.id))
      .where(eq(biuSets.userId, userId)),
    db
      .select({ value: count() })
      .from(siuSetLikes)
      .innerJoin(siuSets, eq(siuSetLikes.siuSetId, siuSets.id))
      .where(eq(siuSets.userId, userId)),
  ])

  return {
    posts: postsCount?.value ?? 0,
    sets:
      (riuSetsCount?.value ?? 0) +
      (biuSetsCount?.value ?? 0) +
      (siuSetsCount?.value ?? 0),
    submissions: riuSubmissionsCount?.value ?? 0,
    tricks:
      (trickSubmissionsCount?.value ?? 0) + (trickVideosCount?.value ?? 0),
    likesReceived:
      (postLikesCount?.value ?? 0) +
      (riuSetLikesCount?.value ?? 0) +
      (riuSubmissionLikesCount?.value ?? 0) +
      (biuSetLikesCount?.value ?? 0) +
      (siuSetLikesCount?.value ?? 0),
  }
}

/**
 * Total ready videos a user has uploaded across all video-bearing entities.
 * Mirrors the visibility rules of getUserVideos.
 */
export async function getUserVideosCount(userId: number) {
  const results = await Promise.all([
    db
      .select({ value: count() })
      .from(posts)
      .innerJoin(muxVideos, eq(posts.muxAssetId, muxVideos.assetId))
      .where(and(eq(posts.userId, userId), isNotNull(muxVideos.playbackId))),
    db
      .select({ value: count() })
      .from(riuSets)
      .innerJoin(rius, eq(rius.id, riuSets.riuId))
      .innerJoin(muxVideos, eq(riuSets.muxAssetId, muxVideos.assetId))
      .where(
        and(
          eq(riuSets.userId, userId),
          ne(rius.status, "upcoming"),
          isNotNull(muxVideos.playbackId),
        ),
      ),
    db
      .select({ value: count() })
      .from(riuSubmissions)
      .innerJoin(muxVideos, eq(riuSubmissions.muxAssetId, muxVideos.assetId))
      .where(
        and(eq(riuSubmissions.userId, userId), isNotNull(muxVideos.playbackId)),
      ),
    db
      .select({ value: count() })
      .from(biuSets)
      .innerJoin(muxVideos, eq(biuSets.muxAssetId, muxVideos.assetId))
      .where(
        and(
          eq(biuSets.userId, userId),
          isNull(biuSets.deletedAt),
          isNotNull(muxVideos.playbackId),
        ),
      ),
    db
      .select({ value: count() })
      .from(siuSets)
      .innerJoin(muxVideos, eq(siuSets.muxAssetId, muxVideos.assetId))
      .where(
        and(
          eq(siuSets.userId, userId),
          isNull(siuSets.deletedAt),
          isNotNull(muxVideos.playbackId),
        ),
      ),
    db
      .select({ value: count() })
      .from(trickVideos)
      .innerJoin(muxVideos, eq(trickVideos.muxAssetId, muxVideos.assetId))
      .where(
        and(
          eq(trickVideos.submittedByUserId, userId),
          isNotNull(muxVideos.playbackId),
        ),
      ),
  ])

  return results.reduce((sum, [row]) => sum + (row?.value ?? 0), 0)
}

export async function getUserVideos({
  data,
}: {
  data: {
    cursor?: string | null
    limit?: number
    q?: string
    types?: UserVideoType[]
    userId: number
  }
}) {
  const { userId, cursor, limit = 12, q, types } = data

  // Cursor format matches getUserActivity: "timestamp|type|id"
  let cursorDate: Date | null = null
  if (cursor) {
    const [timestamp] = cursor.split("|")
    cursorDate = new Date(timestamp)
  }

  const shouldFetch = (type: UserVideoType) =>
    !types || types.length === 0 || types.includes(type)

  // Title search matches whatever names the source entity in the gallery:
  // post title, set name (the parent set for riu submissions), or trick name
  const qLike = q ? `%${q}%` : null

  // Mux videos carry no uploader column, so "videos by this user" is a union
  // over every owner-bearing table with a mux_asset_id. Joining muxVideos and
  // requiring playbackId keeps still-processing uploads out of the gallery.
  const [
    postsData,
    riuSetsData,
    riuSubsData,
    biuSetsData,
    siuSetsData,
    trickVideosData,
  ] = await Promise.all([
    shouldFetch("post")
      ? db
          .select({
            id: posts.id,
            createdAt: posts.createdAt,
            title: posts.title,
            playbackId: muxVideos.playbackId,
          })
          .from(posts)
          .innerJoin(muxVideos, eq(posts.muxAssetId, muxVideos.assetId))
          .where(
            and(
              eq(posts.userId, userId),
              isNotNull(muxVideos.playbackId),
              qLike ? like(posts.title, qLike) : undefined,
              cursorDate ? lt(posts.createdAt, cursorDate) : undefined,
            ),
          )
          .orderBy(desc(posts.createdAt))
          .limit(limit + 1)
      : Promise.resolve([]),

    // Sets in upcoming rounds stay hidden, matching getUserActivity
    shouldFetch("riuSet")
      ? db
          .select({
            id: riuSets.id,
            createdAt: riuSets.createdAt,
            name: riuSets.name,
            playbackId: muxVideos.playbackId,
          })
          .from(riuSets)
          .innerJoin(rius, eq(rius.id, riuSets.riuId))
          .innerJoin(muxVideos, eq(riuSets.muxAssetId, muxVideos.assetId))
          .where(
            and(
              eq(riuSets.userId, userId),
              ne(rius.status, "upcoming"),
              isNotNull(muxVideos.playbackId),
              qLike ? like(riuSets.name, qLike) : undefined,
              cursorDate ? lt(riuSets.createdAt, cursorDate) : undefined,
            ),
          )
          .orderBy(desc(riuSets.createdAt))
          .limit(limit + 1)
      : Promise.resolve([]),

    shouldFetch("riuSubmission")
      ? db
          .select({
            id: riuSubmissions.id,
            createdAt: riuSubmissions.createdAt,
            setName: riuSets.name,
            playbackId: muxVideos.playbackId,
          })
          .from(riuSubmissions)
          .innerJoin(riuSets, eq(riuSubmissions.riuSetId, riuSets.id))
          .innerJoin(
            muxVideos,
            eq(riuSubmissions.muxAssetId, muxVideos.assetId),
          )
          .where(
            and(
              eq(riuSubmissions.userId, userId),
              isNotNull(muxVideos.playbackId),
              qLike ? like(riuSets.name, qLike) : undefined,
              cursorDate ? lt(riuSubmissions.createdAt, cursorDate) : undefined,
            ),
          )
          .orderBy(desc(riuSubmissions.createdAt))
          .limit(limit + 1)
      : Promise.resolve([]),

    shouldFetch("biuSet")
      ? db
          .select({
            id: biuSets.id,
            createdAt: biuSets.createdAt,
            name: biuSets.name,
            playbackId: muxVideos.playbackId,
          })
          .from(biuSets)
          .innerJoin(muxVideos, eq(biuSets.muxAssetId, muxVideos.assetId))
          .where(
            and(
              eq(biuSets.userId, userId),
              isNull(biuSets.deletedAt),
              isNotNull(muxVideos.playbackId),
              qLike ? like(biuSets.name, qLike) : undefined,
              cursorDate ? lt(biuSets.createdAt, cursorDate) : undefined,
            ),
          )
          .orderBy(desc(biuSets.createdAt))
          .limit(limit + 1)
      : Promise.resolve([]),

    shouldFetch("siuSet")
      ? db
          .select({
            id: siuSets.id,
            createdAt: siuSets.createdAt,
            name: siuSets.name,
            playbackId: muxVideos.playbackId,
          })
          .from(siuSets)
          .innerJoin(muxVideos, eq(siuSets.muxAssetId, muxVideos.assetId))
          .where(
            and(
              eq(siuSets.userId, userId),
              isNull(siuSets.deletedAt),
              isNotNull(muxVideos.playbackId),
              qLike ? like(siuSets.name, qLike) : undefined,
              cursorDate ? lt(siuSets.createdAt, cursorDate) : undefined,
            ),
          )
          .orderBy(desc(siuSets.createdAt))
          .limit(limit + 1)
      : Promise.resolve([]),

    shouldFetch("trickVideo")
      ? db
          .select({
            id: trickVideos.id,
            createdAt: trickVideos.createdAt,
            trickId: trickVideos.trickId,
            trickName: tricks.name,
            playbackId: muxVideos.playbackId,
          })
          .from(trickVideos)
          .innerJoin(tricks, eq(trickVideos.trickId, tricks.id))
          .innerJoin(muxVideos, eq(trickVideos.muxAssetId, muxVideos.assetId))
          .where(
            and(
              eq(trickVideos.submittedByUserId, userId),
              isNotNull(muxVideos.playbackId),
              qLike ? like(tricks.name, qLike) : undefined,
              cursorDate ? lt(trickVideos.createdAt, cursorDate) : undefined,
            ),
          )
          .orderBy(desc(trickVideos.createdAt))
          .limit(limit + 1)
      : Promise.resolve([]),
  ])

  // The isNotNull filter guarantees playbackId, but the select type stays
  // nullable — flatMap narrows without an assertion
  const allItems: (UserVideoItem & { sortTs: number })[] = [
    ...postsData.flatMap((row) =>
      row.playbackId
        ? [
            {
              type: "post" as const,
              id: row.id,
              createdAt: row.createdAt,
              playbackId: row.playbackId,
              title: row.title,
              sortTs: getTime(row.createdAt),
            },
          ]
        : [],
    ),
    ...riuSetsData.flatMap((row) =>
      row.playbackId
        ? [
            {
              type: "riuSet" as const,
              id: row.id,
              createdAt: row.createdAt,
              playbackId: row.playbackId,
              title: row.name,
              sortTs: getTime(row.createdAt),
            },
          ]
        : [],
    ),
    ...riuSubsData.flatMap((row) =>
      row.playbackId
        ? [
            {
              type: "riuSubmission" as const,
              id: row.id,
              createdAt: row.createdAt,
              playbackId: row.playbackId,
              title: row.setName,
              sortTs: getTime(row.createdAt),
            },
          ]
        : [],
    ),
    ...biuSetsData.flatMap((row) =>
      row.playbackId
        ? [
            {
              type: "biuSet" as const,
              id: row.id,
              createdAt: row.createdAt,
              playbackId: row.playbackId,
              title: row.name,
              sortTs: getTime(row.createdAt),
            },
          ]
        : [],
    ),
    ...siuSetsData.flatMap((row) =>
      row.playbackId
        ? [
            {
              type: "siuSet" as const,
              id: row.id,
              createdAt: row.createdAt,
              playbackId: row.playbackId,
              title: row.name,
              sortTs: getTime(row.createdAt),
            },
          ]
        : [],
    ),
    ...trickVideosData.flatMap((row) =>
      row.playbackId
        ? [
            {
              type: "trickVideo" as const,
              id: row.id,
              createdAt: row.createdAt,
              playbackId: row.playbackId,
              title: row.trickName,
              trickId: row.trickId,
              sortTs: getTime(row.createdAt),
            },
          ]
        : [],
    ),
  ]

  allItems.sort((a, b) => b.sortTs - a.sortTs)
  const sortedItems = allItems.map(({ sortTs, ...item }) => item)

  const hasMore = sortedItems.length > limit
  const items = sortedItems.slice(0, limit)

  let nextCursor: string | undefined
  const lastItem = items.at(-1)
  if (hasMore && lastItem) {
    nextCursor = `${new Date(lastItem.createdAt).toISOString()}|${lastItem.type}|${lastItem.id}`
  }

  return { items, nextCursor }
}

// Every ready video of a user, newest first, for the linear-style list view
// (labs), which filters in memory. The limit is far above any rider's count.
export async function allUserVideos({ data }: { data: { userId: number } }) {
  const { items } = await getUserVideos({
    data: { userId: data.userId, limit: 100_000 },
  })
  return items
}

export async function setShopNotify({
  data,
  context,
}: {
  context: AuthenticatedContext
  data: {
    notify: boolean
  }
}) {
  await db
    .update(users)
    .set({ notifyWhenShop: data.notify })
    .where(eq(users.id, context.user.id))
}

export async function getShopWaitlistCount({
  context,
}: {
  context: {
    user?: {
      id: number
    } | null
  }
}) {
  const [result] = await db
    .select({ count: sql<number>`count(*)` })
    .from(users)
    .where(eq(users.notifyWhenShop, true))

  let isOnWaitlist = false
  if (context.user) {
    const [row] = await db
      .select({ notifyWhenShop: users.notifyWhenShop })
      .from(users)
      .where(eq(users.id, context.user.id))
    isOnWaitlist = row?.notifyWhenShop ?? false
  }

  return { count: result.count, isOnWaitlist }
}

export async function getShopWaitlistUsers() {
  return db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(eq(users.notifyWhenShop, true))
    .orderBy(users.name)
}
