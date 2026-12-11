import { beforeEach, describe, expect, it, mock } from "bun:test"
import { eq } from "drizzle-orm"
import { nanoid } from "nanoid"

// Stub the Resend client before importing ops.server (which constructs a real
// `new Resend(...)` at module load). RESEND_API_KEY is set in the test env, so
// without this every sendAuthCode call would send a real "welcome" email and
// burn the daily Resend quota. Mirrors the send-digests / game-start tests.
const sendMock = mock((_payload: { to: string[] }) =>
  Promise.resolve({ data: { id: "email-id" }, error: null }),
)

mock.module("resend", () => ({
  Resend: class {
    emails = { send: sendMock }
  },
}))

const { enterCode, register, sendAuthCode } = await import("./ops.server")

import { db } from "~/db"
import { authCodes, userLabs } from "~/db/schema"
import { __resetRateLimits } from "~/lib/auth/rate-limit"
import { clearSession, getSession } from "~/lib/session/ops"
import { seedUser, truncatePublicTables } from "~/testing/integration"

import type { HausSession } from "~/lib/session/schema"

beforeEach(async () => {
  await truncatePublicTables()
  __resetRateLimits()
  sendMock.mockClear()
})

function createFakeSession(initialData: Partial<HausSession> = {}) {
  const updates: Array<Partial<HausSession>> = []
  let cleared = false
  const state: Partial<HausSession> = { ...initialData }

  return {
    session: {
      data: state,
      async clear() {
        cleared = true
        for (const key of Object.keys(state) as Array<keyof HausSession>) {
          delete state[key]
        }
      },
      async update(payload: Partial<HausSession>) {
        updates.push(payload)
        Object.assign(state, payload)
      },
    },
    get cleared() {
      return cleared
    },
    get data() {
      return state
    },
    get updates() {
      return updates
    },
  }
}

