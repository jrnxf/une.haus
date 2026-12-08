import "@tanstack/react-start/server-only"
import { and, eq } from "drizzle-orm"

import { db } from "~/db"
import { userLabs } from "~/db/schema"
import { isLab, type Lab } from "~/lib/labs/schemas"

export async function setUserLab(userId: number, lab: Lab, on: boolean) {
  if (on) {
    await db.insert(userLabs).values({ userId, lab }).onConflictDoNothing()
    return
  }
  await db
    .delete(userLabs)
    .where(and(eq(userLabs.userId, userId), eq(userLabs.lab, lab)))
}

// At sign-in a lab is on when either the device or the account has it on: a
// choice made while signed out moves to the account, and an account choice
// reaches this device.
export async function mergeLabsAtSignIn({
  userId,
  sessionLabs,
}: {
  userId: number
  sessionLabs: readonly Lab[]
}): Promise<Lab[]> {
  const rows = await db
    .select({ lab: userLabs.lab })
    .from(userLabs)
    .where(eq(userLabs.userId, userId))
  const accountLabs = rows.map((row) => row.lab).filter(isLab)

  const missing = sessionLabs.filter((lab) => !accountLabs.includes(lab))
  if (missing.length > 0) {
    await db
      .insert(userLabs)
      .values(missing.map((lab) => ({ userId, lab })))
      .onConflictDoNothing()
  }

  return [...new Set([...accountLabs, ...sessionLabs])]
}
