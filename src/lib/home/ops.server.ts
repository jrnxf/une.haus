import "@tanstack/react-start/server-only"
import { asc, desc, eq, inArray, isNull } from "drizzle-orm"

import { db } from "~/db"
import {
  biuSets,
  chatMessages,
  posts,
  rius,
  siuSets,
  sius,
  users,
} from "~/db/schema"

// How many chat messages and posts the board shows.
const TEASER_COUNT = 3

// The newest live set of a back it up or stack it up round: the trick a rider
// plays next. Null when the round has no live set yet.
type HomeHead = { setId: number; name: string; rider: string } | null

export type HomeRound = { roundId: number; head: HomeHead }

// The open rounds of each game, for the game cards on the home board. Each
// game caps its open rounds (rack it up has one active and one upcoming
// round, the other two at most three each), so every round fits its card.
export type HomeGames = {
  riu: { roundId: number; status: "active" | "upcoming" }[]
  biu: HomeRound[]
  siu: HomeRound[]
}

// The newest live set of a round, by chain position, with its rider.
const HEAD_SET = {
  columns: { id: true, name: true, createdAt: true },
  limit: 1,
  with: { user: { columns: { name: true } } },
} as const

type RoundWithHead = {
  id: number
  sets: { id: number; name: string; createdAt: Date; user: { name: string } }[]
}

// Rounds with a newest set first, then rounds with none, newest round first.
function toHomeRounds(rounds: RoundWithHead[]): HomeRound[] {
  return rounds
    .map((round) => ({ round, set: round.sets[0] }))
    .toSorted(
      (a, b) =>
        (b.set?.createdAt.getTime() ?? 0) - (a.set?.createdAt.getTime() ?? 0) ||
        b.round.id - a.round.id,
    )
    .map(({ round, set }) => ({
      roundId: round.id,
      head: set
        ? { setId: set.id, name: set.name, rider: set.user.name }
        : null,
    }))
}

export async function getHomeGames(): Promise<HomeGames> {
  const [riuRounds, biuRounds, siuRounds] = await Promise.all([
    db
      .select({ roundId: rius.id, status: rius.status })
      .from(rius)
      .where(inArray(rius.status, ["active", "upcoming"]))
      .orderBy(asc(rius.id)),
    db.query.bius.findMany({
      columns: { id: true },
      with: {
        sets: {
          ...HEAD_SET,
          where: isNull(biuSets.deletedAt),
          orderBy: desc(biuSets.position),
        },
      },
    }),
    db.query.sius.findMany({
      columns: { id: true },
      where: eq(sius.status, "active"),
      with: {
        sets: {
          ...HEAD_SET,
          where: isNull(siuSets.deletedAt),
          orderBy: desc(siuSets.position),
        },
      },
    }),
  ])

  return {
    riu: riuRounds.flatMap(({ roundId, status }) =>
      status === "active" || status === "upcoming" ? [{ roundId, status }] : [],
    ),
    biu: toHomeRounds(biuRounds),
    siu: toHomeRounds(siuRounds),
  }
}

async function latestChat() {
  const rows = await db
    .select({
      content: chatMessages.content,
      id: chatMessages.id,
      user: { avatarId: users.avatarId, name: users.name },
    })
    .from(chatMessages)
    .innerJoin(users, eq(chatMessages.userId, users.id))
    .orderBy(desc(chatMessages.id))
    .limit(TEASER_COUNT)
  // Oldest first, as the chat page shows them.
  return rows.toReversed()
}

function latestPosts() {
  return db
    .select({ content: posts.content, id: posts.id, title: posts.title })
    .from(posts)
    .orderBy(desc(posts.id))
    .limit(TEASER_COUNT)
}

// Everything the home board shows, in one small read. It has no counts and
// no times: the board must not show how quiet the site is.
export async function getHomeBoard() {
  const [games, chat, latest] = await Promise.all([
    getHomeGames(),
    latestChat(),
    latestPosts(),
  ])
  return { chat, games, posts: latest }
}
