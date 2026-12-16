import "@tanstack/react-start/server-only"
import { desc, eq, isNull, max } from "drizzle-orm"

import { db } from "~/db"
import {
  biuSets,
  chatMessages,
  posts,
  riuSets,
  rius,
  siuSets,
  sius,
  users,
} from "~/db/schema"

// How many chat messages the board shows. Chat sets the height of its row.
const CHAT_COUNT = 3
// How many posts the board sends. The posts card shows only the whole posts
// that fit beside chat, and hides the rest with CSS.
const POSTS_COUNT = 8
// The rack it up bar shows this week's newest sets and next week's riders.
const RIU_SET_COUNT = 3
const RIU_RIDER_COUNT = 4

// The newest live set of a back it up or stack it up round: the trick a rider
// plays next. Null when the round has no live set yet.
type HomeHead = { setId: number; name: string; rider: string } | null

export type HomeRound = { roundId: number; head: HomeHead }

// Rack it up on the home board: this week's newest sets, and the first names
// of the riders who posted for next week, newest first. Each list says if it
// has more, but never how many: the board shows no counts.
export type HomeRiu = {
  sets: { setId: number; name: string; rider: string }[]
  moreSets: boolean
  riders: string[]
  moreRiders: boolean
}

// The open rounds of each game, for the game cards on the home board. Back it
// up and stack it up cap their open rounds at three, so every round fits its
// card.
export type HomeGames = {
  riu: HomeRiu
  biu: HomeRound[]
  siu: HomeRound[]
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name

async function getHomeRiu(): Promise<HomeRiu> {
  const [sets, riders] = await Promise.all([
    db
      .select({ setId: riuSets.id, name: riuSets.name, rider: users.name })
      .from(riuSets)
      .innerJoin(rius, eq(riuSets.riuId, rius.id))
      .innerJoin(users, eq(riuSets.userId, users.id))
      .where(eq(rius.status, "active"))
      .orderBy(desc(riuSets.createdAt), desc(riuSets.id))
      .limit(RIU_SET_COUNT + 1),
    db
      .select({ name: users.name, lastSet: max(riuSets.createdAt) })
      .from(riuSets)
      .innerJoin(rius, eq(riuSets.riuId, rius.id))
      .innerJoin(users, eq(riuSets.userId, users.id))
      .where(eq(rius.status, "upcoming"))
      .groupBy(users.id)
      .orderBy(desc(max(riuSets.createdAt)), desc(users.id))
      .limit(RIU_RIDER_COUNT + 1),
  ])
  return {
    sets: sets.slice(0, RIU_SET_COUNT),
    moreSets: sets.length > RIU_SET_COUNT,
    riders: riders.slice(0, RIU_RIDER_COUNT).map((r) => firstName(r.name)),
    moreRiders: riders.length > RIU_RIDER_COUNT,
  }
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
  const [riu, biuRounds, siuRounds] = await Promise.all([
    getHomeRiu(),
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
    riu,
    biu: toHomeRounds(biuRounds),
    siu: toHomeRounds(siuRounds),
  }
}

async function latestChat() {
  const rows = await db
    .select({
      content: chatMessages.content,
      id: chatMessages.id,
      user: { id: users.id, name: users.name },
    })
    .from(chatMessages)
    .innerJoin(users, eq(chatMessages.userId, users.id))
    .orderBy(desc(chatMessages.id))
    .limit(CHAT_COUNT)
  // Oldest first, as the chat page shows them.
  return rows.toReversed()
}

function latestPosts() {
  return db
    .select({ content: posts.content, id: posts.id, title: posts.title })
    .from(posts)
    .orderBy(desc(posts.id))
    .limit(POSTS_COUNT)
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