describe("auth integration", () => {
  it("enterCode logs in an existing user and deletes the auth code", async () => {
    const user = await seedUser({
      email: "login@example.com",
      name: "Login User",
    })
    const fakeSession = createFakeSession()

    await db.insert(authCodes).values({
      code: "1111",
      email: user.email,
      expiresAt: new Date(Date.now() + 60_000),
      id: "code-success",
    })

    const result = await enterCode({
      data: { code: "1111" },
      session: fakeSession.session,
    })

    expect(result).toEqual({ status: "success" })
    expect(fakeSession.data.user).toEqual(
      expect.objectContaining({
        avatarId: user.avatarId,
        email: user.email,
        id: user.id,
        name: user.name,
      }),
    )
    expect(await db.query.authCodes.findMany()).toHaveLength(0)
  })

  it("sign-in keeps a lab turned on from either the device or the account", async () => {
    const deviceOn = await seedUser({ email: "device@example.com" })
    const accountOn = await seedUser({ email: "account@example.com" })
    await db
      .insert(userLabs)
      .values({ userId: accountOn.id, lab: "linear-filters" })
    await db.insert(authCodes).values([
      {
        code: "2221",
        email: deviceOn.email,
        expiresAt: new Date(Date.now() + 60_000),
        id: "code-device",
      },
      {
        code: "2222",
        email: accountOn.email,
        expiresAt: new Date(Date.now() + 60_000),
        id: "code-account",
      },
    ])

    // turned on while signed out: the account gets it
    const deviceSession = createFakeSession({ labs: ["linear-filters"] })
    await enterCode({ data: { code: "2221" }, session: deviceSession.session })
    expect(deviceSession.data.labs).toEqual(["linear-filters"])
    expect(
      await db.query.userLabs.findMany({
        where: eq(userLabs.userId, deviceOn.id),
      }),
    ).toEqual([expect.objectContaining({ lab: "linear-filters" })])

    // turned on for the account: a new device gets it
    const freshSession = createFakeSession()
    await enterCode({ data: { code: "2222" }, session: freshSession.session })
    expect(freshSession.data.labs).toEqual(["linear-filters"])
  })

  it("enterCode returns expired status and deletes the code", async () => {
    const user = await seedUser({
      email: "expired@example.com",
      name: "Expired User",
    })
    const fakeSession = createFakeSession()

    await db.insert(authCodes).values({
      code: "2222",
      email: user.email,
      expiresAt: new Date(Date.now() - 60_000),
      id: "code-expired",
    })

    const result = await enterCode({
      data: { code: "2222" },
      session: fakeSession.session,
    })

    expect(result).toEqual({ status: "expired" })
    expect(fakeSession.updates).toHaveLength(0)
    expect(await db.query.authCodes.findMany()).toHaveLength(0)
  })

  it("enterCode returns invalid_code status without mutating session state", async () => {
    const fakeSession = createFakeSession()

    const result = await enterCode({
      data: { code: "9999" },
      session: fakeSession.session,
    })

    expect(result).toEqual({ status: "invalid_code" })
    expect(fakeSession.updates).toHaveLength(0)
  })

  it("enterCode returns user_not_found, deletes the code, and stashes the verified email as pendingEmail", async () => {
    const fakeSession = createFakeSession()

    await db.insert(authCodes).values({
      code: "3333",
      email: "unknown@example.com",
      expiresAt: new Date(Date.now() + 60_000),
      id: "code-missing-user",
    })

    const result = await enterCode({
      data: { code: "3333" },
      session: fakeSession.session,
    })

    expect(result).toEqual({ status: "user_not_found" })
    expect(fakeSession.data.user).toBeUndefined()
    expect(fakeSession.data.pendingEmail).toBe("unknown@example.com")
    expect(await db.query.authCodes.findMany()).toHaveLength(0)
  })

  it("enterCode does not stash pendingEmail for an expired code of an unknown email", async () => {
    const fakeSession = createFakeSession()

    await db.insert(authCodes).values({
      code: "4444",
      email: "unknown-expired@example.com",
      expiresAt: new Date(Date.now() - 60_000),
      id: "code-missing-user-expired",
    })

    const result = await enterCode({
      data: { code: "4444" },
      session: fakeSession.session,
    })

    expect(result).toEqual({ status: "expired" })
    expect(fakeSession.data.pendingEmail).toBeUndefined()
  })

  it("enterCode login clears a leftover pendingEmail", async () => {
    const user = await seedUser({
      email: "back@example.com",
      name: "Returning User",
    })
    const fakeSession = createFakeSession({
      pendingEmail: "stale@example.com",
    })

    await db.insert(authCodes).values({
      code: "5555",
      email: user.email,
      expiresAt: new Date(Date.now() + 60_000),
      id: "code-clears-pending",
    })

    const result = await enterCode({
      data: { code: "5555" },
      session: fakeSession.session,
    })

    expect(result).toEqual({ status: "success" })
    expect(fakeSession.data.pendingEmail).toBeUndefined()
  })

  it("register creates a user from the session's pendingEmail and logs them in", async () => {
    const fakeSession = createFakeSession({
      pendingEmail: "new-user@example.com",
    })

    await register({
      data: {
        bio: "fresh profile",
        disciplines: ["street", "flatland"],
        location: {
          countryCode: "PT",
          countryName: "Portugal",
          label: "Porto",
          lat: 41.1579,
          lng: -8.6291,
        },
        name: "New User",
        socials: { instagram: "https://instagram.com/newuser" },
      },
      session: fakeSession.session,
    })

    const user = await db.query.users.findFirst({
      where: (table, { eq }) => eq(table.email, "new-user@example.com"),
    })

    expect(user).toEqual(
      expect.objectContaining({
        bio: "fresh profile",
        disciplines: ["street", "flatland"],
        email: "new-user@example.com",
        name: "New User",
      }),
    )
    expect(
      await db.query.userLocations.findFirst({
        where: (table, { eq }) => eq(table.userId, user?.id ?? -1),
      }),
    ).toEqual(expect.objectContaining({ countryCode: "PT", label: "Porto" }))
    expect(
      await db.query.userSocials.findFirst({
        where: (table, { eq }) => eq(table.userId, user?.id ?? -1),
      }),
    ).toEqual(
      expect.objectContaining({ instagram: "https://instagram.com/newuser" }),
    )
    expect(fakeSession.data.user).toEqual(
      expect.objectContaining({
        email: "new-user@example.com",
        id: user?.id,
        name: "New User",
      }),
    )
    expect(fakeSession.data.pendingEmail).toBeUndefined()
  })

  it("register throws when the session has no pendingEmail", async () => {
    const fakeSession = createFakeSession()

    await expect(
      register({
        data: { name: "No Email" },
        session: fakeSession.session,
      }),
    ).rejects.toThrow("No verified email. Please request a new code.")

    expect(await db.query.users.findMany()).toHaveLength(0)
    expect(fakeSession.data.user).toBeUndefined()
  })

  it("register throws when a user already exists for the pendingEmail", async () => {
    const user = await seedUser({
      email: "taken@example.com",
      name: "Existing User",
    })
    const fakeSession = createFakeSession({ pendingEmail: user.email })

    await expect(
      register({
        data: { name: "Impostor" },
        session: fakeSession.session,
      }),
    ).rejects.toThrow("User already exists")

    expect(fakeSession.data.user).toBeUndefined()
  })

  it("registers a brand-new user end to end: send code → enter code → register", async () => {
    const email = "fresh@example.com"
    const fakeSession = createFakeSession()

    await sendAuthCode({ data: { email } })

    const [issued] = await db.query.authCodes.findMany({
      where: (t, { eq }) => eq(t.email, email),
    })
    expect(issued).toBeDefined()

    const entry = await enterCode({
      data: { code: issued?.code ?? "" },
      session: fakeSession.session,
    })
    expect(entry).toEqual({ status: "user_not_found" })
    expect(fakeSession.data.pendingEmail).toBe(email)

    await register({
      data: { bio: "first ride", name: "Fresh Rider" },
      session: fakeSession.session,
    })

    const user = await db.query.users.findFirst({
      where: (t, { eq }) => eq(t.email, email),
    })
    expect(user).toEqual(
      expect.objectContaining({
        bio: "first ride",
        email,
        name: "Fresh Rider",
      }),
    )
    expect(fakeSession.data.user).toEqual(
      expect.objectContaining({ email, id: user?.id, name: "Fresh Rider" }),
    )
    expect(fakeSession.data.pendingEmail).toBeUndefined()
    expect(await db.query.authCodes.findMany()).toHaveLength(0)
  })

  it("getSession returns flash once and clears it from stored session state", async () => {
    const fakeSession = createFakeSession({
      flash: {
        message: "saved",
        type: "success",
      },
      sidebarOpen: false,
      theme: "dark",
    })

    const sessionData = await getSession({
      session: fakeSession.session,
    })

    expect(sessionData).toEqual({
      flash: {
        message: "saved",
        type: "success",
      },
      labs: [],
      sidebarOpen: false,
      theme: "dark",
    })
    expect(fakeSession.updates).toEqual([{ flash: undefined }])
    expect(fakeSession.data.flash).toBeUndefined()
  })

  it("clearSession clears session state", async () => {
    const fakeSession = createFakeSession({
      user: {
        avatarId: null,
        email: "clear@example.com",
        id: 42,
        name: "Clear User",
      },
    })

    await clearSession({
      session: fakeSession.session,
    })

    expect(fakeSession.cleared).toBe(true)
    expect(fakeSession.data).toEqual({})
  })

  it("sendAuthCode throws after 3 requests for the same email within the window", async () => {
    const email = "ratelimit@example.com"
    // Resend is mocked, so the first 3 sends succeed; the 4th must hit our
    // per-email rate limit.
    for (let i = 0; i < 3; i++) {
      await sendAuthCode({ data: { email } })
    }
    // The 4th must throw our rate-limit message
    await expect(sendAuthCode({ data: { email } })).rejects.toThrow(
      "Too many code requests. Please wait a few minutes.",
    )
  })

  it("sendAuthCode deletes an existing auth_code for the email before inserting a new one", async () => {
    const email = "dedup@example.com"
    const seededCode = "old-code"
    await db.insert(authCodes).values({
      code: seededCode,
      email,
      expiresAt: new Date(Date.now() + 60_000),
      id: nanoid(),
    })

    await sendAuthCode({ data: { email } })

    const remaining = await db.query.authCodes.findMany({
      where: (t, { eq }) => eq(t.email, email),
    })
    expect(remaining).toHaveLength(1)
    expect(remaining[0]?.code).not.toBe(seededCode)
  })
})
