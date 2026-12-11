import "@tanstack/react-start/server-only"
import { and, desc, eq, lt, sql } from "drizzle-orm"

import { db } from "~/db"
import { riuSets, riuSubmissions, rius } from "~/db/schema"
import { background } from "~/lib/execution-context"
import { assertCanEditSet, assertCanSubmit } from "~/lib/games/rius/lifecycle"
import {
  calculatePoints,
  compareRiders,
  type RiderScore,
} from "~/lib/games/rius/ranking"
import { ARCHIVED_ROUNDS_PAGE_SIZE } from "~/lib/games/rius/schemas"
import { invariant } from "~/lib/invariant"
import {
  createNotification,
  deleteNotificationsForEntity,
  notifyFollowers,
} from "~/lib/notifications/helpers.server"

type AuthenticatedContext = {
  user: {
    avatarId: string | null
    id: number
    name: string
  }
}

export async function createRiuSet({
  data: input,
  context,
}: {
  context: AuthenticatedContext
  data: {
    instructions?: string
    muxAssetId: string
    name: string
  }
}) {
  const userId = context.user.id

  const upcomingRiu = await db.query.rius.findFirst({
    where: eq(rius.status, "upcoming"),
  })

  invariant(upcomingRiu, "No upcoming RIU found")

  const [riuSet] = await db
    .insert(riuSets)
    .values({
      ...input,

      riuId: upcomingRiu.id,
      userId,
    })
    .returning()

  // Notify followers about the new RIU set
  background(
    notifyFollowers({
      actorId: userId,
      actorName: context.user.name,
      actorAvatarId: context.user.avatarId,
      type: "new_content",
      entityType: "riuSet",
      entityId: riuSet.id,
    }),
    "games.rius.notify",
  )

  return riuSet
}

export async function updateRiuSet({
  data: input,
  context,
}: {
  context: AuthenticatedContext
  data: {
    instructions?: string
    name: string
    riuSetId: number
  }
}) {
  const set = await db.query.riuSets.findFirst({
    where: eq(riuSets.id, input.riuSetId),
    columns: {
      userId: true,
    },
    with: {
      riu: {
        columns: {
          status: true,
        },
      },
    },
  })

  invariant(set, "Set not found")
  invariant(set.userId === context.user.id, "Access denied")
  assertCanEditSet(set.riu)

  const [riuSet] = await db
    .update(riuSets)
    .set({
      instructions: input.instructions,
      name: input.name,
    })
    .where(
      and(eq(riuSets.id, input.riuSetId), eq(riuSets.userId, context.user.id)),
    )
    .returning()

  return riuSet
}

export async function deleteRiuSet({
  data: input,
  context,
}: {
  context: AuthenticatedContext
  data: {
    riuSetId: number
  }
}) {
  const userId = context.user.id

  const set = await db.query.riuSets.findFirst({
    where: eq(riuSets.id, input.riuSetId),
    columns: {
      userId: true,
    },
    with: {
      riu: {
        columns: {
          status: true,
        },
      },
    },
  })

  invariant(set, "Set not found")

  invariant(set.userId === userId, "Access denied")
  assertCanEditSet(set.riu)

  const [deletedSet] = await db
    .delete(riuSets)
    .where(eq(riuSets.id, input.riuSetId))
    .returning()

  await deleteNotificationsForEntity("riuSet", input.riuSetId)

  return deletedSet
}

export async function deleteRiuSubmission({
  data: input,
  context,
}: {
  context: AuthenticatedContext
  data: {
    submissionId: number
  }
}) {
  const userId = context.user.id

  const submission = await db.query.riuSubmissions.findFirst({
    where: eq(riuSubmissions.id, input.submissionId),
  })

  invariant(submission, "Submission not found")

  invariant(submission.userId === userId, "Access denied")

  const [deletedSubmission] = await db
    .delete(riuSubmissions)
    .where(eq(riuSubmissions.id, input.submissionId))
    .returning()

  await deleteNotificationsForEntity("riuSubmission", input.submissionId)

  return deletedSubmission
}

export async function createRiuSubmission({
  data: input,
  context,
}: {
  context: AuthenticatedContext
  data: {
    muxAssetId: string
    riuSetId: number
  }
}) {
  const userId = context.user.id

  const [riuSet] = await db
    .select({
      id: riuSets.id,
      userId: riuSets.userId,
      name: riuSets.name,
      riu: {
        status: rius.status,
      },
    })
    .from(riuSets)
    .innerJoin(rius, eq(riuSets.riuId, rius.id))
    .where(eq(riuSets.id, input.riuSetId))

  if (!riuSet) {
    throw new Error("No RIU set found")
  }

  assertCanSubmit(riuSet.riu)

  if (riuSet.userId === userId) {
    throw new Error("You cannot submit to your own set")
  }

  const [existing] = await db
    .select({ id: riuSubmissions.id })
    .from(riuSubmissions)
    .where(
      and(
        eq(riuSubmissions.riuSetId, riuSet.id),
        eq(riuSubmissions.userId, userId),
      ),
    )

  if (existing) {
    throw new Error("You have already submitted to this set")
  }

  const [riuSubmission] = await db
    .insert(riuSubmissions)
    .values({
      ...input,
      riuSetId: riuSet.id,
      userId,
    })
    .returning()

  background(
    createNotification({
      userId: riuSet.userId,
      actorId: userId,
      type: "game_activity",
      entityType: "riuSubmission",
      entityId: riuSubmission.id,
      data: {
        actorName: context.user.name,
        actorAvatarId: context.user.avatarId,
        entityTitle: riuSet.name,
      },
    }),
    "games.rius.notify",
  )

  return riuSubmission
}

