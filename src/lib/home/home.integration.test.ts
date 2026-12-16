import { beforeEach, describe, expect, it } from "bun:test"

import { db } from "~/db"
import {
  biuSets,
  bius,
  chatMessages,
  posts,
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

const day = (n: number) => new Date(Date.UTC(2026, 0, n))

describe("home board games", () => {
  it("lists the open rounds of each game, newest set first", async () => {
    const rider = await seedUser({ name: "Rider" })
    await db.insert(rius).values({ status: "archived" })
    const [active] = await db
      .insert(rius)
      .values({ status: "active" })
      .returning()
    const [upcoming] = await db
      .insert(rius)
      .values({ status: "upcoming" })
      .returning()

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
      riu: [
        { roundId: active.id, status: "active" },
        { roundId: upcoming.id, status: "upcoming" },
      ],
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

describe("home board teasers", () => {
  it("returns the three newest chat messages, oldest first, and the three newest posts", async () => {
    const rider = await seedUser({ name: "Rider" })
    for (const content of ["one", "two", "three", "four"]) {
      await db.insert(chatMessages).values({ content, userId: rider.id })
      await db
        .insert(posts)
        .values({ content, title: `post ${content}`, userId: rider.id })
    }

    const board = await getHomeBoard()

    expect(board.games).toEqual({ riu: [], biu: [], siu: [] })
    expect(board.chat.map((message) => message.content)).toEqual([
      "two",
      "three",
      "four",
    ])
    expect(board.chat[0]?.user).toEqual({ avatarId: null, name: "Rider" })
    expect(board.posts.map((post) => post.title)).toEqual([
      "post four",
      "post three",
      "post two",
    ])
  })
})
