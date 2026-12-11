import { createServerFn, createServerOnlyFn } from "@tanstack/react-start"
import { zodValidator } from "@tanstack/zod-adapter"

import { setLabSchema } from "~/lib/labs/schemas"
import { useServerSession } from "~/lib/session/hooks"

const loadLabOps = createServerOnlyFn(() => import("~/lib/labs/ops.server"))

// The cookie copy lets the server render the right page. The user_labs row
// keeps the choice across devices and sign-outs.
export const setLabServerFn = createServerFn({ method: "POST" })
  .inputValidator(zodValidator(setLabSchema))
  .handler(async ({ data: { lab, on } }) => {
    const session = await useServerSession()
    const current = session.data.labs ?? []
    const labs = on
      ? [...new Set([...current, lab])]
      : current.filter((id) => id !== lab)

    await session.update({ ...session.data, labs })

    const userId = session.data.user?.id
    if (userId) {
      const { setUserLab } = await loadLabOps()
      await setUserLab(userId, lab, on)
    }
  })