export async function listArchivedRius() {
  // Get all archived RIUs with aggregate set/submission counts for each round.
  const archivedRius = await db
    .select({
      id: rius.id,
      createdAt: rius.createdAt,
      setsCount: sql<number>`COUNT(DISTINCT ${riuSets.id})`.as("setsCount"),
      submissionsCount: sql<number>`COUNT(${riuSubmissions.id})`.as(
        "submissionsCount",
      ),
    })
    .from(rius)
    .leftJoin(riuSets, eq(rius.id, riuSets.riuId))
    .leftJoin(riuSubmissions, eq(riuSubmissions.riuSetId, riuSets.id))
    .where(eq(rius.status, "archived"))
    .groupBy(rius.id, rius.createdAt)
    .orderBy(desc(rius.createdAt))

  return archivedRius.map((riu) => ({
    ...riu,
    setsCount: Number(riu.setsCount),
    submissionsCount: Number(riu.submissionsCount),
  }))
}

// Every archived round with its counts and its winner, for the archive list
// of the linear-style games view (a labs feature). One row per rider per
// round comes back from the database, and the ranking rules pick the winner.
export async function listArchivedRiuSummaries() {
  const [rounds, riders] = await Promise.all([
    db
      .select({ id: rius.id, createdAt: rius.createdAt })
      .from(rius)
      .where(eq(rius.status, "archived"))
      .orderBy(desc(rius.id)),
    db.all(sql`
      SELECT
        a.riu_id                                        AS riuId,
        a.user_id                                       AS userId,
        u.name                                          AS name,
        u.avatar_id                                     AS avatarId,
        SUM(a.is_set)                                   AS setsCount,
        SUM(1 - a.is_set)                               AS submissionsCount,
        MAX(CASE WHEN a.is_set = 1 THEN a.created_at END) AS lastSetAt,
        MAX(CASE WHEN a.is_set = 0 THEN a.created_at END) AS lastSubmissionAt
      FROM (
        SELECT s.riu_id, s.user_id, 1 AS is_set, s.created_at
        FROM riu_sets s
        JOIN rius r ON r.id = s.riu_id
        WHERE r.status = 'archived'
        UNION ALL
        SELECT s.riu_id, sub.user_id, 0 AS is_set, sub.created_at
        FROM riu_submissions sub
        JOIN riu_sets s ON s.id = sub.riu_set_id
        JOIN rius r ON r.id = s.riu_id
        WHERE r.status = 'archived'
      ) a
      JOIN users u ON u.id = a.user_id
      GROUP BY a.riu_id, a.user_id
    `) as Promise<
      {
        riuId: number
        userId: number
        name: string
        avatarId: string | null
        setsCount: number
        submissionsCount: number
        lastSetAt: number | null
        lastSubmissionAt: number | null
      }[]
    >,
  ])

  const byRound = new Map<number, RiderScore[]>()
  for (const row of riders) {
    const setsCount = Number(row.setsCount)
    const submissionsCount = Number(row.submissionsCount)
    const score: RiderScore = {
      user: { id: row.userId, name: row.name, avatarId: row.avatarId },
      setsCount,
      submissionsCount,
      points: calculatePoints(setsCount, submissionsCount),
      lastSetAt: row.lastSetAt === null ? null : new Date(row.lastSetAt),
      lastSubmissionAt:
        row.lastSubmissionAt === null ? null : new Date(row.lastSubmissionAt),
      rank: 0,
    }
    const list = byRound.get(row.riuId)
    if (list) list.push(score)
    else byRound.set(row.riuId, [score])
  }

  return rounds.map((round) => {
    const scores = (byRound.get(round.id) ?? []).toSorted(compareRiders)
    const winner = scores[0]?.user
    return {
      id: round.id,
      createdAt: round.createdAt,
      ridersCount: scores.length,
      setsCount: scores.reduce((sum, s) => sum + s.setsCount, 0),
      submissionsCount: scores.reduce((sum, s) => sum + s.submissionsCount, 0),
      winner: winner ? { id: winner.id, name: winner.name } : null,
    }
  })
}

export async function listArchivedRiuRounds({
  cursor,
}: {
  cursor?: number | null
}) {
  const baseConditions = [eq(rius.status, "archived")]
  if (cursor) {
    baseConditions.push(lt(rius.id, cursor))
  }

  const archivedRounds = await db
    .select({
      id: rius.id,
      createdAt: rius.createdAt,
      ridersCount:
        sql<number>`(SELECT COUNT(DISTINCT uid) FROM (SELECT user_id AS uid FROM riu_sets WHERE riu_id = ${rius.id} UNION SELECT rs.user_id FROM riu_submissions rs JOIN riu_sets s ON rs.riu_set_id = s.id WHERE s.riu_id = ${rius.id}) t)`.as(
          "ridersCount",
        ),
      setsCount: sql<number>`COUNT(DISTINCT ${riuSets.id})`.as("setsCount"),
      submissionsCount: sql<number>`COUNT(DISTINCT ${riuSubmissions.id})`.as(
        "submissionsCount",
      ),
    })
    .from(rius)
    .leftJoin(riuSets, eq(rius.id, riuSets.riuId))
    .leftJoin(riuSubmissions, eq(riuSubmissions.riuSetId, riuSets.id))
    .where(and(...baseConditions))
    .groupBy(rius.id, rius.createdAt)
    .orderBy(desc(rius.id))
    .limit(ARCHIVED_ROUNDS_PAGE_SIZE)

  return archivedRounds.map((riu) => ({
    id: riu.id,
    createdAt: riu.createdAt,
    ridersCount: Number(riu.ridersCount),
    setsCount: Number(riu.setsCount),
    submissionsCount: Number(riu.submissionsCount),
  }))
}
