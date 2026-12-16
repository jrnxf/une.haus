import { beforeEach, describe, expect, it } from "bun:test"

import { db } from "~/db"
import {
  biuSets,
  bius,
  chatMessages,
  posts,
  riuSets,
  rius,
  siuSets,
  sius,
} from "~/db/schema"
import { getHomeBoard, getHomeGames } from "~/lib/home/ops.server"
import {
  seedMuxVideo,
  seedUser,
  truncatePublicTables,
} from "~/testing/integration"

beforeEach(async () => {
  await truncatePublicTables()
})

type ChainSet = {
  deletedAt?: Date
  name: string
  position: number
  userId: number
  createdAt: Date
}

async function seedBiuSet(biuId: number, set: ChainSet) {
  const video = await seedMuxVideo()
  const [row] = await db
    .insert(biuSets)
    .values({ ...set, biuId, muxAssetId: video.assetId })
    .returning()
  return row
}

async function seedSiuSet(siuId: number, set: ChainSet) {
  const video = await seedMuxVideo()
  const [row] = await db
    .insert(siuSets)
    .values({ ...set, siuId, muxAssetId: video.assetId })
    .returning()
  return row
}

async function seedRiuSet(
  riuId: number,
  set: { name: string; userId: number; createdAt: Date },
) {
  const video = await seedMuxVideo()
  const [row] = await db
    .insert(riuSets)
    .values({ ...set, riuId, muxAssetId: video.assetId })
    .returning()
  return row
}

const day = (n: number) => new Date(Date.UTC(2026, 0, n))

describe("home board games", () => {
  it("lists the open rounds of each game, newest set first", async () => {
    const rider = await seedUser({ name: "Rider" })
    await db.insert(rius).values({ status: "archived" })
    await db.insert(rius).values({ status: "active" })
    await db.insert(rius).values({ status: "upcoming" })

    // An older chain whose newest set was deleted: its head is the set before.
    const [older] = await db.insert(bius).values({}).returning()
    const olderHead = await seedBiuSet(older.id, {
      createdAt: day(1),
      name: "older head",
      position: 1,
      userId: rider.id,
    })
    await seedBiuSet(older.id, {
      createdAt: day(5),
      deletedAt: day(6),
      name: "deleted trick",
      position: 2,
      userId: rider.id,
    })
    const [newer] = await db.insert(bius).values({}).returning()
    const newerHead = await seedBiuSet(newer.id, {
      createdAt: day(3),
      name: "newer head",
      position: 1,
      userId: rider.id,
    })
    const [empty] = await db.insert(bius).values({}).returning()

    const [stack] = await db
      .insert(sius)
      .values({ status: "active" })
      .returning()
    const stackHead = await seedSiuSet(stack.id, {
      createdAt: day(2),
      name: "stack head",
      position: 1,
      userId: rider.id,
    })
    const [archived] = await db
      .insert(sius)
      .values({ status: "archived" })
      .returning()
    await seedSiuSet(archived.id, {
      createdAt: day(9),
      name: "archived trick",
      position: 1,
      userId: rider.id,
    })

    expect(await getHomeGames()).toEqual({
      riu: { sets: [], moreSets: false, riders: [], moreRiders: false },
      biu: [
        {
          roundId: newer.id,
          head: { setId: newerHead.id, name: "newer head", rider: "Rider" },
        },
        {
          roundId: older.id,
          head: { setId: olderHead.id, name: "older head", rider: "Rider" },
        },
        { roundId: empty.id, head: null },
      ],
      siu: [
        {
          roundId: stack.id,
          head: { setId: stackHead.id, name: "stack head", rider: "Rider" },
        },
      ],
    })
  })
})

describe("home board rack it up", () => {
  it("shows this week's three newest sets and next week's riders, and says when there are more", async () => {
    const [ivar, ville, trey, sej, jo] = await Promise.all(
      ["Ivar Christenson", "Ville Kumpulainen", "Trey", "Sej", "Jo"].map(
        (name) => seedUser({ name }),
      ),
    )
    const [archived] = await db
      .insert(rius)
      .values({ status: "archived" })
      .returning()
    const [active] = await db
      .insert(rius)
      .values({ status: "active" })
      .returning()
    const [upcoming] = await db
      .insert(rius)
      .values({ status: "upcoming" })
      .returning()

    await seedRiuSet(archived.id, {
      name: "old set",
      userId: ivar.id,
      createdAt: day(20),
    })
    await seedRiuSet(active.id, {
      name: "first",
      userId: ivar.id,
      createdAt: day(1),
    })
    const second = await seedRiuSet(active.id, {
      name: "second",
      userId: ville.id,
      createdAt: day(2),
    })
    const third = await seedRiuSet(active.id, {
      name: "third",
      userId: ivar.id,
      createdAt: day(3),
    })
    const fourth = await seedRiuSet(active.id, {
      name: "fourth",
      userId: trey.id,
      createdAt: day(4),
    })

    // Ivar posts twice for next week: he shows once, at his newest set.
    const nextWeek = [
      [ivar, 1],
      [ville, 2],
      [trey, 3],
      [sej, 4],
      [ivar, 5],
      [jo, 6],
    ] as const
    for (const [rider, n] of nextWeek) {
      await seedRiuSet(upcoming.id, {
        name: `next ${n}`,
        userId: rider.id,
        createdAt: day(n),
      })
    }

    expect((await getHomeGames()).riu).toEqual({
      sets: [
        { setId: fourth.id, name: "fourth", rider: "Trey" },
        { setId: third.id, name: "third", rider: "Ivar Christenson" },
        { setId: second.id, name: "second", rider: "Ville Kumpulainen" },
      ],
      moreSets: true,
      riders: ["Jo", "Ivar", "Sej", "Trey"],
      moreRiders: true,
    })
  })
})

describe("home board teasers", () => {
  it("returns the three newest chat messages, oldest first, and the newest posts", async () => {
    const rider = await seedUser({ name: "Rider" })
    for (const content of ["one", "two", "three", "four"]) {
      await db.insert(chatMessages).values({ content, userId: rider.id })
      await db
        .insert(posts)
        .values({ content, title: `post ${content}`, userId: rider.id })
    }

    const board = await getHomeBoard()

    expect(board.games).toEqual({
      riu: { sets: [], moreSets: false, riders: [], moreRiders: false },
      biu: [],
      siu: [],
    })
    expect(board.chat.map((message) => message.content)).toEqual([
      "two",
      "three",
      "four",
    ])
    expect(board.chat[0]?.user).toEqual({ id: rider.id, name: "Rider" })
    expect(board.posts.map((post) => post.title)).toEqual([
      "post four",
      "post three",
      "post two",
      "post one",
    ])
  })
})
